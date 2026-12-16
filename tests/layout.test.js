const test=require('node:test');
const assert=require('node:assert/strict');
const layout=require('../prototype/layout.js');
const Demo=require('../prototype/demo.js');

test('the fictional layout has distinct identifiers and separate capacity limits',()=>{
  const s=Demo.create();
  assert.deepEqual(layout.facilities,['Willow','Harbor','Ridge','Summit','Clover']);
  assert.equal(s.cells.length,329);
  assert.equal(s.beds.length,817);
  assert.equal(new Set(s.beds.map(b=>b.id)).size,817);
  for(const m of s.modules) {
    assert.equal(m.rooms.length,m.size);
    assert.equal(m.beds.length,m.labelCount);
    const count=Demo.capacity(m,s.occupancy);
    assert.ok(count.used+count.free<=m.limit);
    if(!m.size) assert.equal(count.free,0);
  }
});

test('site layouts replace the whole example inventory including floor and bed status',()=>{
  const {execFileSync}=require('node:child_process');
  const script=`
    globalThis.HousingPolicy={
      layout:[{fac:'Q',facility:'Quarry',floor:'L',ward:'A',code:'P',area:'women',low:2,high:4,
        lower:true,limit:2,cells:[{label:'01',beds:['001','002'],dorm:false,status:['open','closed']}]}],
      moduleTypes:[{module:'Q/L/A',title:'Example local type'}],grants:[],bedSource:'csv',
      layoutTags:['Lower level'],policies:[],codes:{'K/S':'K/S'},hazards:{'K/S':'K/S'}
    };
    const D=require('./demo.js'),s=D.create();
    console.log(JSON.stringify([D.facilities,s.beds.map(b=>b.id),s.beds[1].closed,s.beds[0].floorTags,
      s.beds[0].title,s.beds[0].area,s.stage,s.cells.length]));
  `;
  const result=execFileSync(process.execPath,['-e',script],{cwd:require('node:path').join(__dirname,'..','prototype')});
  assert.deepEqual(JSON.parse(result),[['Quarry'],['Q/L/A/01/001','Q/L/A/01/002'],true,
    ['Lower level'],'Example local type','women',[],1]);
});
