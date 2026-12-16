// Run in a fresh Node process so each preview uses exactly one policy.
const fs=require('node:fs');
const input=JSON.parse(fs.readFileSync(0,'utf8'));
if(input) globalThis.HousingPolicy=input.policy;
const D=require('../prototype/demo.js');
const Sample=require('../prototype/sample.js');
const BedTags=require('../prototype/bed-tags.js');
const Intake=require('../prototype/intake.js');
const Records=require('../prototype/records.js');

function check(condition, message) {
  if(!condition) throw new Error(message);
}

function inventory(s) {
  const titles=[...s.tags.keys()].map(title=>{
    const modules={};
    for(const b of s.beds) if(b.title===title) {
      const cells=modules[b.unit]??={};
      (cells[b.label]??=[]).push(b.bed);
    }
    return {title,modules};
  });
  return {physicalTags:[...new Set(s.beds.flatMap(b=>[...b.floorTags,...b.bedTags]))],titles};
}

function bedReport(s,policy) {
  const report={layoutSource:policy.layout?'local layout.csv':'fictional demo',
    bedSource:policy.bedSource,layoutTags:policy.layoutTags,moduleTypes:policy.moduleTypes,
    grants:[],beds:[],warnings:[]};
  const places=new Map();
  for(const [key,g] of policy.grants.entries()) {
    const available=places.get(g.title);
    // Inventory is shared by exact title, even when its modules differ in size.
    const beds=available||s.beds.filter(b=>b.title===g.title);
    check(beds.length,'grants['+key+'] unknown title "'+g.title+'". Check inventory.json.');
    places.set(g.title,beds);
    for(const cell of g.cells||[]) {
      check(beds.some(b=>b.label===cell),'grants['+key+'] unknown cell "'+cell+'" for '+g.title);
    }
    for(const [cell,labels] of g.beds||[]) for(const label of labels) {
      check(beds.some(b=>b.label===cell&&b.bed===label),
        'grants['+key+'] unknown cell/bed "'+cell+'/'+label+'" for '+g.title);
    }
  }
  for(const g of policy.grants) {
    const allocation=s.tags.get(g.title).get(g.tag),modules={},missing={};
    const labels=new Map();
    for(const b of places.get(g.title)) {
      modules[b.unit]??=0;
      if(BedTags.covers(allocation,b)) modules[b.unit]++;
      if(!g.all) {
        if(!labels.has(b.unit)) labels.set(b.unit,new Set());
        labels.get(b.unit).add(b.label).add(b.label+'/'+b.bed);
      }
    }
    if(!g.all) {
      const requested=[...g.cells,...g.beds.flatMap(([cell,beds])=>beds.map(bed=>cell+'/'+bed))];
      for(const [unit,present] of labels) {
        const absent=requested.filter(label=>!present.has(label));
        if(absent.length) missing[unit]=absent;
      }
    }
    report.grants.push({title:g.title,tag:g.tag,modules,missing});
    if(Object.keys(missing).length) report.warnings.push('Some labels for '+g.title+' / '+g.tag+
      ' are absent in '+Object.keys(missing).join(', ')+'. Check grants[].missing in the bed map.');
  }
  const inService=new Set(s.beds.filter(b=>!b.unverified&&!b.closed&&s.units[b.unit].limit>0));
  const byBed={};
  for(const b of s.beds) {
    const tags=BedTags.sources(s,b,D.postLabel(b.floor)).map(t=>t.key);
    byBed[b.id]={title:b.title,tags,inService:inService.has(b)};
  }
  check(Object.keys(byBed).length===s.beds.length,'Duplicate bed identifier in inventory');
  report.coverage={modules:s.modules.filter(m=>m.beds.length).length,titles:s.tags.size,
    cells:s.cells.length,labels:s.beds.length,tagged:Object.values(byBed).filter(b=>b.tags.length).length};
  for(const name of policy.bedTags) {
    const marked=b=>D.has(s,b,name);
    const selected=s.beds.filter(marked);
    check(selected.length===s.beds.filter(b=>byBed[b.id].tags.includes(name)).length &&
      selected.every(b=>byBed[b.id].tags.includes(name)), 'Tag map and placement checks disagree for '+name);
    const usable=selected.filter(b=>inService.has(b)).length;
    report.beds.push({name,marked:selected.length,inService:usable});
    if(!usable) report.warnings.push('No in-service beds for '+name);
  }
  return {...report,byBed};
}

