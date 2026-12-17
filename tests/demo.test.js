const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../prototype/demo.js');

function replay(s, steps) {
  const occ = {...s.occupancy};
  for (const move of steps) {
    const { id, from, to } = move;
    assert.equal(D.current(occ, id), from);
    assert.equal(occ[to], undefined);
    const cell = s.locations[to];
    const request = s.stage.find(x => x.id === id);
    if (request?.site!==D.anySite) assert.equal(cell.site, request?.site ?? s.locations[from].site);
    assert.deepEqual(D.checks(s, s.ids[id], cell, occ).blocks, []);
    if (move.linked) assert.ok(steps.some(x => x.id === move.neededBy && x.to === from));
    if (from) delete occ[from];
    occ[to] = id;
  }
  for (const { id } of s.stage) assert.ok(steps.some(x => x.id === id));
  return occ;
}

test('a vacancy is created before use, and an alternate changes the rejected move', () => {
  const s = D.create();
  const before = {...s.occupancy};
  const {steps} = D.propose(s);
  assert.equal(steps.length, 3);
  const final = replay(s, steps);
  assert.equal(final['W/1/ELM/04/001'], s.examples[0]);
  assert.equal(final['W/1/ELM/06/001'], undefined);
  const next = D.propose(s,[steps[0].id + '/' + steps[0].to]);
  replay(s, next.steps);
  assert.notEqual(next.steps[0].to, steps[0].to);
  assert.deepEqual(s.occupancy,before);
});

test('a second dependency is allowed when the first occupant also needs a tagged cell', () => {
  const s = D.create();
  const tier = D.features[1];
  s.ids[s.occupancy['W/1/ELM/04/001']].hazards.push('tier');
  s.tags.get(s.locations['W/1/ELM/04/001'].title) .set(tier,['04','08']);
  for(const [name,tags] of s.tags) if(name!==s.locations['W/1/ELM/04/001'].title) tags.delete(tier);
  const {steps} = D.propose(s);
  assert.equal(steps.filter(x=>x.linked).length,2);
  replay(s,steps);
});

test('coverage follows exact titles and includes the two endpoints only within the range', () => {
  const s = D.create();
  for (const key of ['W/3/ROSE','S/2/PINE']) {
    for (let i=1; i<=16; i++) {
      const c = s.locations[key+'/'+D.pad(i)+'/B'];
      assert.equal(D.has(s, c, D.features[1]), i >= 10 && i <= 16);
      assert.equal(D.has(s, {...c,title:c.title+' '}, D.features[1]), false);
    }
  }
});

test('an exception never cancels a different block', () => {
  const s = D.create();
  const worker = s.examples[2];
  s.stage.push({id:worker, site:0});
  const {steps} = D.propose(s);
  replay(s,steps);
  assert.equal(steps.find(x=>x.id===worker).warnings.length,1);
  s.rules.push({who:'worker',tag:'Absent tag',effect:'Block'});
  assert.equal(D.propose(s).issues[0].name, 'Jamie Park');
});

test('a person without any matching cell blocks the full batch', () => {
  const s = D.create();
  s.stage.push({id:s.examples[4],site:0});
  const response = D.propose(s);
  assert.equal(response.steps, undefined);
  assert.equal(response.issues[0].name, 'Micah Hill');
  assert.match(response.issues[0].details, /Wheelchair accessible/);
});

test('a limited search is clearly labeled', () => {
  const s = D.create();
  const response = D.propose(s,[s.examples[0]+'/W/1/ELM/04/001']);
  assert.equal(response.issues[0].name, 'Search incomplete');
});

test('a tag exception wins over an included tag and leaves unrelated blocks active', () => {
  const s=D.create(), r={kind:'tag',who:'lower',tag:'Lower bunk',effect:'Block',
    include:['General population','Worker housing'],exclude:['Ad-sep']};
  const c=s.locations['W/1/ELM/12/001'], p=s.ids[s.examples[0]];
  s.rules.push(r);
  assert.deepEqual(p.hazards,['access','lower']);
  assert.equal(D.checks(s,p,c,{}).blocks.length,2);
  s.tags.get(c.title).set('Ad-sep',['12']);
  assert.equal(D.inScope(s,c,r),false);
  assert.equal(D.inScope(s,s.locations['W/1/ELM/10/001'],r),true);
  assert.equal(D.inScope(s,s.locations['R/A/HUT/1/01'],r),true);
  assert.equal(D.inScope(s,s.locations['H/2/WEST/01/B'],r),false);
  assert.deepEqual(D.checks(s,p,c,{}).blocks,['Missing “Wheelchair accessible” tag']);
});

test('the preferred group takes the last space and only then can a backup be proposed', () => {
  const s=D.create(), [first,second]=s.examples.slice(5);
  D.reservations(s).find(r=>r.who==='a').backups=['Group B'];
  s.stage=[{id:first,site:1}];
  let plan=D.propose(s);
  assert.equal(plan.steps[0].to,'H/2/EAST/01/B');
  assert.equal(plan.steps[0].warnings.length,0);
  s.stage.push({id:second,site:1});
  plan=D.propose(s);
  replay(s,plan.steps);
  assert.deepEqual(plan.steps.map(x=>x.backup),[false,true]);
  assert.match(plan.steps[1].warnings[0],/Group A with Group B/);
  const other=D.propose(s,[second+'/H/2/WEST/01/B']);
  assert.equal(other.steps[1].to,'H/2/WEST/03/B');
  assert.ok(other.steps[1].backup);
  s.locations['H/2/WEST/01/B'].closed=true;
  s.locations['H/2/WEST/03/B'].closed=true;
  assert.equal(D.propose(s).steps,undefined);
});

test('a backup cannot bypass a rule or be forced by skipping a preferred space', () => {
  const s=D.create(), id=s.examples[5], rule=D.reservations(s).find(r=>r.who==='a');
  rule.backups=['Group B'];
  s.stage=[{id,site:1}];
  const alternate=D.propose(s,[id+'/H/2/EAST/01/B']).steps;
  assert.equal(alternate.some(x=>x.backup),false);
  assert.notEqual(replay(s,alternate)['H/2/EAST/01/B'],id);
  s.locations['H/2/EAST/01/B'].closed=true;
  assert.equal(D.propose(s).steps[0].backup,true);
  rule.exclude=['Group B'];
  assert.equal(D.propose(s).steps,undefined);
});

