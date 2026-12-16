/* Build an inventory and fictional census for training. */
const SampleHousing = (() => {
  const layout=typeof module!=='undefined'?require('./layout.js'):HousingLayout;
  const bedTags=typeof module!=='undefined'?require('./bed-tags.js'):BedTags;
  const sharedTitle='General population, tier jumper safe cells 10-16';
  const general='General population', access='Wheelchair accessible', tier='Tier jumper safe';
  const sampleTitles={
    'W/1/ELM':'Medical · accessible cell 04','W/1/ASH':'Shared cells',
    'W/3/ROSE':sharedTitle,'S/2/PINE':sharedTitle,'H/2/EAST':'Group A','H/2/WEST':'Group B',
  };
  function titleFor(m,i) {
    if(layout.imported) return 'Pending title';
    if(m.uid==='C/3/PEAR') return i<8?'Protective custody':i<16?'Tier jumper safe cells':'General population';
    return sampleTitles[m.uid]||m.role||general;
  }
  function titleTags(title) {
    const entries={
      [sharedTitle]:[[tier,Array.from({length:7},(_,i)=>String(i+10))],[general,null]],
      'Medical · accessible cell 04':[[access,['04']],[general,null]],
      'Accessible single cells':[[access,['01','02','03','04','05','06']],[general,null]],
      'Tier jumper safe cells':[[tier,null],[general,null]], 'Jump-risk':[[tier,null]],
      'Worker':[['Worker housing',null]], 'Worker housing':[['Worker housing',null]],
      'Protective custody':[['Protective custody',null]],
      'Ad-sep':[['Ad-sep',null]], 'Group A':[['Group A',null]], 'Group B':[['Group B',null]],
      'Separation':[['Separation',null]],
    };
    return new Map(entries[title]||[[general,null]]);
  }
  function features(bed,count) {
    if(count===1) return ['Single bed'];
    const labels={B:'Lower bunk',M:'Middle bunk',T:'Upper bunk',L:'Left bed',R:'Right bed'};
    return [labels[bed.at(-1)]||'Numbered bed'];
  }
  function inventory(sourceKey) {
    const modules=layout.modules(), floors=[], tags=new Map(), cells=[], beds=[];
    for(const m of modules) {
      const {fac,site,floor,ward,code,uid}=m;
      const address={FAC:fac,POST:floor,WARD:ward};
      const key=sourceKey(address,3);
      let post=floors.find(f=>f.site===site&&f.number===floor);
      if(!post) {
        post={site,number:floor,modules:[],tags:[]};
        if(m.lower) post.tags.push('Lower level');
        floors.push(post);
      }
      post.modules.push(uid);
      const {area,low,high}=m;
      Object.assign(m,{key,inactive:false,rooms:[],beds:[],titles:[]});
      for(const [i,spec] of layout.rooms(m).entries()) {
        const title=titleFor(m,i);
        if(!tags.has(title)) tags.set(title,titleTags(title));
        if(!m.titles.includes(title)) m.titles.push(title);
        const {label,dorm}=spec;
        const target={...address,CELL:label};
        const room=uid+'/'+label;
        const cell={room,label,dorm,site,floor,area,title,low,high,module:code,unit:uid,moduleKey:key,
          cellKey:sourceKey(target,4),floorTags:post.tags,
          closed:spec.status.every(v=>v==='closed')};
        const spaces=spec.beds.map((bed,j)=>{
          const source={...target,BED:bed};
          return {...cell,bed,source,bedKey:sourceKey(source),id:room+'/'+bed,bedTags:features(bed,spec.beds.length),
            closed:spec.status[j]==='closed',unverified:spec.status[j]==='unverified'};
        });
        const item={...cell,id:'cell/'+room,beds:spaces};
        m.rooms.push(item); cells.push(item);
        m.beds.push(...spaces); beds.push(...spaces);
      }
      m.title=m.titles.length>1?'Mixed cell types':m.titles[0]||'';
    }
    return {floors,modules,cells,beds,tags,units:Object.fromEntries(modules.map(m=>[m.uid,m])),
      locations:Object.fromEntries(beds.map(b=>[b.id,b]))};
  }
  const given='Adrian Alan Amir Andre Ari Arun Austin Avery Beau Blake Blair Cameron Casey Chris Cory Cyrus Dakota Dale Devon Drew Dylan Eden Eli Ellis Emerson Eric Finley Frankie Gabriel Harper Ian Imani Jalen Jesse Jay Jules Julian Kai Kit Lee Lou Luka Logan Luis Max Mason Mel Miles Morgan Nico Noah Omar Oscar Parker Quinn Reese Remy Riley River Robin Sage Sasha Seth Shawn Sky Theo Troy Wade Will Alex Dylan Javier Devin Glenn Ray Bailey Ezra Jonah Kerry Nico Noel Harley Sam Jordan Jules Lynn Robin Ellis Pat Justice Terry Evan Sidney Gray Dana Skylar Dylan Lane Emilio Jayden Ashley Kendall Blair Reese'.split(' ');
  const family='Wells Cross Cruz Price King Park Gray Webb Shah Ford Diaz Mills Chen Patel Hill Reed Kim Hall Wade Meyer Bello Davis Hart Wong Fox Young Wood Ortiz Shaw Baker Lin Harper Kerr Banks Vega Ross Jones Nguyen White Mason Cook Long Li Boyd James Soto Dean White Murphy Scott Ray Burns Tran Chan Lake Green Miller Grant Smith Ali Lee Stone Turner Short Pope Ford Park North Kent Ortiz Yang Hu Smith Kelly Bell Davis Taylor Reed Cruz Kemp Clark Brooks Gordon Perry Singer Clark Hughes Harris Johnson Torres Wang Mitchell Reed Martin Snow Taylor Paul Barnes Blake Lane Cole Flores'.split(' ');
  const addresses={
    evan:'W/1/ELM/04/001', leon:'W/1/ELM/05/001', rowan:'W/1/ELM/06/001',
    dana:'W/1/ASH/01/B', eden:'W/1/ASH/02/B', jamie:'R/A/HUT/1/01'
  };
  const reserved=layout.imported?{}:{
    [addresses.evan]:'Evan Cole',[addresses.leon]:'Leon Lane',[addresses.rowan]:'Rowan Brooks',
    [addresses.dana]:'Dana Jones',[addresses.eden]:'Eden West',[addresses.jamie]:'Jamie Park'
  };
  const policy=globalThis.HousingPolicy;
  const hazardCodes=policy?.codes??{tier:'JMP',access:'WCH',medical:'MED',pc:'P/C',worker:'WKR','K/S':'K/S',gen:'GEN',cv:'CV',gas:'GAS'};
  function applyPolicy(s) {
    // Map only documented identifiers. Two rows may never rename the same cell.
    const renamed=new Set();
    for(const [i,row] of policy.moduleTypes.entries()) {
      const m=s.units[row.module], field='moduleTypes['+i+']';
      if(!Object.hasOwn(s.units,row.module)||!m.rooms.length) throw Error(field+' unknown or empty module '+row.module);
      const rooms=new Map(m.rooms.map(c=>[c.label,c]));
      for(const label of row.cells||rooms.keys()) {
        const room=rooms.get(label);
        if(!room) throw Error(field+' unknown cell '+row.module+'/'+label);
        if(renamed.has(room)) throw Error(field+' repeats '+row.module+'/'+label);
        renamed.add(room);
        room.title=row.title;
        for(const b of room.beds) b.title=row.title;
      }
    }
    // The sheet import covers the complete layout. A sample title or inferred
    // floor/bunk feature must never silently add a site tag.
    if(policy.bedSource==='csv') {
      if(renamed.size!==s.cells.length) throw Error('Missing cell titles in module-types.csv.');
      const approved=new Set(policy.layoutTags);
      for(const floor of s.floors) {
        const tags=floor.tags.filter(tag=>approved.has(tag));
        floor.tags.splice(0,floor.tags.length,...tags);
      }
      for(const b of s.beds) b.bedTags=b.bedTags.filter(tag=>approved.has(tag));
    }
    s.tags.clear();
    for(const m of s.modules) {
      m.titles=[...new Set(m.rooms.map(c=>c.title))];
      m.title=m.titles.length>1?'Mixed cell types':m.titles[0]||'';
      for(const title of m.titles) if(!s.tags.has(title)) s.tags.set(title,new Map());
    }
    for(const [i,g] of policy.grants.entries()) {
      if(!s.tags.has(g.title)) throw Error('grants['+i+'] unknown title "'+g.title+'". Check inventory.json.');
      const grant=g.all?null:{cells:g.cells,beds:new Map(g.beds)};
      s.tags.get(g.title).set(g.tag,grant);
    }
  }
  function populate(s,anySite) {
    const people=[],ids={},occupancy={};
    const names=new Set([...Object.values(reserved),'Jordan Ellis','Sam Blair','Micah Hill','Alex Kim','Rory Bell','Cameron Reed','Taylor Shaw']);
    let serial=0;
    function nextName() {
      let name;
      do {
        const i=serial++;
        name=given[i%given.length]+' '+family[(Math.floor(i/given.length)+i%given.length*29)%family.length]+(i>=given.length*family.length?' '+(i+1):'');
      } while(names.has(name));
      names.add(name);
      return name;
    }
    function person(name,rank,hazards,site,reason='Housing change',sex='Male') {
      const id='D'+(2101+people.length);
      const p={id,name,rank,site,reason,hazards,separate:[],listLoaded:true,
        profile:{race:'Not recorded',sex}};
      people.push(p); ids[id]=p;
      return id;
    }
    if(layout.imported) applyPolicy(s);
    for(const [index,m] of s.modules.entries()) {
      const available=m.beds.filter(b=>!b.closed&&!b.unverified);
      const cap=Math.min(m.limit,available.length);
      const fraction=m.low>=4?.94+(index%4)*.015:.74+(index%6)*.032;
      let target=Math.round(cap*fraction);
      if(!layout.imported&&m.uid==='W/1/ELM') target=cap-2;
      if(m.site===0&&m.role==='Worker') target=cap;
      if(!layout.imported&&(m.uid==='H/2/EAST'||m.uid==='H/2/WEST')) target=1;
      const chosen=available.filter(b=>reserved[b.id]);
      const pool=available.filter(b=>layout.imported||!reserved[b.id] && !['W/1/ASH/01/T','W/1/ASH/02/T','W/1/ELM/07/001','W/1/ELM/15/001'].includes(b.id));
      // Stable shuffle distributes openings across a large ward without changing them on refresh.
      let seed=1097+index*401;
      for(let i=pool.length-1;i>0;i--) {
        seed=(seed*16807)%2147483647;
        const j=seed%(i+1);
        [pool[i],pool[j]]=[pool[j],pool[i]];
      }
      chosen.push(...pool.slice(0,Math.max(0,target-chosen.length)));
      for(const [n,b] of chosen.entries()) {
        const tags=[];
        for(const [key,tag] of Object.entries({a:'Group A',b:'Group B',worker:'Worker housing',pc:'Protective custody',access,tier})) {
          if(bedTags.has(s,b,tag) && !((key==='access'||key==='tier') && (n%4===0||reserved[b.id]))) tags.push(key);
        }
        if(!reserved[b.id] && !tags.length && n%8===1) tags.push('gen');
        if(!reserved[b.id] && n%27===14) tags.push('medical');
        if(!reserved[b.id] && n%43===29) tags.push('cv');
        if(!reserved[b.id] && n%59===42) tags.push('gas');
        const rank=m.low+n%(m.high-m.low+1);
        occupancy[b.id]=person(reserved[b.id]||nextName(),rank,tags,m.site,'Housing change',m.area==='women'?'Female':'Male');
      }
    }
    if(layout.imported) {
      for(const p of people) p.hazards=p.hazards.filter(key=>Object.hasOwn(hazardCodes,key));
      return {...s,people,ids,occupancy,examples:[],stage:[]};
    }
    const {evan,leon,rowan,dana,jamie}=Object.fromEntries(Object.entries(addresses).map(([name,key])=>[name,occupancy[key]]));
    Object.assign(ids[jamie],{reason:'Housing change',rank:3});
    Object.assign(ids[rowan],{reason:'New separation',separate:[leon],hazards:['medical','K/S'],rank:2});
    ids[leon].hazards.push('K/S');
    ids[rowan].profile.race='Black';
    ids[evan].profile.race='Asian';
    const arrival=person('Jordan Ellis',2,['access','lower'],anySite,'New arrival');
    const extra=person('Sam Blair',1,['tier'],anySite,'New arrival');
    const conflict=person('Micah Hill',5,['access'],anySite,'New arrival');
    const first=person('Alex Kim',3,['a'],anySite,'New arrival');
    const second=person('Rory Bell',4,['a'],anySite,'New arrival');
    const sharedArrival=person('Cameron Reed',1,['lower'],anySite,'New arrival','Female');
    ids[sharedArrival].separate=[dana];
    ids[sharedArrival].hazards.push('K/S');
    ids[dana].hazards.push('K/S');
    // Exercise the list at demo scale. Keep the tutorial examples and original
    // housing issues stable by linking residents already in different modules.
    const pool=Object.entries(occupancy).filter(([bed])=>!reserved[bed]);
    let seed=314159;
    function pick() {
      seed=seed*16807%2147483647;
      return pool[seed%pool.length];
    }
    const added=new Set();
    for(let attempt=0;attempt<6000&&pool.length>1&&added.size<1200;attempt++) {
      const [bed,a]=pick(),[other,b]=pick(),key=[a,b].sort().join('/');
      if(added.has(key)||s.locations[bed].moduleKey===s.locations[other].moduleKey) continue;
      added.add(key);
      ids[a].separate.push(b);
      for(const id of [a,b]) if(!ids[id].hazards.includes('K/S')) ids[id].hazards.push('K/S');
    }
    const pending=person('Taylor Shaw',2,['K/S'],anySite,'New arrival');
    ids[arrival].profile.race='White';
    ids[pending].listLoaded=false;
    const examples=[arrival,rowan,jamie,extra,conflict,first,second,sharedArrival,pending];
    // A configured preview keeps fictional people, never unapproved demo policies or assignments.
    if(policy) {
      for(const p of people) p.hazards=p.hazards.filter(key=>Object.hasOwn(hazardCodes,key));
      applyPolicy(s);
    }
    return {...s,people,ids,occupancy,examples,dana,stage:policy?[]:[{id:arrival,site:anySite},{id:rowan,site:anySite}]};
  }
  return {layout,sharedTitle,inventory,applyPolicy,populate,hazardCodes,policy};
})();
if(typeof module!=='undefined') module.exports=SampleHousing;
