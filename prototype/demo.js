/* Offline planner for a fictional census on the documented layout. */
const Demo = (() => {
  const sample=typeof module!=='undefined'?require('./sample.js'):SampleHousing;
  const bedTags=typeof module!=='undefined'?require('./bed-tags.js'):BedTags;
  const access = 'Wheelchair accessible';
  const tier = 'Tier jumper safe';
  const pc = 'Protective custody';
  const worker = 'Worker housing';
  const sep = 'Ad-sep';
  const general = 'General population';
  const sharedTitle=sample.sharedTitle, facilities=sample.layout.facilities;
  // A request can be open to all facilities. A physical bed always has a specific site.
  const anySite=-1;
  const validDestination=site=>site===anySite||(Number.isInteger(site)&&site>=0&&site<facilities.length);
  const allowsSite=(requested,actual)=>requested===anySite||requested===actual;
  const siteLabel=site=>site===anySite?'Any facility':facilities[site];
  const siteScope=site=>site===anySite?'across all facilities':'at '+facilities[site];
  const features = [access, tier, pc, worker, sep, general, 'Group A','Group B','Lower level','Lower bunk','Upper bunk','Single bed'];
  const areas = {men:'Men’s housing', women:'Women’s housing'};
  // The fictional roster has one sex field. The category belongs to the module.
  const housingTags={Male:'men',Female:'women'};
  const housingFor=p=>Object.hasOwn(housingTags,p.profile?.sex)?housingTags[p.profile.sex]:null;
  const hazards = sample.policy?.hazards??{access:'Wheelchair access', tier:'Tier jumper', a:'Group A', b:'Group B', worker:'Workers', pc, lower:'Lower level', medical:'Medical review', 'K/S':'K/S',gen:'General population',cv:'CV',gas:'GAS'};
  features.push('Middle bunk','Left bed','Right bed','Numbered bed');
  // Components are text. Never concatenate a cell number and a bed suffix to form a source key.
  function sourceKey(row, depth=5) {
    const fields=['FAC','POST','WARD','CELL','BED'].slice(0,depth);
    const parts=fields.map(field=>String(row[field]??'').trim().toUpperCase());
    return parts.some(x=>x==='') ? null : JSON.stringify(parts);
  }
  const postLabel = post => (/^\d+$/.test(post)?'Floor ':'Post ')+post;
  const pad = number => String(number).padStart(2, '0');
  // Exceptions belong to a single rule. Never change an existing policy when opening it.
  const newTagRule=(who,avoid=false)=>({kind:'tag',who,avoid,effect:'Block',include:[],exclude:[sep],backups:[]});
  function create() {
    const records=typeof module!=='undefined'?require('./records.js'):HousingRecords;
    const board=records.create(sample.populate(sample.inventory(sourceKey),anySite),sourceKey);
    indexSeparations(board);
    return {...board, rules:[],deferred:[],extraHazards:{},bedOverrides:new Map(),
      policies: sample.policy?structuredClone(sample.policy.policies):[
        {kind:'apart',level:'module',include:[],exclude:[sep],effect:'Block'},
        {kind:'tag',who:'access',tag:access,effect:'Block'},
        {kind:'tag',who:'tier',tag:tier,effect:'Block'},
        {kind:'tag',who:'worker',tag:worker,effect:'Block',reserved:true,backups:[pc]},
        {kind:'tag',who:'lower',tag:'Lower level',effect:'Block'},
        ...['a','b','pc'].map(who=>({kind:'tag',who,tag:hazards[who],effect:'Block',reserved:true,backups:[]})),
        {...newTagRule('gen',true),tag:pc}
      ]};
  }
  function has(state,bed,tag) {
    return bedTags.has(state,bed,tag)||areas[bed.area]===tag||
      (tag.startsWith('Class ')&&tag==='Class '+rankText(bed));
  }
  const current = (occ, id) => Object.keys(occ).find(key => occ[key] === id);
  const rankText = m => m.low === m.high ? String(m.low) : m.low + '–' + m.high;
  const rulesFor = state => [...state.policies, ...state.rules];
  function inScope(state, cell, rule) {
    const match = tag => has(state, cell, tag);
    return !rule.exclude?.some(match) && (!rule.include?.length || rule.include.some(match));
  }
  // A reserved tag also restricts who may use a bed carrying it.
  const reservations=state=>rulesFor(state).filter(r=>r.reserved);
  const reservationFor=(rules,person)=>rules.find(r=>r.reserved&&person.hazards.includes(r.who));
  // Each selected tag is an alternative. An unrestricted fallback still
  // honours other reservations and every independent placement check.
  const fallback=r=>r.avoid?'stop':r.backups?.length?'tags':r.effect==='Warning'?'any':'stop';
  const mayUseReserved=(s,bed,rule,owner)=>rule===owner||
    (!!rule?.backups?.includes(owner.tag)&&inScope(s,bed,rule));
  const hazardLabel=(state,key)=>hazards[key]||state?.extraHazards?.[key]||key;
  function personTags(p,state) {
    return [
      {key:'class',label:'Class '+p.rank,source:'Security'},
      {key:'sex',label:'Sex · '+(p.profile?.sex||'Unconfirmed'),source:'Profile'},
      ...p.hazards.map(h=>({key:h,label:hazardLabel(state,h),source:sample.hazardCodes[h]&&h!=='K/S'?'Hazard · '+sample.hazardCodes[h]:'Hazard'})),
      {key:'race',label:'Race · '+p.profile.race,source:'Profile'}
    ];
  }
  function locationTags(s,b) {
    const entries=[
      {key:'class',label:'Class '+rankText(b),source:'Module '+b.module},
      {key:'area',label:areas[b.area],source:'Module '+b.module}
    ];
    return entries.concat(bedTags.sources(s,b,postLabel(b.floor)));
  }
  // Each source relationship has two directions for checking and one row
  // for browsing. Rebuild on a roster change, never per candidate bed.
  function indexSeparations(s) {
    const links=new Map(),rows=[];
    function link(a,b) {
      if(!links.has(a)) links.set(a,new Set());
      links.get(a).add(b);
    }
    function register(id,other) {
      if(links.get(id)?.has(other)) return;
      rows.push({id,other});
      link(id,other);
      link(other,id);
    }
    for(const p of s.people) for(const other of p.separate) register(p.id,other);
    for(const pair of s.additionalSeparations||[]) register(pair.id,pair.other);
    s.links=links;
    s.separationRecords=rows;
  }
  const enemyRule=s=>rulesFor(s).find(r=>r.kind==='apart');
  const relatedPeople=(s,person)=>[...(s.links.get(person.id)||[])];
  function addSeparation(s,id,other) {
    if(id===other||![id,other].every(key=>Object.hasOwn(s.ids,key)))
      throw Error('Choose two different people on the roster.');
    if(s.links.get(id)?.has(other)) throw Error('These people already have a keep-separate record.');
    // Editing either intake form must preserve pairs entered in the shared register.
    (s.additionalSeparations??=[]).push({id,other});
    const records=typeof module!=='undefined'?require('./records.js'):HousingRecords;
    for(const key of [id,other]) records.markKS(s,s.ids[key]);
    indexSeparations(s);
  }
  function separationReview(s,p,b,occ) {
    const r=enemyRule(s);
    return relatedPeople(s,p).map(id=>{
      const place=s.locations[current(occ,id)];
      const here=inScope(s,b,r);
      const conflict=place && (r.level==='cell'?place.cellKey===b.cellKey:place.moduleKey===b.moduleKey);
      // A restricted person already in scope keeps their own separation check.
      const atOther=!here&&!!conflict&&inScope(s,place,r);
      const applies=here||atOther;
      const reason = !applies ? (r.exclude?.find(t=>has(s,b,t)) || 'Outside rule scope') :
        !place ? 'Location unknown' : conflict ? 'Same '+r.level : 'Different '+r.level;
      return {id,name:s.ids[id]?.name||'Unknown person',place,reason,applies,atOther,
        level:r.level,inbound:!!s.ids[id]?.separate.includes(p.id)&&!p.separate.includes(id),conflict:!!conflict};
    });
  }
  function enemyListStatus(s,p) {
    const linked=s.links.get(p.id);
    if (!p.listLoaded || (p.hazards.includes('K/S') && !linked?.size) ||
        linked&&relatedPeople(s,p).some(id=>id===p.id||!s.ids[id])) {
      return 'Enemy list needs verification';
    }
    return '';
  }
  function moduleCount(s,bed,occ) {
    return s.units[bed.unit].beds.reduce((count,b)=>count+Number(!!occ[b.id]),0);
  }
  // Keep sheet capacity separate from labels. A filtered subset can only
  // use the places left after counting ALL occupants of its module.
  function capacity(m,occ,beds=m.beds) {
    const total=m.beds.filter(b=>occ[b.id]).length;
    const used=beds.filter(b=>occ[b.id]).length;
    const closed=beds.filter(b=>b.closed).length;
    const unknown=beds.filter(b=>b.unverified&&!b.closed).length;
    const vacant=beds.length-closed-unknown-used;
    const free=m.limit==null?0:Math.max(0,Math.min(vacant,m.limit-total));
    return {total,used,closed,unknown,vacant,free,usable:used+free};
  }
  function checks(state, person, cell, occ, trace=null, context=null) {
    const blocks = [], warnings = [], reasons = [];
    let backup = false;
    if (cell.closed) blocks.push('Cell closed');
    if (cell.unverified) blocks.push('Bed status unverified');
    const listIssue=context?.issue??enemyListStatus(state,person);
    if (listIssue) blocks.push(listIssue);
    const unit=state.units[cell.unit];
    const limit=unit?.limit;
    if (!Number.isFinite(limit)) blocks.push('Module capacity unknown');
    else if (limit===0 || (limit<unit.labelCount && !occ[cell.id] &&
             moduleCount(state,cell,occ)>=limit && !unit.beds.some(b=>occ[b.id]===person.id))) {
      blocks.push('Module at capacity');
    }
    const housing=housingFor(person);
    if (!housing) blocks.push('Confirm recorded sex before checking housing');
    else if (!Object.hasOwn(areas,cell.area)) blocks.push('Confirm module housing type');
    else if (housing!==cell.area) blocks.push('Different housing designation');
    else reasons.push(areas[cell.area]);
    if (!Number.isFinite(person.rank)) blocks.push('Verify security class');
    else if (person.rank < cell.low || person.rank > cell.high) blocks.push('Class outside module range');
    else reasons.push('Class '+person.rank+' fits '+cell.module+' ('+rankText(cell)+')');
    if (trace) {
      trace.push({person:'class',location:'class',status:!Number.isFinite(person.rank)||person.rank<cell.low||person.rank>cell.high?'block':'match'});
      trace.push({person:'sex',location:'area',status:housing&&housing===cell.area?'match':'block'});
    }
    const rules = context?.rules??rulesFor(state);
    const reserved=context?.reserved??rules.filter(r=>r.reserved);
    const request=reservationFor(reserved,person);
    let owner;
    for(const rule of reserved) {
      if(!has(state,cell,rule.tag)) continue;
      if(owner) blocks.push('Conflicting reserved bed tags');
      owner=rule;
    }
    let explicitDenial=false;
    for (const r of rules) {
      // Reservations were checked above. Only evaluate scope for rules that can affect this person.
      if (r.kind!=='apart'&&r.who!=='all'&&!person.hazards.includes(r.who)) continue;
      const covers=inScope(state,cell,r);
      if (!covers&&r.kind!=='apart'&&!r.reserved) {
        if (trace) {
          const excluded=r.exclude?.find(t=>has(state,cell,t));
          trace.push({person:r.who,location:excluded,status:'except',text:excluded?'Excluded by '+excluded:'Outside rule scope'});
        }
        continue;
      }
      if (r.kind==='apart') {
        const restricted=state.links.get(person.id);
        if(!restricted) continue;
        const conflicts = unit.beds.some(other=>{
          const id=occ[other.id];
          if (!id || id===person.id || (r.level==='cell' && cell.cellKey!==other.cellKey)) return false;
          return restricted.has(id)&&(covers||inScope(state,other,r));
        });
        if (conflicts) blocks.push(r.level==='cell'?'Same-cell restriction':'Separation in this module');
        else if (covers) reasons.push(r.level==='cell'?'Separate cells':'Separate modules');
        continue;
      }
      const matches=has(state,cell,r.tag);
      if(r.avoid) {
        const label=r.who==='all'?'Everyone':hazardLabel(state,r.who);
        if(matches) {
          if(owner?.tag===r.tag) explicitDenial=true;
          blocks.push(label+' · Avoid “'+r.tag+'” beds');
        } else reasons.push('No “'+r.tag+'” tag');
        if(trace) trace.push({person:r.who,location:r.tag,avoid:true,status:matches?'block':'match'});
        continue;
      }
      if(matches) {
        if(trace) trace.push({person:r.who,location:r.tag,status:'match'});
        reasons.push(r.tag);
        continue;
      }
      const mode=fallback(r);
      const chosen=covers&&mode==='tags'&&r.backups.find(tag=>has(state,cell,tag));
      const anywhere=covers&&mode==='any';
      if(chosen||anywhere) {
        backup=true;
        const label=r.who==='all'?'Everyone':hazardLabel(state,r.who);
        const detail=chosen?label+' with '+chosen:'Using another eligible bed for '+label;
        warnings.push('No open space with '+r.tag+'. '+detail+'.');
        if(trace) trace.push({person:r.who,location:chosen||null,text:anywhere?'Any eligible bed':null,
          backup:true,status:'warn'});
      } else {
        blocks.push('Missing “'+r.tag+'” tag');
        if(trace) trace.push({person:r.who,location:r.tag,status:'block'});
      }
    }
    // An explicit Avoid check can explain the same refusal as a reservation.
    if(owner&&!explicitDenial&&!mayUseReserved(state,cell,request,owner)) {
      blocks.push('Bed reserved for '+hazardLabel(state,owner.who));
      if(trace) trace.push({personText:'No matching person tag',location:owner.tag,status:'block'});
    }
    // Inspect only occupants of beds carrying this reservation, including
    // assignments that apply to part of a mixed module.
    if(owner&&!blocks.length&&unit.beds.some(other=>{
      const id=occ[other.id];
      if(!id||id===person.id||!has(state,other,owner.tag)) return false;
      const rule=reservationFor(reserved,state.ids[id]);
      return !mayUseReserved(state,other,rule,owner);
    })) blocks.push('Review occupants of beds reserved for '+hazardLabel(state,owner.who));
    return {blocks, warnings, reasons, backup};
  }

  function beforeStep(s,steps,index) {
    const occ={...s.occupancy};
    for(const previous of steps.slice(0,index)) {
      if(previous.from) delete occ[previous.from];
      occ[previous.to]=previous.id;
    }
    return occ;
  }

  // Count usable openings, not bed labels. A match here is for one person
  // at this point in time, before reserving beds for other requests.
  function spaceReason(s,steps,index,{fixed={},skipped=[]}={}) {
    const helper=steps[index];
    if(!helper?.from) return null;
    const nextIndex=steps.findIndex((x,i)=>i>index&&x.to===helper.from);
    if(nextIndex<0) return null;
    const next=steps[nextIndex], person=s.ids[next.id], bed=s.locations[next.to];
    const site=s.stage.find(request=>request.id===next.id)?.site??bed.site;
    const occ=beforeStep(s,steps,index);
    const rules=rulesFor(s), context={rules,issue:enemyListStatus(s,person)};
    const needed=new Set();
    const featureRules=rules.filter(r=>r.kind!=='apart'&&r.effect!=='Warning'&&
      (r.who==='all'||person.hazards.includes(r.who))&&(r.reserved||inScope(s,bed,r)));
    for(const r of featureRules) needed.add(r.avoid?'Avoid '+r.tag:fallback(r)!=='stop'&&inScope(s,bed,r)?r.tag+' preferred':r.tag);
    for(const r of rules) {
      if(r.kind==='apart'&&r.effect!=='Warning'&&s.links.get(person.id)?.size&&inScope(s,bed,r))
        needed.add(r.level==='cell'?'Separate cells':'Separate modules');
    }
    const openings=[];
    let open=0,withinRange=0,preferred=false;
    for(const m of s.modules) {
      if(!allowsSite(site,m.site)) continue;
      const count=capacity(m,occ).free;
      open+=count;
      if(!count||m.area!==housingFor(person)||m.low>person.rank||m.high<person.rank) continue;
      withinRange+=count;
      const candidates=[],vacancies=[];
      for(const b of m.beds) {
        if(occ[b.id]||b.closed||b.unverified) continue;
        vacancies.push(b);
        const fit=checks(s,person,b,occ,null,context);
        if(fit.blocks.length) continue;
        candidates.push({b,backup:fit.backup});
        if(!fit.backup) preferred=true;
      }
      openings.push({count,candidates,vacancies});
    }
    const reserved=new Set(steps.filter((x,i)=>i>index&&x.id!==next.id).map(x=>x.to));
    const excluded=new Set(skipped);
    let matches=0,untried=0,unused=0;
    for(const {count,candidates} of openings) {
      const fits=candidates.filter(x=>!x.backup||(!preferred&&!next.linked));
      const choices=fits.filter(x=>!excluded.has(next.id+'/'+x.b.id));
      matches+=Math.min(count,fits.length);
      untried+=Math.min(count,choices.length);
      unused+=Math.min(count,choices.filter(x=>!reserved.has(x.b.id)).length);
    }
    // Show how the pool narrows. Count each module up to its remaining
    // capacity at every stage. A scoped rule cannot describe all vacancies.
    const path=[];
    if(!matches&&withinRange) {
      const required=new Set(featureRules.filter(r=>!r.avoid&&fallback(r)==='stop'&&openings.every(m=>m.vacancies.every(b=>inScope(s,b,r)))).map(r=>r.tag));
      const countFor=tags=>openings.reduce((n,m)=>n+Math.min(m.count,
        m.vacancies.filter(b=>tags.every(t=>has(s,b,t))).length),0);
      const sorted=[...required].map(tag=>({tag,count:countFor([tag])})).sort((a,b)=>b.count-a.count);
      let pool=withinRange;
      for(const {tag} of sorted) {
        const count=countFor([...path.map(x=>x.tag),tag]);
        if(count<pool) path.push({tag,count});
        pool=count;
        if(!pool||path.length===2) break;
      }
    }
    const reason=!matches?'no-match':fixed[next.id]===next.to?'fixed':!untried?'skipped':!unused?'reserved':'batch';
    return {index,nextIndex,helper:helper.id,person:next.id,bed:bed.id,site,open,withinRange,matches,reason,path,
      features:[...needed],rank:person.rank,housing:areas[bed.area]};
  }

  // Use the occupancy immediately before this particular move. Suggestions do not change the board.
  function explain(s, steps, index) {
    const occ=beforeStep(s,steps,index), move=steps[index], person=s.ids[move.id], bed=s.locations[move.to];
    const pairs=[], check=checks(s,person,bed,occ,pairs);
    const people=personTags(person,s), location=locationTags(s,bed);
    return {person,bed,pairs,check,people,location,ks:person.hazards.includes('K/S'),
      remainingPeople:people.filter(t=>t.key!=='K/S' && !pairs.some(pair=>pair.person===t.key)),
      remainingLocation:location.filter(t=>!pairs.some(pair=>pair.location===t.key)),
      separations:separationReview(s,person,bed,occ),occupied:occ[bed.id],
      roommates: Object.entries(occ).filter(([code,id])=>id!==person.id && s.locations[code].cellKey===bed.cellKey)
        .map(([code,id])=>({person:s.ids[id],bed:s.locations[code]})),
      prior:steps.slice(0,index).findLastIndex(x=>x.from===bed.id)};
  }

  // A rejected preference still counts as available. An exception never overrides a block.
  function hasPreferredSpace(state, person, site, occ, from) {
    const context={issue:enemyListStatus(state,person),rules:rulesFor(state)};
    return state.beds.some(c=>{
      if (!allowsSite(site,c.site) || c.closed || occ[c.id] || c.id===from) return false;
      const match = checks(state,person,c,occ,null,context);
      return !match.backup && !match.blocks.length;
    });
  }

  // Inspect a staff-selected bed against the current board without modifying
  // a proposal, or pretending that a prerequisite move has happened.
  function inspect(s,request,bed) {
    const {id,site}=request, from=current(s.occupancy,id);
    const e=explain(s,[{id,from,to:bed.id}],0);
    const {check,person}=e;
    if(!validDestination(site)) check.blocks.push('Check the requested facility');
    else if(!allowsSite(site,bed.site)) check.blocks.push('Destination is '+siteLabel(site));
    if(e.occupied===id) check.blocks.push('Already in this bed');
    else if(e.occupied&&s.deferred.some(x=>x.id===e.occupied)) check.blocks.push('Current occupant is set aside');
    if(check.backup && hasPreferredSpace(s,person,site,s.occupancy,from)) {
      check.warnings=check.warnings.filter(w=>!w.startsWith('No open space with '));
      check.blocks.push('A bed with the preferred tag is still open');
      for(const pair of e.pairs) if(pair.backup) pair.status='block';
    }
    e.canTry=!check.blocks.length;
    if(e.occupied&&e.occupied!==id) check.blocks.push('Occupied by '+s.ids[e.occupied].name);
    e.roommates=e.roommates.filter(x=>x.bed.id!==bed.id);
    return e;
  }

  // Replay independently of the search. An unsuccessful check cannot leave
  // the board partially updated, even when a later dependency fails.
  function replay(s,steps,{fixed={},skipped=[]}={}) {
    const stop=reason=>({ok:false,reason});
    if(!steps?.length || !s.stage.length) return stop('No moves to review.');
    const requests=new Map(s.stage.map(x=>[x.id,x.site]));
    if(Object.entries(fixed).some(([id,code])=>!requests.has(id)||!s.locations[code])||
       new Set(Object.values(fixed)).size!==Object.keys(fixed).length)
      return stop('Check the locked destinations.');
    if(requests.size!==s.stage.length) return stop('A person is staged more than once.');
    const occ={...s.occupancy}, homes=new Map(), seen=new Set();
    for(const [code,id] of Object.entries(occ)) {
      if(!s.ids[id]||!s.locations[code]||homes.has(id)) return stop('Verify the current board.');
      homes.set(id,code);
    }
    const held=new Set(s.deferred.map(x=>x.id));
    for(const [i,x] of steps.entries()) {
      const {id,to,from}=x, b=s.locations[to], p=s.ids[id];
      if(!b||!p||held.has(id)||seen.has(id)||from!==homes.get(id)||occ[to]||to===from)
        return stop('A person or bed has changed since review.');
      const linked=!requests.has(id);
      const site=linked?s.locations[from]?.site:requests.get(id);
      if(linked!==x.linked||!allowsSite(site,b.site))
        return stop('Check the requested facility and people in this batch.');
      if((fixed[id]&&fixed[id]!==to)||skipped.includes(id+'/'+to))
        return stop('This conflicts with a destination choice.');
      if(linked && (!from||!x.neededBy||steps[i+1]?.id!==x.neededBy||steps[i+1].to!==from))
        return stop('A linked move no longer frees the required bed.');
      const check=checks(s,p,b,occ);
      if(check.blocks.length||check.backup!==x.backup||JSON.stringify(check.warnings)!==JSON.stringify(x.warnings))
        return stop('The restrictions or warnings have changed.');
      if(check.backup&&(linked||hasPreferredSpace(s,p,site,occ,from)))
        return stop('Check preferred housing before using a backup.');
      if(from) delete occ[from];
      occ[to]=id;
      seen.add(id);
    }
    if([...requests.keys()].some(id=>!seen.has(id))) return stop('The plan does not cover the full batch.');
    // Later moves can change a shared room or reopen preferred housing.
    for(const x of steps) {
      const p=s.ids[x.id], b=s.locations[x.to], final=checks(s,p,b,occ);
      if(final.blocks.length||final.warnings.some(w=>!x.warnings.includes(w))||
          (x.backup&&hasPreferredSpace(s,p,requests.get(x.id),occ,x.from)))
        return stop('A later move changes an earlier placement.');
    }
    return {ok:true,occupancy:occ};
  }

  // Each frame uses the actual intermediate board at the start of the selected step.
  function bedChanges(occupancy,steps,number=0) {
    const places=new Set(), before={...occupancy}, after={...occupancy};
    function apply(board,x) {
      if(x.from) delete board[x.from];
      board[x.to]=x.id;
    }
    for(const [i,x] of steps.entries()) {
      if(number&&number<i+1) break;
      if(!number||number===i+1) {
        if(x.from) places.add(x.from);
        places.add(x.to);
      } else apply(before,x);
      apply(after,x);
    }
    return [...places].map(code=>({code,before:before[code],after:after[code]}));
  }

  function differences(previous,next) {
    const ids=new Set([...previous,...next].map(x=>x.id));
    const index=steps=>new Map(steps.map((x,i)=>[x.id,{...x,position:i+1}]));
    const left=index(previous), right=index(next);
    return [...ids].map(id=>{
      const before=left.get(id), after=right.get(id);
      const changed=!before||!after||before.to!==after.to||before.position!==after.position||
        before.neededBy!==after.neededBy||JSON.stringify(before.warnings)!==JSON.stringify(after.warnings);
      return {id,before,after,changed};
    });
  }

  // Explore the fictional board only. A proposed step always goes into an actual vacancy.
  // A bounded demo search cannot certify that the full housing problem is infeasible.
  function propose(s, skipped = [], fixed={}) {
    const held=new Set(s.deferred.map(x=>x.id));
    const reserved=new Map(Object.entries(fixed).map(([id,code])=>[code,id]));
    const staged = new Map(s.stage.map(x => [x.id, x.site]));
    if(s.stage.some(x=>!validDestination(x.site)))
      return {issues:[{name:'Check destinations',details:'Choose Any facility or a specific facility for each person.'}]};
    if(reserved.size!==Object.keys(fixed).length||Object.entries(fixed).some(([id,code])=>
        !staged.has(id)||!s.locations[code]||!allowsSite(staged.get(id),s.locations[code].site)))
      return {issues:[{name:'Check locked destinations',details:'Choose different beds in the requested facilities.'}]};
    const home = Object.fromEntries(Object.entries(s.occupancy).map(([cell, id]) => [id, cell]));
    const rules=rulesFor(s), contexts=new Map(), excluded=new Set(skipped);
    const deadline=performance.now()+1200;
    let remaining=3200;
    function options(id) {
      if(contexts.has(id)) return contexts.get(id);
      const p=s.ids[id], from=home[id], site=staged.get(id)??s.locations[from].site;
      const info={site,issue:enemyListStatus(s,p),rules,reserved:rules.filter(r=>r.reserved),beds:[],reasons:new Set(),matching:0};
      contexts.set(id,info);
      const housing=housingFor(p);
      if(info.issue || !housing || !Number.isFinite(p.rank)) return info;
      for(const m of s.modules) {
        if(!allowsSite(site,m.site) || m.area!==housing || m.low>p.rank || m.high<p.rank) continue;
        for(const b of m.beds) {
          if(b.id===from || b.closed || b.unverified) continue;
          info.matching++;
          const {blocks,backup}=checks(s,p,b,{},null,info);
          if(blocks.length) blocks.forEach(reason=>info.reasons.add(reason));
          else info.beds.push({b,backup});
        }
      }
      return info;
    }
    const impossible=[];
    for(const {id,site} of s.stage) {
      const p=s.ids[id], info=options(id);
      if(info.beds.length) continue;
      const details=info.issue?'K/S · Verify the named enemy list before reviewing a bed.':
        !housingFor(p)?'Staff must confirm recorded sex before checking housing.':
        !Number.isFinite(p.rank)?'Verify the security class.':
        info.matching?'Of the '+info.matching+' other in-service beds for class '+p.rank+' '+siteScope(site)+
          ', none meet every requirement. '+[...info.reasons].join(' · ')+'.':
          'No other in-service bed '+siteScope(site)+' in '+areas[housingFor(p)]+' has a range that includes class '+p.rank+'.';
      impossible.push({id,name:p.name,details});
    }
    if(impossible.length) return {issues:impossible};
    const declined=(id,b)=>excluded.has(id+'/'+b.id)||held.has(s.occupancy[b.id])||
      (fixed[id]&&fixed[id]!==b.id)||(reserved.has(b.id)&&reserved.get(b.id)!==id);
    function preferred(id,occ) {
      const context=options(id);
      return context.beds.some(({b,backup})=>!backup&&!occ[b.id]&&!checks(s,s.ids[id],b,occ,null,context).blocks.length);
    }
    const idsByChoice=[...staged.keys()].sort((a,b)=>options(a).beds.length-options(b).beds.length);
    const unresolved={issues:[{name:'Search incomplete',details:'No complete sequence found in this demo search. Other arrangements may exist. Review the batch or try different beds.'}]};
    for(const id of idsByChoice) {
      const beds=options(id).beds;
      if(!beds.every(({b})=>declined(id,b))) continue;
      const heldBack=beds.some(({b})=>held.has(s.occupancy[b.id]));
      const fixedBlock=!!fixed[id]||beds.some(({b})=>reserved.has(b.id)&&reserved.get(b.id)!==id);
      const reason=heldBack?'The required space is occupied by someone set aside. Their placement stays unchanged.':
        fixedBlock?'The locked destinations leave no matching bed. Unlock a destination to try again.':
        beds.length===1?'Only one bed passes the initial checks. It is already in the current plan.':
        'Every matching bed has already been tried for this person.';
      return {issues:[{id,name:'Search incomplete',details:s.ids[id].name+' · '+reason}]};
    }

    // A path through occupied beds ends in a vacancy or a staged person's
    // source bed. Ignore dynamic restrictions here for an optimistic lower
    // bound, then check them at each step in the actual sequence.
    function minimumExtras(first) {
      const queue=[[first,0]], seen=new Set([first]);
      for(const [id,depth] of queue) {
        if(performance.now()>deadline) return Infinity;
        for(const {b,backup} of options(id).beds) {
          if(declined(id,b)||backup&&!staged.has(id)) continue;
          const other=s.occupancy[b.id];
          if(!other||staged.has(other)) return depth;
          if(!seen.has(other)) {
            queue.push([other,depth+1]);
            seen.add(other);
          }
        }
      }
      return Infinity;
    }
    function search(occ, steps, pending, waiting, extras) {
      if (--remaining < 0 || performance.now()>deadline) {remaining=-1;return null;}
      if (!waiting.length && !extras && pending.some(id=>options(id).beds.every(({b})=>declined(id,b)||occ[b.id]&&!pending.includes(occ[b.id])))) return null;
      if (!pending.length && !waiting.length) {
        const unused = steps.some(x=>x.backup && preferred(x.id,occ));
        return unused ? null : steps;
      }
      const moved = new Set(steps.map(step => step.id));
      const ids = waiting.length ? [waiting.at(-1)] : pending;
      for (const id of ids) {
        const from=home[id], p=s.ids[id], context=options(id), candidates=[];
        const predecessor=steps.at(-1);
        const freed=predecessor?.neededBy===id?predecessor.from:null;
        let hasPreferred;
        for(const {b:c,backup} of context.beds) {
          if((freed&&c.id!==freed)||declined(id,c)) continue;
          if(backup && (!staged.has(id) || (hasPreferred??=preferred(id,occ)))) continue;
          const other = occ[c.id];
          if (other && (moved.has(other) || waiting.includes(other) ||
              (!staged.has(other) && extras === 0))) continue;
          const result = checks(s,p,c,occ,null,context);
          if (result.blocks.length) continue;
          const weight = result.warnings.length * 100 + (other ? 10 : 0) + (s.locations[from]?.unit === c.unit ? 0 : 1);
          candidates.push({c, other, weight, result});
        }
        candidates.sort((a, b) => a.weight - b.weight);
        for (const {c, other, result} of candidates) {
          if (remaining < 0) return null;
          if (other) {
            // Reserve this destination for the requester while finding a way to free it.
            const chain = waiting.length ? waiting : [id];
            const plan = search(occ, steps, pending, [...chain, other], extras - (staged.has(other) ? 0 : 1));
            if (plan) return plan;
            continue;
          }
          const next = {...occ, [c.id]: id};
          if (from) delete next[from];
          const step = {id, from, to: c.id, linked: !staged.has(id), backup:result.backup,
            neededBy: waiting.at(-2), warnings: result.warnings, reasons: result.reasons};
          const plan = search(next, [...steps, step], pending.filter(pId => pId !== id), waiting.slice(0, -1), extras);
          if (plan) return plan;
        }
      }
      return null;
    }
    const initial=idsByChoice.reduce((max,id)=>Math.max(max,minimumExtras(id)),0);
    for (let extra = initial; extra <= Object.keys(s.occupancy).length && remaining > 0; extra++) {
      const steps = search(s.occupancy, [], idsByChoice, [], extra);
      if (steps) {
        const verified=replay(s,steps,{fixed,skipped});
        return verified.ok?{steps}:{issues:[{name:'Review needed',details:verified.reason}]};
      }
    }
    return unresolved;
  }
  return {anySite,validDestination,siteLabel,siteScope,
    create,newTagRule,adSep:sep,housingTags,enemyRule,indexSeparations,relatedPeople,addSeparation,replay,differences,bedChanges,spaceReason,hazardLabel,inspect,capacity,sourceKey,postLabel,enemyListStatus,moduleCount,personTags, locationTags, explain, separationReview, features, facilities, reservations, fallback, hazards, areas, rulesFor, inScope,
    checks, hasPreferredSpace, has, current, rankText, propose, sharedTitle, pad};
})();
if (typeof module !== 'undefined') module.exports = Demo;
