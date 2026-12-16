/* Entirely fictional training inventory. Site previews supply their own data. */
const HousingLayout=(()=>{
  const pad=n=>String(n).padStart(2,'0');
  function training() {
    const sites={W:'Willow',H:'Harbor',R:'Ridge',S:'Summit',C:'Clover'};
    const modules=[];
    function add(fac,floor,ward,count,shape,low,high,role='',options={}) {
      const cells=Array.from({length:count},(_,i)=>{
        const label=options.dorm?String(i+1):pad(i+1);
        const beds=typeof shape==='function'?shape(i):shape;
        const status=beds.map((bed,j)=>options.closed?.includes(label)?'closed':
          options.dorm&&j===beds.length-1?'unverified':'open');
        return {label,beds,status,dorm:!!options.dorm};
      });
      const limit=options.limit??cells.reduce((n,c)=>n+c.beds.length,0);
      modules.push({fac,facility:sites[fac],floor,ward,code:ward,limit,low,high,role,cells,
        area:options.women?'women':'men',lower:floor==='1'});
    }
    const single=['B'],pair=['B','T'],triple=['B','M','T'];
    const numbered=n=>Array.from({length:n},(_,i)=>pad(i+1));
    add('W','1','ELM',19,['001'],1,3,'Clinic',{closed:['11']});
    add('W','1','ASH',13,i=>i<10?pair:numbered(4),1,3,'Shared cells',{women:true});
    add('W','2','OAK',15,triple,1,3,'Mainline',{closed:['08']});
    add('W','2','IVY',13,pair,1,5,'Protective custody');
    add('W','2','LEAF',9,single,1,6,'Ad-sep');
    add('W','2','BARK',8,pair,1,3,'Worker');
    add('W','3','ROSE',18,pair,1,3);
    add('W','3','MOSS',13,triple,4,6,'Mainline');
    add('W','3','VINE',0,pair,1,3,'',{limit:12});
    add('H','1','BAY',3,i=>numbered(10).flatMap(n=>triple.map(b=>pad(+n+20+i*10)+b)),1,3,'Dormitory',{dorm:true,limit:84});
    add('H','2','REEF',12,single,1,3,'Accessible single cells');
    add('H','2','EAST',2,single,3,4,'Group A');
    add('H','2','WEST',3,single,3,4,'Group B');
    add('H','2','PIER',19,pair,4,6,'Mainline');
    add('H','2','LAKE',22,pair,1,3,'Worker');
    add('R','A','HUT',3,numbered(23),1,3,'Worker housing',{dorm:true,limit:61});
    add('R','A','CAVE',3,numbered(16),1,3,'Dormitory',{dorm:true});
    add('R','B','KNOLL',15,pair,4,5,'Mainline');
    add('R','B','HILL',9,single,1,6,'Ad-sep');
    add('S','1','FIR',11,pair,1,3);
    add('S','1','BIRCH',17,triple,4,6,'Mainline');
    add('S','2','PINE',22,triple,1,3);
    add('S','2','CEDAR',12,single,1,6,'Separation');
    add('C','1','LILY',14,single,1,3,'Accessible single cells',{women:true});
    add('C','1','PETAL',18,pair,1,3,'Mainline',{women:true});
    add('C','2','STEM',13,['L','R'],4,6,'Mainline',{women:true});
    add('C','3','PEAR',23,single,1,5,'Mixed cell types',{women:true});
    return modules;
  }
  const imported=!!globalThis.HousingPolicy?.layout;
  const source=imported?globalThis.HousingPolicy.layout:training();
  const facilities=[...new Set(source.map(m=>m.facility))];
  function modules(){
    return source.map(({cells,...m})=>{
      const counts=new Map();
      for(const c of cells) counts.set(c.beds.length,(counts.get(c.beds.length)||0)+1);
      return {...m,site:facilities.indexOf(m.facility),uid:[m.fac,m.floor,m.ward].join('/'),
        classification:m.low+'-'+m.high,distribution:[...counts].map(([beds,n])=>[n,beds]),
        size:cells.length,labelCount:cells.reduce((n,c)=>n+c.beds.length,0),inventory:cells,
        status:cells.length?'matched':m.limit?'workbook':'historical'};
    });
  }
  return {facilities,modules,rooms:m=>m.inventory,imported,training};
})();
if(typeof module!=='undefined') module.exports=HousingLayout;