test('cell-only restrictions work in both directions, and a module restriction covers the next room', () => {
  const s=D.create(), id=s.examples[7], p=s.ids[id], other=s.ids[s.occupancy['W/1/ASH/01/B']];
  D.enemyRule(s).level='cell';
  s.stage=[{id,site:0}];
  const c=s.locations['W/1/ASH/01/T'];
  assert.ok(D.checks(s,p,c,s.occupancy).blocks.includes('Same-cell restriction'));
  assert.ok(D.checks(s,other,c,{'W/1/ASH/01/B':id}).blocks.includes('Same-cell restriction'));
  assert.equal(D.propose(s).steps[0].to,'W/1/ASH/02/T');
  D.enemyRule(s).level='module';
  assert.ok(D.checks(s,p,s.locations['W/1/ASH/02/T'],s.occupancy).blocks.includes('Separation in this module'));
});

test('the demo compares one recorded sex tag to the module category and flags missing information', () => {
  const s=D.create(), id=s.examples[7], p=s.ids[id];
  s.stage=[{id,site:4}];
  assert.ok(s.people.every(x=>!Object.hasOwn(x,'area')));
  assert.equal(D.personTags(p).filter(x=>x.key==='sex').length,1);
  assert.ok(!D.personTags(p).some(x=>x.key==='area'));
  const wrong=s.locations['W/1/ELM/07/001'];
  assert.ok(D.checks(s,p,wrong,s.occupancy).blocks.includes('Different housing designation'));
  const previous=D.propose(s);
  assert.equal(s.locations[previous.steps[0].to].area,'women');
  p.profile.race='Other';
  assert.deepEqual(D.propose(s),previous);
  for(const value of ['Not recorded','',null,undefined]) {
    p.profile.sex=value;
    assert.match(D.propose(s).issues[0].details,/confirm recorded sex/i);
    assert.ok(!D.replay(s,previous.steps).ok);
  }
});
test('physical cells own distinct beds and tags can be specific to a bed', () => {
  const s=D.create(), c=s.cells.find(c=>c.room==='W/1/ASH/01');
  const [a,b]=c.beds;
  assert.equal(c.beds.length,2);
  assert.notEqual(a.id,b.id);
  assert.equal(a.room,b.room);
  assert.equal(D.has(s,b,'Lower level'),true);
  assert.equal(D.has(s,a,'Upper bunk'),false);
  assert.equal(D.has(s,b,'Upper bunk'),true);
  assert.equal(s.occupancy[b.id],undefined);
  assert.ok(s.occupancy[a.id]);
  assert.equal(D.has(s,s.locations['W/3/ROSE/01/B'],'Lower level'),false);
  assert.equal(s.beds.length,Object.keys(s.locations).length);
});

test('the comparison covers every person and location tag and recalls dependencies', () => {
  const s=D.create(), before={...s.occupancy};
  for (const skip of [[],[s.occupancy['W/1/ELM/04/001']+'/W/1/ELM/07/001']]) {
    const {steps}=D.propose(s,skip), proof=D.explain(s,steps,1);
    assert.equal(proof.occupied,undefined);
    assert.equal(proof.prior,0);
    assert.deepEqual(proof.pairs.map(x=>x.person),['class','sex','access','lower']);
    assert.deepEqual(proof.remainingPeople.map(t=>t.key),['race']);
    assert.equal(proof.pairs.find(x=>x.person==='sex').location,'area');
    assert.ok(proof.location.some(x=>x.key==='area'&&x.label==='Men’s housing'));
    assert.equal(proof.location.find(t=>t.key==='Lower level').source,'Floor 1');
    for(const tag of proof.location) assert.ok(proof.pairs.some(x=>x.location===tag.key)||proof.remainingLocation.includes(tag));
    assert.ok(proof.remainingLocation.some(t=>t.source==='Bed 001'));
    assert.deepEqual(s.occupancy,before);
  }
});

test('enemy records are separate from tags and use the location after earlier moves', () => {
  const s=D.create(), id=s.examples[1], other=s.ids[id].separate[0];
  const steps=[{id:other,from:'W/1/ELM/05/001',to:'S/2/PINE/10/B'},{id,from:'W/1/ELM/06/001',to:'W/3/ROSE/11/B'}];
  const proof=D.explain(s,steps,1);
  assert.equal(proof.separations.length,1);
  const entry=proof.separations[0];
  assert.equal(entry.name,'Leon Lane');
  assert.equal(entry.reason,'Different module');
  assert.equal(entry.place.id,'S/2/PINE/10/B');
  assert.equal(entry.conflict,false);
  assert.ok(!proof.people.some(t=>t.key===other));
  assert.ok(D.explain(s,steps,0).separations[0].inbound);
  assert.equal(s.occupancy['W/1/ELM/05/001'],other);
});

test('an exclusion, a warning and ordinary matches have distinct explanations', () => {
  const s=D.create(), id=s.examples[1], b=s.locations['W/3/ROSE/11/B'];
  s.rules.push({kind:'tag',who:'medical',tag:'Lower level',effect:'Warning'});
  const steps=[{from:'W/1/ELM/06/001',id,to:b.id}];
  const status=()=>D.explain(s,steps,0).pairs.find(x=>x.person==='medical').status;
  assert.equal(status(),'warn');
  s.rules[0].exclude=['General population'];
  assert.equal(status(),'except');
  s.rules[0].exclude=[];
  s.rules[0].tag='Tier jumper safe';
  assert.equal(status(),'match');
});
test('the K/S tag cannot stand in for a named list, including a missing list', () => {
  const s=D.create();
  const [arrival,change]=s.examples;
  const proof=D.explain(s,D.propose(s).steps,2);
  assert.equal(proof.ks,true);
  assert.equal(proof.separations[0].name,'Leon Lane');
  assert.equal(D.enemyListStatus(s,s.ids[change]),'');
  s.ids[change].listLoaded=false;
  assert.match(D.propose(s).issues[0].details,/K\/S/);
  s.stage=[{id:s.examples[8],site:0}];
  assert.match(D.propose(s).issues[0].details,/K\/S/);
  s.ids[arrival].hazards.push('K/S');
  assert.ok(D.enemyListStatus(s,s.ids[arrival]));
});

test('source identities include facility and post, keeping leading zeros and bed suffixes', () => {
  const row={FAC:'01',POST:'TOP',WARD:'LOFT',CELL:'01',BED:'01B'};
  assert.equal(D.sourceKey(row),JSON.stringify(['01','TOP','LOFT','01','01B']));
  for(const field of Object.keys(row)) assert.notEqual(D.sourceKey(row),D.sourceKey({...row,[field]:'1'}));
  assert.equal(D.sourceKey(row,4), D.sourceKey({...row,BED:'01T'},4));
  assert.equal(D.sourceKey({...row,WARD:''}),null);
  const s=D.create();
  assert.equal(new Set(s.beds.map(b=>b.bedKey)).size,s.beds.length);
  assert.equal(D.postLabel('TOP'),'Post TOP');
});

