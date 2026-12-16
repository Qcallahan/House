/* Review a complete sequence before changing the chosen plan. */
let locks={},comparison=null,lastChoice=null;
const deferred=id=>s.deferred.find(entry=>entry.id===id);
function invalidate() {
  resetReview();
  editingPeople=false;result=null;skipped=[];locks={};comparison=lastChoice=null;
}
function deferPerson(id) {
  const request=s.stage.find(x=>x.id===id);
  if(!request) return;
  const unresolved=result?.issues?.filter(x=>x.id&&x.id!==id);
  s.deferred.push({...request,site:dialog.open&&$('#target')?Number($('#target').value):request.site,reason:result?.issues?.find(x=>x.id===id)?.details||''});
  s.stage=s.stage.filter(x=>x.id!==id);
  invalidate();
  if(unresolved?.length) result={issues:unresolved};
  go('plan');
  toast('Set aside for review. This request stays in this tab.');
}
function returnPerson(id) {
  const item=deferred(id);
  if(!item) return;
  s.deferred=s.deferred.filter(x=>x.id!==id);
  s.stage.push({id,site:item.site});
  invalidate();go('plan');
}
function deferredList() {
  if(!s.deferred.length) return '';
  return `<section class="panel deferred-panel">
    <div class="inline"><h2>Set aside</h2>${pill(s.deferred.length)}</div>
    <p>These people stay out of the current batch.</p>
    ${s.deferred.map(({id,site,reason})=>`<div class="deferred-row">
      <span><b>${escapeText(s.ids[id].name)}</b><small>${Demo.siteLabel(site)} · ${current(id)?cellLabel(s.locations[current(id)]):'New arrival'}</small>
        ${reason?`<details><summary>Why set aside?</summary><p>${escapeText(reason)}</p></details>`:''}</span>
      ${button('return-person:'+id,icon('plus',16)+'Return to batch','secondary')}
    </div>`).join('')}</section>`;
}
function issueCard(issue) {
  return `<div class="issue-card">${icon('warn',20)}<div><b>${escapeText(issue.name)}</b><p>${escapeText(issue.details)}</p></div>
    ${issue.id?button('defer:'+issue.id,'Set aside','secondary',`aria-label="Set aside ${escapeText(s.ids[issue.id].name)}"`):''}</div>`;
}
function lockButton(step) {
  if(step.linked) return '';
  const active=!!locks[step.id];
  const label=active?'Unlock destination':'Keep this destination when trying other beds';
  return button('lock:'+step.id,icon(active?'lock':'unlock',16),'bed-lock',
    `aria-pressed="${active}" title="${label}" aria-label="${label} for ${escapeText(s.ids[step.id].name)}"`);
}
function toggleLock(id) {
  const step=result?.steps?.find(x=>x.id===id&&!x.linked);
  if(!step) return;
  if(locks[id]) delete locks[id];else locks[id]=step.to;
  lastChoice=null;
  render();
  $('[data-act="lock:'+id+'"]').focus({preventScroll:true});
  toast(locks[id]?'This destination stays fixed when you try other beds.':'Destination unlocked.');
}
function comparePlan(steps,other,side) {
  const alerts=steps.flatMap(x=>x.warnings).length;
  const list=steps.map((x,i)=>{
    const record=other.get(x.id);
    const changed=record.changed;
    const partner=side==='current'?record.after:record.before;
    const note=!partner?(side==='current'?'No longer moving':'Added move'):
      partner.to!==x.to?'Different bed':partner.position!==i+1?'Order changes':'Checks change';
    return `<li class="${changed?'changed':''}">
      <span class="order-dot">${i+1}</span>
      <div>${moveOrigin(x)}<b>${escapeText(s.ids[x.id].name)}</b>${goBedLink(x,i,side,cellLabel(s.locations[x.to]))}
        ${x.linked?extraMoveDetails(steps,i,side):x.neededBy?`<small>Frees a bed for ${escapeText(s.ids[x.neededBy].name)}</small>`:''}
        ${changed?`<small class="change-caption">${side==='current'&&partner?'Current choice':note}</small>`:''}
        ${x.warnings.map(w=>`<small class="option-warn">${escapeText(w)}</small>`).join('')}
      </div></li>`;
  }).join('');
  return `<section class="option-list ${side}">
    <h3>${side==='current'?'Current plan':'Alternative'}</h3>
    <p>${moveTotals(steps)} · ${alerts} warning${alerts===1?'':'s'}</p>
    <ol>${list}</ol></section>`;
}
function alternate(i) {
  const previous=result.steps, move=previous[i];
  if(locks[move.id]) return;
  const exclusions=[...skipped,move.id+'/'+move.to];
  const next=Demo.propose(s,exclusions,locks);
  if(!next.steps) {
    const details=next.issues?.[0]?.details||'Other arrangements may exist.';
    result.note='No alternative found for '+s.ids[move.id].name+'. '+details;
    result.blocked=true;
    render(true);return;
  }
  compareOptions({next,exclusions,fixed:locks});
}
function compareOptions(option) {
  comparison=option;
  const {next,manual}=option,previous=result.steps;
  const changes=Demo.differences(previous,next.steps);
  const lookup=new Map(changes.map(x=>[x.id,x]));
  const changed=changes.filter(x=>x.changed).length;
  modal('Compare plans',`<div class="plan-compare">
    <p>${changed===1?'Only '+escapeText(s.ids[changes.find(x=>x.changed).id].name)+'’s move changes.':changed+' moves change. Review the highlighted rows.'}</p>
    ${manual?lockNote(manual):''}
    <div class="option-pair">${comparePlan(previous,lookup,'current')}${comparePlan(next.steps,lookup,'alternative')}</div>
    </div>`,button('close','Keep current plan')+button('use-option','Use alternative','primary'));
}
function useOption() {
  if(!comparison) return;
  const {next,exclusions,fixed,manual}=comparison;
  lastChoice=result?.steps?{steps:result.steps,skipped,locks}:null;
  editingPeople=false;
  result=next;
  skipped=exclusions;
  locks=fixed;
  comparison=null;
  go('plan');
  toast(manual?'Destination locked for '+s.ids[manual].name+'. Review the full sequence.':'Alternative selected. Review the new sequence.');
}
function lockNote(id) {
  return `<p class="lock-note">${icon('lock',16)} Keep ${escapeText(s.ids[id].name)} in this bed when trying other options.</p>`;
}
function inspectChoice(index,bed) {
  const request=s.stage[index], e=Demo.inspect(s,request,bed);
  const other=Object.keys(locks).find(id=>id!==request.id&&locks[id]===bed.id);
  if(other||locks[request.id]&&locks[request.id]!==bed.id) {
    e.canTry=false;
    e.check.blocks.push('Unlock the destination for '+s.ids[other||request.id].name+' in Moves first');
  }
  return e;
}
function tryDestination(index,code) {
  const request=s.stage[index], bed=s.locations[code];
  if(!request||!bed||!inspectChoice(index,bed).canTry) return;
  const id=request.id, fixed={...locks,[id]:code};
  const exclusions=skipped.filter(x=>x!==id+'/'+code);
  const next=Demo.propose(s,exclusions,fixed);
  const back=button('inspect-for:'+index+'|'+code,icon('back',16)+'Back to checks');
  if(!next.steps) {
    modal('No plan found for this bed',`<p>${escapeText(s.ids[id].name)} · ${cellLabel(bed)}</p>`+
      next.issues.map(issue=>callout(escapeText(issue.details),'warn')).join('')+
      '<p>Your batch and the current board are unchanged.</p>',back+button('page:plan','View planner','primary'));
    return;
  }
  const choice={manual:id,next,exclusions,fixed};
  if(result?.steps&&Demo.differences(result.steps,next.steps).some(x=>x.changed)) {
    compareOptions(choice);return;
  }
  comparison=choice;
  const warnings=next.steps.flatMap(x=>x.warnings.map(w=>callout(escapeText(s.ids[x.id].name)+' · '+escapeText(w),'warn')));
  modal('Try this bed in the plan',`<p>Proposed sequence · No moves made</p>`+
    summary(next.steps,'manual')+warnings.join('')+lockNote(id),
    back+button('use-option',icon('lock',15)+'Use in planner','primary'));
}
function undoChoice() {
  if(!lastChoice) return;
  result={steps:lastChoice.steps};
  skipped=lastChoice.skipped;
  locks=lastChoice.locks;
  lastChoice=null;
  render(true);
}
function planTools() {
  return `<div class="inline wrap">
    ${button('bed-preview:0',icon('eye',16)+'Before and after','secondary view-before')}
    ${lastChoice?button('undo-choice',icon('back',16)+'Undo switch','textbutton'):''}
    ${skipped.length&&!Object.keys(locks).length?button('propose',icon('reset',15)+'Restore first plan','textbutton'):''}
    </div>`;
}
function outsideBatch() {
  if(!s.deferred.length) return '';
  return `<p class="aside-summary">${icon('clock',16)} Set aside · ${s.deferred.map(x=>escapeText(s.ids[x.id].name)).join(', ')}</p>`;
}

