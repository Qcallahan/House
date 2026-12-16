/* In-memory intake records for the practice roster. */
const Intake=(()=>{
  const engine=typeof module!=='undefined'?require('./demo.js'):Demo;
  const records=typeof module!=='undefined'?require('./records.js'):HousingRecords;
  const sexes=['Male','Female','Unconfirmed'];
  const ranks=[1,2,3,4,5,6];
  const clean=value=>String(value??'').trim().replace(/\s+/g,' ');
  function nextId(s) {
    let last=0;
    for(const p of s.people) if(/^D\d+$/.test(p.id)) last=Math.max(last,Number(p.id.slice(1)));
    return 'D'+(last+1);
  }
  // Editing an arrival cannot erase a link recorded by another person.
  function externalLinks(s,id) {
    return id?engine.relatedPeople(s,s.ids[id]).filter(other=>!s.ids[id].separate.includes(other)||s.ids[other]?.separate.includes(id)):[];
  }
  function save(s,draft) {
    const {id,site=engine.anySite,rank,sex}=draft;
    const name=clean(draft.name), race=clean(draft.race)||'Not recorded';
    const previous=id&&s.ids[id];
    if(id&&(!previous?.created||engine.current(s.occupancy,id))) throw Error('Only new arrivals still in intake can be edited.');
    if(!name||name.length>60) throw Error('Enter a name of up to 60 characters.');
    if(race.length>40) throw Error('Use up to 40 characters for race.');
    if(!ranks.includes(rank)||!sexes.includes(sex)||!engine.validDestination(site)) throw Error('Check the facility, class and sex.');
    const hazards=[...new Set(draft.hazards)], separate=[...new Set(draft.separate)];
    if(separate.some(other=>other===id||!Object.hasOwn(s.ids,other))) throw Error('Choose a different person from the roster.');
    const linked=separate.length||externalLinks(s,id).length;
    if(linked&&!hazards.includes('K/S')) hazards.push('K/S');
    if(engine.reservations(s).filter(r=>hazards.includes(r.who)).length>1) throw Error('These tags require different reserved beds. Choose one.');
    const extras={...s.extraHazards};
    for(const key of hazards) {
      if(Object.hasOwn(engine.hazards,key)||Object.hasOwn(extras,key)) continue;
      const label=clean(draft.custom?.[key]);
      if(!/^custom\d+$/.test(key)||!label||label.length>40) throw Error('Check the hazard tags.');
      if(Object.values({...engine.hazards,...extras}).some(x=>x.toLowerCase()===label.toLowerCase())) throw Error('Choose the existing hazard tag.');
      extras[key]=label;
    }
    const p={id:id||nextId(s),created:true,reason:'New arrival',name,site,rank,profile:{sex,race},
      hazards,separate,listLoaded:!hazards.includes('K/S')||!!linked};
    records.recordIntake(s,p);
    s.extraHazards=extras;
    if(previous) s.people[s.people.indexOf(previous)]=p;
    else s.people.push(p);
    s.ids[p.id]=p;
    engine.indexSeparations(s);
    const request=s.stage.find(x=>x.id===id)||s.deferred.find(x=>x.id===id);
    if(request) {request.site=site;delete request.reason;}
    return p;
  }
  return {save,ranks,sexes,clean,externalLinks};
})();
if(typeof module!=='undefined') module.exports=Intake;