test('the dorm has multiple beds per cell, unverified labels and an independent capacity limit', () => {
  const s=D.create(), dorm=s.modules.find(m=>m.uid==='H/1/BAY');
  const beds=s.beds.filter(b=>b.moduleKey===dorm.key);
  assert.equal(beds.length,90);
  assert.equal(new Set(beds.map(b=>b.cellKey)).size,3);
  const count=D.moduleCount(s,beds[0],s.occupancy);
  const example=s.ids[s.occupancy[beds[0].id]];
  // This test isolates dorm capacity. The new identity has no K/S source record.
  const candidate={...example,id:'fictional-arrival',hazards:example.hazards.filter(key=>key!=='K/S'),separate:[]};
  const target=beds.find(b=>!s.occupancy[b.id]&&!b.unverified);
  assert.equal(D.checks(s,candidate,target,s.occupancy).blocks.length,0);
  assert.ok(D.checks(s,candidate,beds.find(b=>b.unverified),s.occupancy).blocks.includes('Bed status unverified'));
  dorm.limit=count;
  assert.ok(D.checks(s,candidate,target,s.occupancy).blocks.includes('Module at capacity'));
  dorm.limit=null;
  assert.ok(D.checks(s,candidate,target,s.occupancy).blocks.includes('Module capacity unknown'));
});

test('locked destinations survive comparison and the change list is person-based', () => {
  const s=D.create(), original=D.propose(s).steps;
  const [evan,jordan,rowan]=original;
  const fixed={[rowan.id]:rowan.to}, skipped=[evan.id+'/'+evan.to];
  const alternative=D.propose(s,skipped,fixed).steps;
  assert.ok(D.replay(s,alternative,{fixed,skipped}).ok);
  assert.equal(alternative[2].to,rowan.to);
  assert.deepEqual(D.differences(original,alternative).filter(x=>x.changed).map(x=>x.id),[evan.id]);
  assert.ok(D.differences(original,[rowan,jordan]).find(x=>x.id===evan.id&&x.changed&&!x.after));
  assert.equal(D.replay(s,original,{skipped}).ok,false);
  assert.equal(D.replay(s,original,{fixed:{[rowan.id]:jordan.to}}).ok,false);
  assert.equal(D.propose(s,[rowan.id+'/'+rowan.to],fixed).steps,undefined);
});

test('a deferred occupant cannot be used as a linked move', () => {
  const s=D.create(), plan=D.propose(s).steps;
  s.deferred=[{id:plan[0].id,site:0}];
  assert.equal(D.replay(s,plan).ok,false);
  assert.match(D.propose(s).issues[0].details,/set aside/);
  s.deferred=[];
  assert.ok(D.replay(s,plan).ok);
});

test('approval rejects changed chains, warnings, restrictions and incomplete coverage without writing', () => {
  const s=D.create(), before={...s.occupancy}, steps=D.propose(s).steps;
  const [a,b,c]=steps;
  for (const invalid of [[],[b,a,c],[a,b],[a,b,c,c],[{...a,from:c.from},b,c],
    [{...a,neededBy:c.id},b,c],[a,b,{...c,warnings:['changed']}],[a,b,{...c,to:a.to}]]) {
    assert.equal(D.replay(s,invalid).ok,false);
  }
  assert.deepEqual(D.replay(s,steps).occupancy,replay(s,steps));
  s.locations[c.to].closed=true;
  assert.equal(D.replay(s,steps).ok,false);
  assert.deepEqual(s.occupancy,before);
});

const Review=require('../prototype/review');
test('one symmetric separation affects two people until the move is completed',()=>{
  const s=D.create(), baseline=Review.scan(s);
  const groups=Review.grouped(baseline);
  assert.equal(baseline.size,2);
  assert.equal(groups.length,1);
  assert.equal(groups[0].members.length,2);
  const after=D.replay(s,D.propose(s).steps).occupancy;
  const result=Review.scan({...s,occupancy:after});
  assert.equal(result.size,0);
  assert.deepEqual(Review.impact(baseline,result),{added:[],changed:[],cleared:[...baseline.values()]});
  assert.deepEqual(Review.scan(s),baseline);
});

test('current housing preview separates new, changed and cleared concerns',()=>{
  const s=D.create(), baseline=Review.scan(s);
  const warning={kind:'tag',who:'access',tag:'Trial tag',effect:'Warning'};
  const trial=Review.scan({...s,rules:[warning]});
  const diff=Review.impact(baseline,trial);
  assert.ok(diff.added.length);
  assert.ok(diff.added.every(x=>x.warnings.length===1&&!x.blocks.length));
  const stronger=Review.scan({...s,rules:[{...warning,effect:'Block'}]});
  assert.equal(Review.impact(trial,stronger).changed.length,diff.added.length);
  const tags=new Map(s.tags);
  tags.set(D.sharedTitle,new Map(tags.get(D.sharedTitle)));
  tags.get(D.sharedTitle).delete('Tier jumper safe');
  const affected=Review.impact(baseline,Review.scan({...s,tags})).added;
  assert.ok(affected.length);
  assert.ok(affected.every(x=>x.bed.title===D.sharedTitle && s.ids[x.id].hazards.includes('tier')));
  assert.deepEqual(Review.scan(s),baseline);
});

test('manual selection can request a vacancy chain but cannot override a restriction',()=>{
  const s=D.create(), [jordan,rowan]=s.stage, code='W/1/ELM/04/001';
  const occupied=D.inspect(s,jordan,s.locations[code]);
  assert.equal(occupied.canTry,true);
  assert.ok(occupied.check.blocks.some(x=>x.startsWith('Occupied by ')));
  const fixed={[jordan.id]:code,[rowan.id]:'W/2/OAK/02/B'};
  const plan=D.propose(s,[],fixed);
  assert.ok(D.replay(s,plan.steps,{fixed}).ok);
  for(const [id,bed] of Object.entries(fixed)) assert.ok(plan.steps.some(x=>x.id===id&&x.to===bed));
  const wrong='W/1/ELM/07/001';
  assert.equal(D.inspect(s,jordan,s.locations[wrong]).canTry,false);
  assert.equal(D.propose(s,[],{[jordan.id]:wrong}).steps,undefined);
  for(const invalid of [{oops:wrong},{[jordan.id]:wrong,[rowan.id]:wrong},{[jordan.id]:'none'}]) {
    assert.equal(D.replay(s,plan.steps,{fixed:invalid}).ok,false);
    assert.equal(D.propose(s,[],invalid).steps,undefined);
  }
  s.deferred=[{id:occupied.occupied,site:0}];
  assert.equal(D.inspect(s,jordan,s.locations[code]).canTry,false);
});