function bedPreview(number) {
  const steps=result?.steps;
  if(!steps||number<0||number>steps.length) return;
  const changes=Demo.bedChanges(s.occupancy,steps,number);
  const step=steps[number-1], person=step&&s.ids[step.id];
  const occupant=(id,move,caption)=>{
    const label=`<small class="change-caption-small">${caption}</small>`;
    return id?`<div class="preview-person">${label}<span class="avatar">${initials(s.ids[id])}</span>
    <div>${escapeText(s.ids[id].name)}${move&&!step?moveOrigin(move):''}</div></div>`:
    `<div class="preview-person empty-bed">${label}${icon('bed',19)}Vacant</div>`;
  };
  const beforeLabel=number?'Before move '+number:'Current',afterLabel=number?'After move '+number:'Proposed';
  const destinations=new Map(steps.map((x,i)=>[x.to,i]));
  const rows=changes.map(({code,before,after})=>{
    const b=s.locations[code];
    const label=`${b.dorm?'Dorm':'Cell'} ${b.label} · Bed ${b.bed}`;
    const i=destinations.get(code);
    return `<div class="bed-change">
      <div class="change-place">${after&&i!==undefined?goBedLink(steps[i],i,'preview',label):`<b>${label}</b>`}
      <small>${Demo.facilities[b.site]} · ${Demo.postLabel(b.floor)} · ${b.module}</small></div>
      ${occupant(before,null,beforeLabel)}${icon('arrow',17)}${occupant(after,steps[i],afterLabel)}</div>`;
  }).join('');
  const prior=step?steps.findIndex(x=>x.from===step.to):-1;
  const next=step?steps.findIndex(x=>x.to===step.from):-1;
  const note=step?(prior>=0?'Move '+(prior+1)+' frees this bed.':!step.from?'Arriving from intake.':'')+
    (next>=0?' This frees a bed for '+s.ids[steps[next].id].name+'.':''):'';
  const title=step?'Move '+number+' of '+steps.length+' · '+person.name:
    changes.length+(changes.length===1?' bed changes':' beds change')+' across '+steps.length+(steps.length===1?' move':' moves');
  const intro=`<div class="between wrap"><h3>${escapeText(title)}</h3>${step?button('bed-preview:0',icon('layers',15)+'All moves','textbutton'):pill('Preview only')}</div>`;
  const back=number?button('bed-preview:'+(number-1),icon('back',15)+(number===1?'Overview':'Previous')):button('close','Back to plan');
  const forward=number===steps.length?button('close',icon('check',16)+'Done','primary'):
    button('bed-preview:'+(number+1),(number?'Next move':'Step through')+icon('arrow',15),'primary');
  modal('Before and after',`<section class="bed-preview">${intro}
    ${number?`<div class="step-progress" aria-hidden="true">${steps.map((x,i)=>`<i class="${i<number?'active':''}"></i>`).join('')}</div>`:''}
    ${note.trim()?`<p>${escapeText(note.trim())}</p>`:''}
    ${step?`<div class="preview-origin">${moveOrigin(step)}${goBedLink(step,number-1,'preview')}</div>`:''}
    <div class="bed-change labels"><span>Location</span><span>${beforeLabel}</span>
      <span></span><span>${afterLabel}</span></div>
    ${rows}
    ${step?.linked?spaceNote(Demo.spaceReason(s,steps,number-1,{fixed:locks,skipped})):''}
    ${step?step.warnings.map(w=>callout(escapeText(w),'warn')).join(''):''}
    <small>Only affected beds are shown. The board is unchanged.</small></section>`,back+forward);
}