function verify({policy,cases}) {
  const s=D.create();
  const report={versionId:policy.versionId,people:Object.keys(policy.codes).length,
    rules:policy.policies.length,ruleCoverage:[],cases:[],...bedReport(s,policy)};
  const codeMap=new Map(Object.entries(policy.codes).map(([k,v])=>[v,k]));
  report.personTags=Object.entries(policy.codes).map(([key,code])=>{
    const rules=policy.policies.flatMap((r,i)=>r.who===key?[i-1]:[]);
    const tests=cases.flatMap((c,i)=>c.codes.includes(code)?[i]:[]);
    return {code,name:policy.hazards[key],role:key==='K/S'?'keepSeparate':rules.length?'rules':'informationOnly',rules,tests};
  });
  const untested=report.personTags.filter(row=>row.rules.length&&!row.tests.length);
  if(untested.length) report.warnings.push(untested.length+' person tags with rules have no direct case. See personTags in the report.');
  for(const [key,code] of Object.entries(policy.codes)) {
    check(Records.hazardKey(code)===key,'Person code did not round trip: '+code);
  }
  check(!s.people.some(p=>p.hazards.some(key=>!Object.hasOwn(policy.codes,key))),
    'Unexpected person tag in sample records');
  const inService=s.beds.filter(b=>report.byBed[b.id].inService);
  const referenced=new Set(policy.policies.flatMap(r=>[r.tag,...r.include,...r.exclude,...(r.backups||[])]));
  for(const {name,inService:usable} of report.beds) {
    check(usable||!referenced.has(name),'No in-service bed has the referenced tag "'+name+'". Check the grants.');
  }
  const reserved=D.reservations(s);
  for(const b of s.beds) {
    const owners=reserved.filter(r=>D.has(s,b,r.tag));
    check(owners.length<=1,'Conflicting reservations at '+b.id+' for '+owners.map(r=>r.tag).join(', '));
  }
  for(const [i,r] of policy.policies.entries()) {
    const path=i?'rules['+(i-1)+']':'keepSeparate';
    const scope=inService.filter(b=>D.inScope(s,b,r));
    check(scope.length,path+' has no in-service beds in scope');
    const coverage={path,scope:scope.length};
    if(r.kind==='tag') {
      Object.assign(coverage,{person:r.who==='all'?'*':policy.codes[r.who],bed:r.tag,
        action:r.avoid?'avoid':r.reserved?'reserve':'require',fallback:D.fallback(r)});
      const target=b=>D.has(s,b,r.tag);
      coverage.target=(r.reserved?inService:scope).filter(target).length;
      check(coverage.target,path+' has no matching beds in scope for '+r.tag);
      if(D.fallback(r)!=='stop') {
        const eligible=scope.filter(b=>!target(b)&&reserved.every(owner=>!D.has(s,b,owner.tag)||
          (r.reserved&&r.backups.includes(owner.tag))));
        const alternatives=r.backups.length?r.backups:[null];
        coverage.alternatives=alternatives.map(tag=>{
          const count=eligible.filter(b=>!tag||D.has(s,b,tag)).length;
          check(count,path+' has no eligible backup for '+(tag||'any'));
          return {tag,count};
        });
      }
    }
    report.ruleCoverage.push({...coverage,include:r.include,exclude:r.exclude,level:r.level});
  }
  for(const [i,c] of cases.entries()) {
    const b=s.locations[c.bed];
    check(Object.hasOwn(s.locations,c.bed),'cases['+i+'] unknown bed "'+c.bed+'"');
    const p=Intake.save(s,{name:'Test '+i,sex:c.sex,rank:c.class,hazards:c.codes.map(code=>codeMap.get(code))});
    const result=D.checks(s,p,b,{});
    const actual=result.blocks.length?'block':result.warnings.length?'warning':'pass';
    const reasons=actual==='block'?result.blocks:actual==='warning'?result.warnings:result.reasons;
    check(actual===c.expect&&(!c.reason||reasons.some(r=>r.includes(c.reason))),
      'cases['+i+'] '+c.bed+' expected '+c.expect+(c.reason?' with "'+c.reason+'"':'')+
      ', got '+actual+' ('+reasons.join(' | ')+')');
    report.cases.push({index:i,...c,actual,reasons});
  }
  return report;
}

try {
  const mode=process.argv[2];
  let result;
  if(mode==='inventory') result=inventory(Sample.inventory(D.sourceKey));
  else if(mode==='beds') {
    const s=Sample.inventory(D.sourceKey);
    Sample.applyPolicy(s);
    result=bedReport(s,input.policy);
  } else result=verify(input);
  process.stdout.write(JSON.stringify(result));
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
}