test('a shared restriction is checked from each occupied bed when only one has an exception',()=>{
  const s=D.create(), rowan=s.ids[s.examples[1]], leon=s.ids[rowan.separate[0]];
  const a=s.locations[D.current(s.occupancy,rowan.id)], b=s.locations[D.current(s.occupancy,leon.id)];
  assert.equal(a.title,b.title);
  s.tags.get(a.title).set('Ad-sep',[a.label]);
  assert.equal(D.inScope(s,a,s.policies[0]),false);
  const r=D.separationReview(s,rowan,a,s.occupancy).find(x=>x.id===leon.id);
  assert.ok(r.atOther&&r.applies);
  assert.ok(D.checks(s,rowan,a,s.occupancy).blocks.includes('Separation in this module'));
  assert.equal(Review.grouped(Review.scan(s))[0].members.length,2);
  s.tags.get(a.title).set('Ad-sep',[a.label,b.label]);
  assert.equal(D.checks(s,rowan,a,s.occupancy).blocks.length,0);
  assert.equal(Review.scan(s).size,0);
});

test('a bed preview counts each bed once and shows the vacancy between linked moves',()=>{
  const s=D.create(), original={...s.occupancy},steps=D.propose(s).steps;
  const code=steps[1].to;
  const full=D.bedChanges(s.occupancy,steps), final=D.replay(s,steps).occupancy;
  assert.equal(full.length,4);
  for(const row of full) {
    assert.equal(original[row.code],row.before);
    assert.equal(final[row.code],row.after);
  }
  assert.deepEqual(D.bedChanges(s.occupancy,steps,1)[0],{code,before:steps[0].id,after:undefined});
  assert.deepEqual(D.bedChanges(s.occupancy,steps,2),[{code,before:undefined,after:steps[1].id}]);
  assert.deepEqual(s.occupancy,original);
});

test('a staged person who frees a bed stays in the original batch',()=>{
  const s=D.create(), code='W/1/ELM/04/001', evan=s.occupancy[code];
  const without=D.propose(s).steps;
  assert.equal(without.find(x=>x.id===evan).linked,true);
  s.stage.push({id:evan,site:0});
  const withEvan=D.propose(s).steps;
  assert.equal(withEvan.length,s.stage.length);
  assert.ok(withEvan.every(x=>!x.linked));
  assert.ok(withEvan.findIndex(x=>x.id===evan)<withEvan.findIndex(x=>x.to===code));
  assert.equal(D.replay(s,without).ok,false);
  assert.equal(D.replay(s,withEvan).ok,true);
});

const Intake=require('../prototype/intake.js');
const Records=require('../prototype/records.js');

test('explain the need for a linked move with openings at that step and hard requirements only',()=>{
  const s=D.create(), original={...s.occupancy};
  s.stage[0].site=0;
  const steps=D.propose(s).steps;
  const info=D.spaceReason(s,steps,0);
  assert.equal(info.person,s.examples[0]);
  assert.equal(info.bed,steps[0].from);
  assert.equal(info.reason,'no-match');
  assert.deepEqual([info.open,info.withinRange,info.matches],[32,24,0]);
  assert.deepEqual(info.path,[{tag:'Lower level',count:2},{tag:'Wheelchair accessible',count:0}]);
  assert.equal(D.spaceReason(s,steps,1),null);
  // An earlier arrival consumed one of the two ordinary lower-level vacancies.
  const prefix={id:s.examples[2],to:'W/1/ELM/15/001'};
  const later=D.spaceReason(s,[prefix,...steps],1);
  assert.deepEqual([later.open,later.withinRange,later.path[0].count],[31,23,1]);
  s.rules.push({kind:'tag',who:'all',tag:'Upper bunk',effect:'Warning'},
    {kind:'tag',who:'access',tag:'Middle bunk',effect:'Block',exclude:['Lower level']});
  assert.deepEqual(D.spaceReason(s,steps,0).features,['Wheelchair accessible','Lower level']);
  assert.deepEqual(s.occupancy,original);
});

test('a locked occupied bed does not imply that no other bed fits',()=>{
  const s=D.create(), rowan=s.stage[1];
  s.stage=[rowan];
  const fixed={[rowan.id]:'W/2/OAK/01/B'}, {steps}=D.propose(s,[],fixed);
  const info=D.spaceReason(s,steps,0,{fixed});
  assert.equal(info.reason,'fixed');
  assert.ok(info.matches>0&&info.matches<=info.withinRange);
  assert.equal(D.spaceReason(s,steps,0).reason,'batch');
  assert.equal(D.spaceReason(s,steps,0,{skipped:s.beds.map(b=>rowan.id+'/'+b.id)}).reason,'skipped');
});

const newArrival={name:'  Lane   Green ',sex:'Male',rank:2,site:0,hazards:['access','lower','access']};

test('any facility works for new arrivals, a mixed batch, locks and manual bed checks',()=>{
  const s=D.create();
  assert.ok(s.stage.every(x=>x.site===D.anySite));
  // A separation rules out the lower-level openings in the first facility.
  const arrival=Intake.save(s,{name:'Casey Green',sex:'Female',rank:1,hazards:['lower'],separate:[s.dana]});
  assert.equal(arrival.site,D.anySite);
  const request={id:arrival.id,site:arrival.site};
  s.stage=[request,{id:s.examples[3],site:3}];
  const {steps}=D.propose(s);
  replay(s,steps);
  assert.equal(steps.length,2);
  const bed=s.locations[steps.find(x=>x.id===arrival.id).to];
  assert.equal(bed.site,4);
  assert.equal(D.inspect(s,request,bed).canTry,true);
  const fixed={[arrival.id]:bed.id};
  assert.ok(D.replay(s,D.propose(s,[],fixed).steps,{fixed}).ok);
  request.site=0;
  assert.equal(D.inspect(s,request,bed).canTry,false);
  assert.equal(D.propose(s,[],fixed).steps,undefined);
  assert.equal(D.replay(s,steps).ok,false);
  request.site=-2;
  assert.equal(D.propose(s).steps,undefined);
  assert.equal(D.replay(s,steps).ok,false);
});

test('a preferred vacancy anywhere prevents a backup unless a specific facility was requested',()=>{
  const s=D.create(),id=s.examples[2];
  s.stage=[{id,site:0}];
  const local=D.propose(s).steps;
  assert.equal(local[0].backup,true);
  const bed=s.locations[local[0].to];
  assert.equal(D.inspect(s,s.stage[0],bed).canTry,true);
  assert.equal(D.replay(s,local).ok,true);
  s.stage[0].site=D.anySite;
  assert.equal(D.inspect(s,s.stage[0],bed).canTry,false);
  assert.match(D.replay(s,local).reason,/preferred housing/);
  const flexible=D.propose(s).steps;
  assert.equal(flexible.length,1);
  assert.notEqual(s.locations[flexible[0].to].site,0);
  assert.equal(flexible[0].backup,false);
  assert.deepEqual(flexible[0].warnings,[]);
});