/* A request can also free a bed. Its place in the batch comes from the
   original request list (step.linked), independently of its dependencies. */
function moveOrigin(step) {
  const extra=step.linked;
  return `<span class="origin ${extra?'extra':'requested'}">${icon(extra?'link':'people',14)}${extra?'Extra move':'Your batch'}</span>`;
}
function moveTotals(steps) {
  const extra=steps.filter(x=>x.linked).length;
  return `${steps.length-extra} in your batch${extra?' · '+extra+' extra move'+(extra===1?'':'s'):''}`;
}
function moveRelationships(steps) {
  const leaves=new Map(),arrives=new Map();
  for(const [i,x] of steps.entries()) {
    if(x.from) leaves.set(x.from,i);
    arrives.set(x.to,i);
  }
  return steps.map((x,i)=>({
    prior:leaves.has(x.to)&&leaves.get(x.to)<i?leaves.get(x.to):null,
    later:arrives.has(x.from)&&arrives.get(x.from)>i?arrives.get(x.from):null
  }));
}
function goBedLink(x,i,view='plan',label='Go to bed') {
  const address=cellLabel(s.locations[x.to]);
  const aria=`Go to bed for ${s.ids[x.id].name} · ${address}`;
  return button('destination:'+view+'|'+i,label+icon('next',14),'go-bed','aria-label="'+escapeText(aria)+'"');
}
function routeLabel(code) {
  if(!code) return `<span class="from-intake">Intake</span>`;
  const b=s.locations[code];
  return `<b>${Demo.facilities[b.site]} ${b.module}-${b.label}</b> <span class="bed-suffix"><i>· </i>Bed ${b.bed}</span>`;
}
function reviewMoves(steps) {
  const relations=moveRelationships(steps);
  const warningCount=steps.flatMap(x=>x.warnings).length;
  const list=steps.map((step,i)=>{
    const p=s.ids[step.id], {prior,later}=relations[i];
    const explanation=[
      prior!==null?'After move '+(prior+1):'',
      later!==null?'Frees a bed for '+s.ids[steps[later].id].name:''
    ].filter(Boolean).join(' · ')||p.reason;
    const target=s.locations[step.to];
    const destination=goBedLink(step,i,'plan',`<span>${routeLabel(step.to)}</span><em>Go to bed</em>`);
    return `<li class="move-item ${step.linked?'extra-move':'requested-move'}">
      <span class="step-number" aria-label="Move ${i+1}">${i+1}</span>
      <div class="move-content">
        <div class="move-who">${moveOrigin(step)}<b>${escapeText(p.name)}</b><small>${escapeText(explanation)}</small></div>
        <div class="move-route">
          <span class="move-from">${routeLabel(step.from)}</span>${icon('arrow',19)}
          <div class="move-to" title="${escapeText(locationPath(target))}">${destination}${lockButton(step)}</div>
        </div>
        <div class="move-options">
          ${button('why:'+i,icon('info',16)+'Why this move?','textbutton')}
          ${button('alternate:'+i,locks[step.id]?icon('lock',16)+'Bed locked':icon('plan',16)+'Try another bed','secondary',locks[step.id]?'disabled':'')}
        </div>
        ${step.linked?spaceNote(Demo.spaceReason(s,steps,i,{fixed:locks,skipped})):''}
        ${step.warnings.map(w=>callout(escapeText(w),'warn')).join('')}
      </div></li>`;
  }).join('');
  return `<section class="panel sequence">
    <div class="between wrap plan-head"><div class="inline wrap">
      <h2>Move order</h2>
      ${warningCount?pill(icon('warn',14)+warningCount+' warning'+(warningCount===1?'':'s'),'amber'):''}</div>
      ${planTools()}</div>
    ${result.note?callout(escapeText(result.note),result.blocked?'warn':'info'):''}
    <ol class="moves" aria-label="Proposed move order">${list}</ol>
    ${outsideBatch()}<div class="foot">${result.blocked?button('keep-plan','Keep previous plan','secondary'):button('confirm','Review submission'+icon('arrow'),'primary')}</div>
  </section>`;
}

