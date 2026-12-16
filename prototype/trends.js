/* Use one bed at most once in each view. Shared pools across different views
   deliberately overlap. No placement decision is made by these summaries. */
const Trends = (() => {
  const engine=typeof module!=='undefined'?require('./demo.js'):Demo;
  const records=typeof module!=='undefined'?require('./records.js'):HousingRecords;
  const types={
    high:['High security','lock'],
    tier:['Tier jumper safe','feature','Tier jumper safe'],
    access:['Wheelchair access','access','Wheelchair accessible'],
    pc:['Protective custody','people','Protective custody'],
    worker:['Worker housing','group','Worker housing'],
    sep:['Ad-sep','apart','Ad-sep'],
    lower:['Lower bunks','bed','Lower bunk'],
    all:['All housing','building']
  };
  const label=key=>key.startsWith('tag/')?key.slice(4):types[key]?.[0]||'Class '+key.slice(4);
  function includes(s,b,key,rank=0) {
    if(rank&&!(b.low<=rank&&rank<=b.high)) return false;
    if(key==='all') return true;
    if(key==='high') return b.low>=4;
    if(key.startsWith('rank')) {
      const rank=Number(key.slice(4));
      return b.low<=rank && rank<=b.high;
    }
    return engine.has(s,b,key.startsWith('tag/')?label(key):types[key][2]);
  }
  const demandTracked=key=>!key.startsWith('tag/')&&!['sep','lower'].includes(key);
  function needs(person,key,rank=0) {
    if(!person||rank&&person.rank!==rank) return false;
    if(key==='all') return true;
    if(key==='high') return person.rank>=4;
    if(key.startsWith('rank')) return person.rank===Number(key.slice(4));
    return person.hazards.includes(key);
  }
  function historicalProfiles(s) {
    if(s.pastProfiles) return s.pastProfiles;
    // Only re-evaluate events on days where the source set changes.
    const previous=new Map(), profiles=[];
    const events=[...s.records.hazards,...s.records.classes].map(row=>records.stamp(row.CREATE_DT)).sort();
    for(const date of records.calendar.slice(0,-1)) {
      const day=records.stamp(date+' 23:59:59');
      const last=events.findLast(t=>t<=day);
      if(!previous.has(last)) {
        const {classes,hazards}=records.profileAt(s.records,date);
        previous.set(last,Object.fromEntries([...classes].map(([id,rank])=>[id,{rank,
          hazards:(hazards.get(id)||[]).map(row=>records.hazardKey(row.HAZARD_TYPE))}])));
      }
      profiles.push(previous.get(last));
    }
    s.pastProfiles=profiles;
    return profiles;
  }
  function report(s,key,site=-1,weeks=12,detail=true,rank=0) {
    const units=s.modules.filter(m=>m.size&&(site===-1||site===m.site));
    const rows=[];
    for(const m of units) {
      const beds=m.beds.filter(b=>includes(s,b,key,rank));
      if(!beds.length) continue;
      const info=engine.capacity(m,s.occupancy,beds);
      const matching=beds.filter(b=>s.occupancy[b.id]&&needs(s.ids[s.occupancy[b.id]],key,rank)).length;
      rows.push({m,beds,...info,matching});
    }
    const dates=records.calendar.slice(-weeks);
    const snapshots=[...s.history,s.occupancy].slice(-weeks);
    const profiles=detail?[...historicalProfiles(s),s.ids].slice(-weeks):[];
    const series=snapshots.map((occ,w)=>{
      let free=0, used=0, demand=0;
      for(const row of rows) {
        const c=occ===s.occupancy?row:engine.capacity(row.m,occ,row.beds);
        used+=c.used; free+=c.free;
      }
      if(detail&&demandTracked(key)) {
        for(const m of units) for(const b of m.beds) {
          if(occ[b.id]&&needs(profiles[w][occ[b.id]],key,rank)) demand++;
        }
      }
      return {free,used,demand,usable:used+free,date:dates[w]};
    });
    const now=series.at(-1);
    const matching=rows.reduce((sum,row)=>sum+row.matching,0);
    const pending=s.stage.filter(x=>(site===-1||site===x.site)&&needs(s.ids[x.id],key,rank));
    // Use four weekly readings to provide context for a low-space flag.
    // Never project a decline from one observation or a single drop.
    const last=series.slice(-4);
    const draw=last[0].free-now.free;
    const sustained=last.length===4&&last.slice(1).every((day,i)=>day.free<last[i].free);
    const pace=sustained&&now.free>0&&draw>=now.free ? Math.ceil(3*now.free/draw):null;
    const low=now.usable>0&&now.free/now.usable<=.05;
    return {key,rank,site,series,rows,now,matching,pending,low,pace,change:now.free-series[0].free};
  }
  function compareRange(s,m,low,high) {
    const {free,used}=engine.capacity(m,s.occupancy);
    const outside=m.beds.filter(b=>{
      const p=s.ids[s.occupancy[b.id]];
      return p && (p.rank==null || p.rank<low || p.rank>high);
    });
    const delta=Array.from({length:6},(_,i)=>{
      const n=i+1;
      return Number(low<=n&&n<=high)-Number(m.low<=n&&n<=m.high);
    });
    return {free,used,outside,delta};
  }
  return {types,label,includes,report,needs,demandTracked,compareRange};
})();
if(typeof module!=='undefined') module.exports=Trends;