test('open requests count all facilities without broadening an extra move',()=>{
  const s=D.create(),{steps}=D.propose(s);
  const info=D.spaceReason(s,steps,0);
  assert.equal(info.site,D.anySite);
  assert.deepEqual([info.open,info.withinRange,info.matches],[118,85,0]);
  const helper=steps[0],from=s.locations[helper.from];
  assert.ok(helper.linked);
  assert.equal(s.locations[helper.to].site,from.site);
  const elsewhere=s.beds.find(b=>b.site!==from.site&&!s.occupancy[b.id]&&
    !D.checks(s,s.ids[helper.id],b,s.occupancy).blocks.length);
  assert.match(D.replay(s,[{...helper,to:elsewhere.id},...steps.slice(1)]).reason,/facility/);
});

test('intake allocates distinct IDs, class and hazard snapshots without assigning a bed',()=>{
  const s=D.create(), size=s.people.length, before=s.records.stays.length;
  const p=Intake.save(s,newArrival),other=Intake.save(s,{...newArrival,hazards:[]});
  assert.equal(p.name,'Lane Green');
  assert.equal(s.people.length,size+2);
  assert.notEqual(p.id,other.id);
  assert.equal(s.ids[p.id],p);
  assert.equal(s.records.stays.length,before);
  assert.equal(s.stage.length,2);
  assert.equal(D.current(s.occupancy,p.id),undefined);
  const snapshot=Records.profileAt(s.records,s.records.reference);
  assert.equal(snapshot.classes.get(p.id),2);
  assert.deepEqual(snapshot.hazards.get(p.id).map(row=>row.HAZARD_TYPE),['WCH','lower']);
  assert.equal(Records.profileAt(s.records,Records.calendar.at(-2)).classes.has(p.id),false);
  s.stage=[{id:p.id,site:0}];
  const {steps}=D.propose(s);
  assert.equal(steps[0].neededBy,p.id);
  assert.equal(D.spaceReason(s,steps,0).matches,0);
  assert.equal(steps[1].id,p.id);
  s.occupancy=replay(s,steps);
  Records.recordMoves(s,steps);
  assert.equal(s.records.stays.filter(r=>r.CIN===p.id).length,1);
  assert.throws(()=>Intake.save(s,{...newArrival,id:p.id}),/still in intake/);
});

test('pending K/S needs names and corrections replace intake snapshots without duplicating people',()=>{
  const s=D.create(), p=Intake.save(s,{...newArrival,hazards:['K/S','tier']});
  s.stage=[{id:p.id,site:0}];
  assert.match(D.propose(s).issues[0].details,/Verify the named enemy list/);
  const enemy=s.occupancy['W/1/ELM/04/001'];
  const fixed=Intake.save(s,{...newArrival,id:p.id,hazards:['gen'],separate:[enemy,enemy]});
  assert.deepEqual(fixed.separate,[enemy]);
  assert.deepEqual(fixed.hazards,['gen','K/S']);
  assert.equal(D.enemyListStatus(s,fixed),'');
  assert.equal(s.people.filter(o=>o.id===p.id).length,1);
  assert.equal(s.records.classes.filter(r=>r.CIN===p.id).length,1);
  assert.deepEqual(s.records.hazards.filter(r=>r.CIN===p.id),fixed.hazardRows);
  const {steps}=D.propose(s);
  assert.ok(steps&&s.locations[steps[0].to].unit!=='W/1/ELM');
  const unknown=Intake.save(s,{...newArrival,id:p.id,sex:'Unconfirmed',site:1,hazards:[]});
  assert.equal(s.stage[0].site,1);
  assert.equal(unknown.hazardRows.length,0);
  assert.match(D.propose(s).issues[0].details,/confirm recorded sex/);
});

test('custom intake tags are session-wide, searchable labels and can trigger a feature rule',()=>{
  const s=D.create(), data={...newArrival,hazards:['custom1'],custom:{custom1:'Sample hazard'}};
  const p=Intake.save(s,data);
  assert.equal(D.personTags(p,s).find(t=>t.key==='custom1').label,'Sample hazard');
  const b=s.locations['W/1/ELM/07/001'];
  assert.deepEqual(D.checks(s,p,b,s.occupancy).blocks,[]);
  s.rules.push({kind:'tag',who:'custom1',tag:'Wheelchair accessible',effect:'Block'});
  assert.ok(D.checks(s,p,b,s.occupancy).blocks.some(t=>t.includes('Wheelchair accessible')));
  assert.deepEqual(D.create().extraHazards,{});
});

test('invalid intake does not change the roster, request or hazards',()=>{
  const s=D.create(), size=s.people.length, requests=structuredClone(s.stage);
  for(const patch of [{name:' '},{rank:7},{site:-2},{site:null},{site:'-1'},{site:D.facilities.length},
    {sex:''},{hazards:['a','b']},{hazards:['unsupported']},
    {id:s.stage[0].id},{separate:['missing']},{hazards:['custom1'],custom:{custom1:'Tier jumper'}}]) {
    assert.throws(()=>Intake.save(s,{...newArrival,...patch}));
  }
  assert.equal(s.people.length,size);
  assert.deepEqual(s.stage,requests);
  assert.deepEqual(s.extraHazards,{});
});

test('thousands of directed K/S references use one shared rule in both directions',()=>{
  const s=D.create(), policies=D.rulesFor(s).filter(r=>r.kind==='apart');
  assert.equal(s.separationRecords.length,1202);
  assert.equal(policies.length,1);
  assert.equal(policies[0].level,'module');
  assert.ok(D.checks(s,s.ids[s.examples[7]],s.locations['W/1/ASH/02/T'],s.occupancy).blocks.includes('Separation in this module'));
  assert.ok(policies.every(r=>!r.pair&&!JSON.stringify(r).includes('D21')));
  const input=s.separationRecords.slice();
  for(const {id,other} of input) {
    assert.ok(s.links.get(id).has(other));
    assert.ok(s.links.get(other).has(id));
    for(const key of [id,other]) assert.ok(s.ids[key].hazards.includes('K/S'));
    s.ids[other].separate.push(id);
  }
  D.indexSeparations(s);
  assert.equal(s.separationRecords.length,input.length);
  assert.equal(Review.scan(s).size,2);
  policies[0].level='cell';
  assert.equal(Review.scan(s).size,0);
  assert.ok(D.checks(s,s.ids[s.examples[7]],s.locations['W/1/ASH/01/T'],s.occupancy).blocks.includes('Same-cell restriction'));
});