function extraMoveDetails(steps,i,view) {
  const option=view==='alternative'||view==='manual'?comparison:null;
  const info=Demo.spaceReason(s,steps,i,{fixed:option?.fixed??locks,skipped:option?.exclusions??skipped});
  if(!info) return '';
  return `<details class="extra-reason"><summary>Why free a bed for ${escapeText(s.ids[info.person].name)}?</summary>
    ${spaceNote(info)}</details>`;
}
function spaceMessage(info) {
  const place=Demo.siteScope(info.site),name=s.ids[info.person].name;
  const count=info.matches===1?'1 open bed matches':info.matches+' open beds match';
  if(info.reason==='no-match') {
    if(!info.open) return 'No open beds '+place+'.';
    if(!info.withinRange) return 'No open bed '+place+' fits this class and housing.';
    if(info.open===1) return 'The only open bed '+place+' does not meet all requirements.';
    return 'None of the '+countText(info.open)+' open beds '+place+' meet '+name+'’s requirements.';
  }
  const why={
    fixed:'This destination is locked.',
    skipped:'The open options were skipped.',
    reserved:'Other moves in the plan use those openings.',
    batch:'This sequence uses an occupied bed to complete the batch.'
  };
  return count+' '+place+'. '+why[info.reason];
}
function spaceNote(info,detail=false) {
  if(!info) return '';
  const names=detail||!info.withinRange?['Class '+info.rank,info.housing,...info.features]:
    info.features.length?info.features:['Class '+info.rank,info.housing];
  const tags=names.map(t=>`<span>${escapeText(t)}</span>`).join('');
  const bed=s.locations[info.bed],person=s.ids[info.person],helper=s.ids[info.helper];
  const head=detail?`<h3>Why move ${escapeText(helper.name)} first?</h3>`:'';
  const openLabel=info.site===Demo.anySite?'All open beds':'Open '+Demo.siteScope(info.site);
  const stages=[[openLabel,info.open],['Fit class and housing',info.withinRange]];
  for(const x of info.path) stages.push([x.tag,x.count]);
  if(!info.path.length||info.path.at(-1).count!==info.matches) stages.push(['Meet all rules',info.matches]);
  const counts=detail?`<div class="need-counts">${stages.map(([label,value])=>
    `<span><b>${countText(value)}</b>${escapeText(label)}</span>`).join(icon('arrow',15))}</div>
    <small>After move ${info.index+1}, ${escapeText(person.name)} can use ${escapeText(helper.name)}’s bed at ${cellLabel(bed)}.</small>`:'';
  return `<div class="space-note ${detail?'need-detail':''}">${head}
    <div class="need-copy"><span>${escapeText(spaceMessage(info))}</span><div class="need-tags">${tags}</div></div>
    ${counts}</div>`;
}
