/* The demo uses the three recorded row shapes. Dates and rows are synthetic.
   Compare local calendar components without changing the time zone. */
const HousingRecords = (() => {
  const sample=typeof module!=='undefined'?require('./sample.js'):SampleHousing;
  const two=n=>String(n).padStart(2,'0');
  const calendar=Array.from({length:12},(_,i)=>{
    const d=new Date(Date.UTC(2026,11,14-(11-i)*7));
    return two(d.getUTCMonth()+1)+'/'+two(d.getUTCDate())+'/'+d.getUTCFullYear();
  });
  function stamp(value) {
    const parts=/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(value);
    if(!parts) return '';
    const [,m,d,y,h,min,s]=parts;
    if(+m<1||+m>12||+h>23||+min>59||+s>59||+d<1||+d>new Date(Date.UTC(+y,+m,0)).getUTCDate()) return '';
    return y+m+d+h+min+s;
  }
  const day=value=>stamp(value).slice(0,8);
  const at=(date,time='08:00:00')=>date+' '+time;
  function classValue(value) {
    const raw=String(value??'').trim();
    return /^\d+(\.0+)?$/.test(raw)?Number(raw):null;
  }
  // Keep the whole most recent hazard snapshot, including ties. A class
  // conflict at the same timestamp is unresolved until a person reviews it.
  function latest(rows,date) {
    const cutoff=stamp(at(date,'23:59:59')), groups=new Map();
    for(const row of rows) {
      const key=stamp(row.CREATE_DT), prior=groups.get(row.CIN);
      if(!key||key>cutoff||(prior&&prior.key>key)) continue;
      if(!prior||prior.key<key) groups.set(row.CIN,{key,rows:[row]});
      else prior.rows.push(row);
    }
    return groups;
  }
  function profileAt(records,date) {
    const classes=new Map(), hazards=new Map();
    for(const [id,{rows}] of latest(records.classes,date)) {
      const ranks=new Set(rows.map(row=>classValue(row.SEC_CLASS)));
      classes.set(id,ranks.size===1?[...ranks][0]:null);
    }
    for(const [id,{rows}] of latest(records.hazards,date)) hazards.set(id,rows);
    return {classes,hazards};
  }
  function census(stays,date,lookup) {
    const cutoff=day(at(date)), occ={}, homes=new Set();
    for(const row of stays) {
      const start=day(row.IN_DT), end=day(row.OUT_DT);
      if(!start||start>cutoff||row.OUT_DT&&(!end||end<=cutoff)) continue;
      const bed=lookup(row);
      if(!bed||!row.CIN||occ[bed]||homes.has(row.CIN)) throw Error('Unresolved demo stay');
      occ[bed]=row.CIN;
      homes.add(row.CIN);
    }
    return occ;
  }
  function stay(b,id,start,end='') {
    return {CIN:id,...b.source,IN_DT:start,OUT_DT:end,CNG_DT:end||start};
  }
  const codeKeys=new Map(Object.entries(sample.hazardCodes).map(([key,code])=>[code,key]));
  const hazardKey=code=>codeKeys.get(code)??(!sample.policy&&code==='P'?'pc':!sample.policy&&code.startsWith('WB')?'worker':code);
  function hazardSnapshot(id,tags,when) {
    return tags.map((h,i)=>({
      CIN:id,HAZARD_TYPE:sample.hazardCodes[h]||h,ABSOLUTE_CODE:'',HAZARD_DESC:h,TYPE_GROUP:h==='gen'?'S':'H',
      CREATE_DT:when,CNG_DT:when,CREATE_BOOKNUM:'S'+id.slice(1),SEQ:String(i)
    }));
  }
  // Before assignment a correction replaces the draft intake snapshot.
  function recordIntake(s,p) {
    const records=s.records, when=at(records.reference,'12:00:00');
    p.hazardRows=hazardSnapshot(p.id,p.hazards,when);
    records.classes=records.classes.filter(row=>row.CIN!==p.id);
    records.classes.push({CIN:p.id,CREATE_DT:when,SEC_CLASS:p.rank+'.0'});
    records.hazards=records.hazards.filter(row=>row.CIN!==p.id).concat(p.hazardRows);
  }
  function create(s,sourceKey) {
    const stays=[], classes=[], hazards=[];
    const reference=calendar.at(-1), start=at(calendar[0]);
    const bySource=new Map(s.beds.map(b=>[b.bedKey,b.id]));
    for(const p of s.people) {
      classes.push({CIN:p.id,CREATE_DT:start,SEC_CLASS:p.rank+'.0'});
      const changed=!sample.policy&&p.id===s.examples[1];
      if(changed) hazards.push(...hazardSnapshot(p.id,['gen','medical'],start));
      hazards.push(...hazardSnapshot(p.id,p.hazards,changed?at(reference,'09:00:00'):start));
    }
    // Form a stable 12-week sample using bed-level stays, with the original
    // practice board as the final snapshot. No historical counts are imported.
    let prior=0, accessibleArrival=0;
    for(const [i,m] of s.modules.entries()) {
      const pool=m.beds.filter(b=>!b.closed&&!b.unverified);
      const order=new Map(pool.map((b,j)=>[b.id,((j+17)*(i+67)*293)%991]));
      const filled=pool.filter(b=>s.occupancy[b.id]).sort((a,b)=>order.get(a.id)-order.get(b.id));
      const empty=pool.filter(b=>!s.occupancy[b.id]);
      const cap=Math.min(m.limit,pool.length);
      const high=m.low>=4, workers=m.title.startsWith('Worker');
      const growth=high?.19:workers?-.045:.06+.06*Math.sin(i);
      const goal=calendar.map((date,w)=>{
        if(date===reference) return filled.length;
        const variation=Math.sin(i*.77+w*1.24)*(high?.018:.051);
        return Math.min(cap,Math.max(0,Math.round(filled.length+cap*(variation-growth*(11-w)/11))));
      });
      for(const [n,b] of [...filled,...empty].entries()) {
        const id=s.occupancy[b.id]||'Past'+(++prior);
        if(!s.occupancy[b.id]&&goal.some(number=>n<number)) {
          classes.push({CIN:id,CREATE_DT:start,SEC_CLASS:String(m.low+n%(m.high-m.low+1))});
          const code=['Protective custody','Worker housing','Worker'].includes(b.title)?
            b.title==='Protective custody'?'P/C':'WKR':'GEN';
          if(!sample.policy||codeKeys.has(code)) hazards.push({CIN:id,HAZARD_TYPE:code,ABSOLUTE_CODE:'',HAZARD_DESC:hazardKey(code),
            TYPE_GROUP:'S',CREATE_DT:start,CNG_DT:start,CREATE_BOOKNUM:'S'+id,SEQ:'0'});
        }
        // Stagger some fictional arrivals so the small specialty pools have
        // a visible history even when their module is near full.
        const needs=s.ids[id]?.hazards||[];
        const arrives=needs.includes('access')?[0,0,3,0,6,0,8,0,9,11][accessibleArrival++%10]:
          needs.includes('tier') && n%3===0 ? 2+(n+i)%10:0;
        let from;
        for(const [w,number] of goal.entries()) {
          if(w<arrives) continue;
          if(n<number&&!from) from=at(calendar[w]);
          if(n>=number&&from) {
            stays.push(stay(b,id,from,at(calendar[w])));
            from=null;
          }
        }
        if(from) stays.push(stay(b,id,from));
      }
    }
    const records={classes,hazards,stays,reference};
    const snapshot=profileAt(records,reference);
    for(const p of s.people) {
      p.rank=snapshot.classes.get(p.id);
      p.hazardRows=snapshot.hazards.get(p.id)||[];
      p.hazards=p.hazardRows.map(row=>hazardKey(row.HAZARD_TYPE));
    }
    const lookup=row=>bySource.get(sourceKey(row));
    s.occupancy=census(stays,reference,lookup);
    s.history=calendar.slice(0,-1).map(date=>census(stays,date,lookup));
    s.records=records;
    s.bySource=bySource;
    return s;
  }
  function markKS(s,p) {
    if(p.hazards.includes('K/S')) return;
    p.hazards.push('K/S');
    p.hazardRows=hazardSnapshot(p.id,p.hazards,at(s.records.reference,'13:00:00'));
    s.records.hazards.push(...p.hazardRows);
  }
  function recordMoves(s,steps) {
    const {stays,reference}=s.records;
    const now=at(reference,'16:00:00');
    for(const step of steps) {
      const previous=stays.find(row=>row.CIN===step.id&&!row.OUT_DT);
      if(previous) previous.OUT_DT=previous.CNG_DT=now;
      stays.push(stay(s.locations[step.to],step.id,now));
    }
  }
  return {calendar,classValue,profileAt,census,stamp,create,markKS,recordIntake,recordMoves,hazardKey};
})();
if(typeof module!=='undefined') module.exports=HousingRecords;