test('adding a keep-separate record flags both occupants without creating a rule or moving anyone',()=>{
  const s=D.create(), before=structuredClone(D.rulesFor(s)), occ={...s.occupancy};
  const evan=s.occupancy['W/1/ELM/04/001'],rowan=s.examples[1];
  D.addSeparation(s,evan,rowan);
  assert.deepEqual(D.rulesFor(s),before);
  assert.deepEqual(s.occupancy,occ);
  assert.equal(D.relatedPeople(s,s.ids[rowan]).length,2);
  for(const id of [evan,rowan]) {
    assert.ok(Review.scan(s).get(id).peers.includes(id===evan?rowan:evan));
    assert.ok(Records.profileAt(s.records,s.records.reference).hazards.get(id).some(row=>row.HAZARD_TYPE==='K/S'));
  }
  assert.throws(()=>D.addSeparation(s,rowan,evan),/already/);
  assert.throws(()=>D.addSeparation(s,evan,evan),/different/);
  assert.throws(()=>D.addSeparation(s,evan,'missing'),/different/);
  assert.equal(s.separationRecords.length,1203);
});

test('a shared enemy record survives an intake edit and still blocks the same module',()=>{
  const s=D.create(), p=Intake.save(s,{...newArrival,hazards:[],sex:'Female'});
  const other=s.occupancy['W/1/ASH/01/B'];
  D.addSeparation(s,p.id,other);
  const edited=Intake.save(s,{...newArrival,id:p.id,hazards:['lower'],sex:'Female'});
  assert.deepEqual(D.relatedPeople(s,edited),[other]);
  assert.equal(D.enemyListStatus(s,edited),'');
  for(const bed of ['W/1/ASH/01/T','W/1/ASH/02/T'])
    assert.ok(D.checks(s,edited,s.locations[bed],s.occupancy).blocks.includes('Separation in this module'));
});

const BedTags=require('../prototype/bed-tags.js');
const Trends=require('../prototype/trends.js');
test('one physical bed can add and suppress tags without changing shared defaults or other beds',()=>{
  const base=D.create(),b=base.locations['W/3/ROSE/12/T'],tier='Tier jumper safe',access='Wheelchair accessible';
  const twin=base.locations['S/2/PINE/12/T'],below=base.locations['W/3/ROSE/12/B'];
  const choices=new Map();
  BedTags.setChoice(base,b,choices,tier,false);
  BedTags.setChoice(base,b,choices,access,true);
  const next=BedTags.withOverrides(base,b,choices);
  choices.clear();
  assert.equal(next.bedOverrides.size,1);
  assert.equal(base.bedOverrides.size,0);
  assert.equal(BedTags.inherited(next,b,tier),true);
  assert.equal(D.has(next,b,tier),false);
  assert.equal(D.has(next,b,access),true);
  assert.equal(D.locationTags(next,b).find(t=>t.key===access).source,'This bed only');
  assert.ok(!D.locationTags(next,b).some(t=>t.key===tier));
  for(const other of [twin,below]) {
    assert.equal(D.has(next,other,tier),true);
    assert.equal(D.has(next,other,access),false);
  }
  const req=base.ids[base.examples[3]],resident=base.occupancy[b.id];
  assert.ok(D.checks(next,req,b,{}).blocks.includes('Missing “Tier jumper safe” tag'));
  assert.ok(!Review.scan(base).has(resident)&&Review.scan(next).has(resident));
  assert.equal(D.inScope(next,b,{exclude:[access]}),false);
  assert.equal(Trends.report(next,'tier').now.used,Trends.report(base,'tier').now.used-1);
  assert.equal(Trends.report(next,'access').now.used,Trends.report(base,'access').now.used+1);
  assert.deepEqual(base.occupancy,next.occupancy);
  // Later title changes leave specific settings intact. Reset follows current defaults.
  next.tags.get(b.title).set(tier,null);
  next.tags.get(b.title).set('New default',null);
  assert.equal(D.has(next,b,tier),false);
  assert.equal(D.has(next,b,'New default'),true);
  const reset=BedTags.withOverrides(next,b,new Map());
  assert.equal(D.has(reset,b,tier),true);
  assert.equal(D.has(reset,b,access),false);
  assert.equal(reset.bedOverrides.size,0);
});

test('suppressing a tag hides all sources on the chosen bed, including floor and bunk defaults',()=>{
  const s=D.create(),b=s.locations['W/1/ASH/01/B'],choices=new Map();
  for(const tag of ['Lower level','Lower bunk']) {
    s.tags.get(b.title).set(tag,null);
    BedTags.setChoice(s,b,choices,tag,false);
  }
  const next=BedTags.withOverrides(s,b,choices);
  for(const tag of ['Lower level','Lower bunk']) {
    assert.ok(!D.has(next,b,tag)&&!D.locationTags(next,b).some(t=>t.key===tag));
    assert.ok(D.has(next,s.locations['W/1/ASH/02/B'],tag));
    BedTags.setChoice(next,b,choices,tag,true);
  }
  assert.equal(choices.size,0);
  assert.ok(D.has(next,b,D.areas[b.area])&&D.has(next,b,'Class '+D.rankText(b)));
});

test('a single new accessible opening can eliminate an extra move',()=>{
  const s=D.create(),bed=s.locations['W/1/ELM/07/001'];
  const next=BedTags.withOverrides(s,bed,new Map([['Wheelchair accessible',true]]));
  const plan=D.propose(next);
  assert.equal(D.propose(s).steps.length,3);
  assert.equal(plan.steps.length,2);
  assert.ok(plan.steps.some(step=>step.id===s.examples[0]&&step.to===bed.id));
  assert.ok(D.replay(next,plan.steps).ok);
});

test('tag intersections and unions count each bed once under each weekly module limit',()=>{
  const s=D.create(), labels=['Lower bunk','Tier jumper safe'];
  const catalog=Trends.options(s,['New label']);
  assert.ok(catalog.includes('tag/New label')&&catalog.includes('tag/Lower bunk'));
  for(const mode of ['all','any']) {
    const key=Trends.selection([...labels,labels[0]].map(t=>'tag/'+t),mode);
    assert.equal(key.tags.length,2);
    const result=Trends.report(s,key);
    assert.equal(result.series.length,12);
    assert.equal(result.demandFor,null);
    const selected=b=>labels[mode==='all'?'every':'some'](t=>D.has(s,b,t));
    const beds=s.beds.filter(selected);
    assert.ok(beds.length>0);
    assert.equal(result.rows.flatMap(row=>row.beds).length,beds.length);
    for(const [i,occ] of [...s.history,s.occupancy].entries()) {
      const used=beds.filter(b=>occ[b.id]).length;
      let free=0;
      for(const m of s.modules) {
        const empty=m.beds.filter(b=>selected(b)&&!occ[b.id]&&!b.closed&&!b.unverified).length;
        const remaining=m.limit-m.beds.filter(b=>occ[b.id]).length;
        free+=Math.max(0,Math.min(empty,remaining));
      }
      const day=result.series[i];
      assert.deepEqual([day.used,day.free,day.usable],[used,free,used+free]);
    }
  }
  assert.deepEqual(Trends.report(s,Trends.selection([])).series,Trends.report(s,'all').series);
  const custom=Trends.selection(['tag/New label']);
  assert.equal(Trends.report(s,custom).rows.length,0);
  s.tags.get(D.sharedTitle).set('New label',['12']);
  assert.equal(Trends.report(s,custom).rows.length,2);
  assert.equal(Trends.report(s,custom,0).rows.length,1);
});

test('module types grant tags to beds, including reservations, without leaking into other types',()=>{
  const s=D.create();
  assert.ok(s.policies.every(r=>r.kind==='apart'||(r.kind==='tag'&&r.tag)));
  for(const b of s.units['H/2/EAST'].beds) {
    assert.ok(D.has(s,b,'Group A'));
    assert.match(D.locationTags(s,b).find(t=>t.label==='Group A').source,/Module type/);
    assert.ok(D.checks(s,s.ids[s.examples[1]],b,{}).blocks.some(msg=>msg.includes('reserved')));
  }
  const split=s.units['C/3/PEAR'].beds;
  assert.ok(split.some(b=>b.title==='Protective custody')&&split.some(b=>b.title!=='Protective custody'));
  for(const b of split) assert.equal(D.has(s,b,'Protective custody'),b.title==='Protective custody');
});

test('the same tier tag on selected beds drives eligibility, explanations, trends and review',()=>{
  const s=D.create(),tier='Tier jumper safe',sam=s.ids[s.examples[3]];
  const title=s.tags.get(D.sharedTitle), d=BedTags.draft(title.get(tier));
  const before=Review.scan(s);
  const tally=()=>Trends.report(s,'tier').rows.flatMap(r=>r.beds).length;
  const initial=tally();
  BedTags.toggleBed(d,'12','T',['B','M','T']);
  assert.equal(D.has(s,s.locations['W/3/ROSE/12/T'],tier),true);
  title.set(tier,BedTags.serialize(d));
  assert.equal(tally(),initial-2);
  for(const module of ['W/3/ROSE','S/2/PINE']) {
    for(const b of s.units[module].beds) {
      const grants=Number(b.label)>=10&&Number(b.label)<=16&&!(b.label==='12'&&b.bed==='T');
      assert.equal(D.has(s,b,tier),grants,b.id);
      assert.equal(D.locationTags(s,b).some(t=>t.key===tier),grants,b.id);
      assert.equal(Trends.includes(s,b,'tier'),grants,b.id);
      assert.equal(D.inScope(s,b,{include:[tier]}),grants,b.id);
      assert.equal(D.checks(s,sam,b,{}).blocks.includes('Missing “Tier jumper safe” tag'),!grants,b.id);
    }
  }
  const upper=s.occupancy['W/3/ROSE/12/T'];
  assert.ok(!before.has(upper)&&Review.scan(s).has(upper));
  assert.equal(D.locationTags(s,s.locations['W/3/ROSE/12/B']).find(t=>t.key===tier).source,'Cell 12 · Bed B');
  const next=BedTags.draft(title.get(tier));
  BedTags.toggleBed(next,'12','M',['B','M','T']);
  title.set(tier,BedTags.serialize(next));
  assert.equal(tally(),initial-3);
  BedTags.setCell(next,'12',true);
  title.set(tier,BedTags.serialize(next));
  assert.equal(tally(),initial);
});

test('bed labels remain local to their cell, even for a single bunk in a large dorm',()=>{
  const s=D.create(),b=s.locations['H/1/BAY/1/25B'],label='Example accommodation';
  const d=BedTags.draft([]);
  const beds=s.beds.filter(other=>other.title===b.title&&other.label===b.label);
  BedTags.toggleBed(d,b.label,'25B',[...new Set(beds.map(x=>x.bed))]);
  s.tags.get(b.title).set(label,BedTags.serialize(d));
  assert.ok(D.has(s,b,label));
  assert.deepEqual(s.beds.filter(x=>D.has(s,x,label)),beds.filter(x=>x.bed==='25B'));
  assert.ok(!D.has(s,{...b,label:'0001'},label));
  assert.ok(!D.has(s,{...b,bed:'25T'},label));
  assert.ok(!D.has(s,{...b,title:b.title+' '},label));
});

test('granting a physical tag again preserves both sources without duplicating the tag',()=>{
  const s=D.create(),b=s.locations['W/3/ROSE/10/B'];
  s.tags.get(b.title).set('Lower bunk',['10']);
  const facts=D.locationTags(s,b).filter(t=>t.key==='Lower bunk');
  assert.equal(facts.length,1);
  assert.match(facts[0].source,/Cell 10.*Bed B/);
  s.tags.get(b.title).delete('Lower bunk');
  assert.ok(D.has(s,b,'Lower bunk'));
});

test('any eligible bed is a last resort, including in manual checks and replay',()=>{
  const s=D.create(), id=s.examples[5], rule=D.reservations(s).find(r=>r.who==='a');
  rule.effect='Warning';
  s.stage=[{id,site:1}];
  const primary=s.locations['H/2/EAST/01/B'];
  assert.equal(D.propose(s).steps[0].to,primary.id);
  const skipped=D.propose(s,[id+'/'+primary.id]);
  assert.ok(!skipped.steps?.some(x=>x.backup));
  primary.closed=true;
  const {steps}=D.propose(s);
  const b=s.locations[steps[0].to], p=s.ids[id];
  assert.equal(steps[0].backup,true);
  assert.ok(!D.has(s,b,rule.tag));
  assert.ok(D.replay(s,steps).ok);
  assert.ok(D.explain(s,steps,0).pairs.some(x=>x.backup&&x.status==='warn'&&x.text==='Any eligible bed'));
  assert.match(steps[0].warnings[0],/another eligible bed/);
  const named=s.locations['H/2/WEST/01/B'];
  assert.ok(D.checks(s,p,named,{}).blocks.some(msg=>msg.includes('reserved for Group B')));
  rule.exclude=['General population'];
  assert.ok(D.checks(s,p,b,{}).blocks.length);
  rule.exclude=[];
  s.rules.push({kind:'tag',who:'a',tag:'Extra requirement',effect:'Block'});
  assert.ok(D.checks(s,p,b,{}).blocks.includes('Missing “Extra requirement” tag'));
  s.rules.pop();
  primary.closed=false;
  assert.ok(!D.inspect(s,s.stage[0],b).canTry);
  assert.ok(!D.replay(s,steps).ok);
});

test('each named backup works independently and only the matched one appears in the warning',()=>{
  const s=D.create(), id=s.examples[5], rule=D.reservations(s).find(r=>r.who==='a');
  rule.backups=['Group B','General population'];
  s.stage=[{id,site:1}];
  const primary=s.locations['H/2/EAST/01/B'];
  assert.equal(D.propose(s).steps[0].to,primary.id);
  primary.closed=true;
  const first='H/2/WEST/01/B', second='H/1/BAY/1/22B';
  for(const [to,tag] of [[first,'Group B'],[second,'General population']]) {
    const {steps}=D.propose(s,[],{[id]:to});
    assert.ok(D.replay(s,steps).ok);
    assert.equal(steps[0].to,to);
    assert.equal(steps[0].backup,true);
    assert.equal(steps[0].warnings.length,1);
    assert.ok(steps[0].warnings[0].endsWith('Group A with '+tag+'.'));
    assert.equal(D.explain(s,steps,0).pairs.find(x=>x.backup).location,tag);
    rule.exclude=[tag];
    assert.ok(!D.replay(s,steps).ok);
    rule.exclude=[];
  }
  rule.backups=['Lower bunk','General population'];
  assert.ok(D.checks(s,s.ids[id],s.locations[first],{}).blocks.some(msg=>msg.includes('reserved for Group B')));
});

test('an any-bed backup never waives a keep-separate or missing enemy list',()=>{
  const s=D.create(),id=s.examples[5],p=s.ids[id],rule=D.reservations(s).find(r=>r.who==='a');
  rule.effect='Warning';
  const bed=s.locations['H/1/BAY/1/22B'];
  const other=s.units[bed.unit].beds.map(b=>s.occupancy[b.id]).find(Boolean);
  assert.ok(D.checks(s,p,bed,s.occupancy).backup);
  D.addSeparation(s,id,other);
  assert.ok(D.checks(s,p,bed,s.occupancy).blocks.includes('Separation in this module'));
  p.listLoaded=false;
  assert.ok(D.checks(s,p,bed,{}).blocks.includes(D.enemyListStatus(s,p)));
});

test('new Match and Avoid rules start with independent Ad-sep exceptions',()=>{
  const s=D.create(), ad=s.locations['W/2/LEAF/04/B'], ordinary=s.locations['W/1/ELM/04/001'];
  const person=Intake.save(s,{...newArrival,hazards:['medical']});
  const match={...D.newTagRule('medical'),tag:'Lower bunk'};
  const avoid={...D.newTagRule('medical',true),tag:'Single bed'};
  s.rules.push(match,avoid);
  assert.deepEqual(D.checks(s,person,ad,{}).blocks,[]);
  const row=D.explain(s,[{id:person.id,to:ad.id}],0);
  assert.deepEqual(row.pairs.filter(p=>p.person==='medical').map(p=>p.status),['except','except']);
  assert.deepEqual(D.checks(s,person,ordinary,{}).blocks,[
    'Missing “Lower bunk” tag','Medical review · Avoid “Single bed” beds']);
  avoid.exclude.pop();
  assert.deepEqual(match.exclude,['Ad-sep']);
  assert.deepEqual(D.checks(s,person,ad,{}).blocks,['Medical review · Avoid “Single bed” beds']);
  avoid.include=['General population'];
  assert.deepEqual(D.checks(s,person,ad,{}).blocks,[]);
  assert.equal(D.checks(s,person,ordinary,{}).blocks.length,2);
  assert.ok(D.checks(s,s.ids[s.examples[0]],ad,{}).blocks.some(msg=>msg.includes('Wheelchair accessible')));
});

test('the General population rule explains a protective custody block once and preserves other reservations',()=>{
  const s=D.create(), pc=s.locations['W/2/IVY/01/B'], other=s.locations['W/3/ROSE/10/B'];
  const p=Intake.save(s,{...newArrival,hazards:['gen']});
  const inspect=b=>D.explain(s,[{id:p.id,to:b.id}],0);
  const rule=D.rulesFor(s).find(r=>r.avoid&&r.who==='gen');
  assert.equal(rule.tag,'Protective custody');
  const blocked=inspect(pc);
  assert.deepEqual(blocked.check.blocks,['General population · Avoid “Protective custody” beds']);
  assert.deepEqual(blocked.pairs.filter(x=>x.location===rule.tag).map(x=>x.status),['block']);
  const good=inspect(other);
  assert.equal(good.check.blocks.length,0);
  assert.ok(good.pairs.some(x=>x.person==='gen'&&x.avoid&&x.status==='match'));
  assert.deepEqual(D.checks(s,{...p,hazards:['pc']},pc,{}).blocks,[]);
  assert.ok(D.checks(s,{...p,hazards:['pc']},other,{}).blocks.length);
  assert.ok(D.checks(s,{...p,hazards:['worker']},pc,{}).backup);
  assert.ok(D.checks(s,{...p,hazards:['worker','gen']},pc,{}).blocks.length);
  rule.exclude.push('Lower bunk');
  assert.deepEqual(inspect(pc).check.blocks,['Bed reserved for Protective custody']);
});

test('Avoid participates in planning, inspection, replay and current housing review at the bed level',()=>{
  const s=D.create(), before=D.propose(s).steps;
  const row=before.find(x=>s.ids[x.id].hazards.includes('medical'));
  assert.ok(D.has(s,s.locations[row.to],'Middle bunk'));
  s.rules.push({...D.newTagRule('medical',true),tag:'Middle bunk'});
  assert.equal(D.replay(s,before).ok,false);
  const request=s.stage.find(x=>x.id===row.id);
  assert.equal(D.inspect(s,request,s.locations[row.to]).canTry,false);
  const after=D.propose(s).steps;
  assert.ok(D.replay(s,after).ok);
  assert.ok(!D.has(s,s.locations[after.find(x=>x.id===row.id).to],'Middle bunk'));
  const temp={...s,occupancy:D.replay({...s,rules:[]},before).occupancy};
  assert.ok(Review.scan(temp).get(row.id).blocks.some(x=>x.includes('Avoid “Middle bunk”')));
  const helper=before.findIndex(x=>x.linked);
  s.rules.push({...D.newTagRule('access',true),tag:'Upper bunk'});
  const reason=D.spaceReason(s,before,helper);
  assert.ok(reason.features.includes('Avoid Upper bunk'));
  assert.ok(!reason.path.some(x=>x.tag==='Upper bunk'));
});

test('a new Avoid can block a matching backup without enabling another reserved bed',()=>{
  const s=D.create(), person=s.ids[s.examples[5]], target=s.locations['H/2/WEST/01/B'];
  D.reservations(s).find(r=>r.who==='a').backups=['Group B'];
  assert.ok(D.checks(s,person,target,{}).backup);
  s.rules.push({...D.newTagRule('a',true),tag:'Group B'});
  const outcome=D.checks(s,person,target,{});
  assert.deepEqual(outcome.blocks,['Group A · Avoid “Group B” beds']);
  assert.equal(D.inspect(s,{id:person.id,site:target.site},target).canTry,false);
});
