/* A grant is local to one exact spreadsheet title. A cell label matches all
   its beds. A bed label only matches within its own cell, even in dorms. */
const BedTags=(()=>{
  function covers(grant,bed) {
    if(grant===null) return true;
    if(!grant) return false;
    if(Array.isArray(grant)) return grant.includes(bed.label);
    return grant.cells.includes(bed.label)||!!grant.beds.get(bed.label)?.includes(bed.bed);
  }
  function inherited(s,bed,tag) {
    return bed.bedTags.includes(tag)||bed.floorTags.includes(tag)||covers(s.tags.get(bed.title)?.get(tag),bed);
  }
  // The five source fields identify one physical bed across all module types.
  // A missing entry follows the defaults. False suppresses every inherited source.
  function has(s,bed,tag) {
    return s.bedOverrides?.get(bed.bedKey)?.get(tag)??inherited(s,bed,tag);
  }
  function setChoice(state,bed,choices,tag,on) {
    if(on===inherited(state,bed,tag)) choices.delete(tag);
    else choices.set(tag,on);
  }
  function withOverrides(state,bed,choices) {
    const bedOverrides=new Map(state.bedOverrides);
    if(choices.size) bedOverrides.set(bed.bedKey,new Map(choices));
    else bedOverrides.delete(bed.bedKey);
    return {...state,bedOverrides};
  }
  function sources(s,bed,floorName) {
    const tags=new Map();
    const add=(name,source)=>{
      if(!tags.has(name)) tags.set(name,[]);
      tags.get(name).push(source);
    };
    for(const tag of bed.floorTags) add(tag,floorName);
    for(const [tag,grant] of s.tags.get(bed.title)||[]) {
      if(!covers(grant,bed)) continue;
      const source=grant===null?'Module type · all beds':
        grant.beds?.has(bed.label)?'Cell '+bed.label+' · Bed '+bed.bed:'Cell '+bed.label;
      add(tag,source);
    }
    for(const tag of bed.bedTags) add(tag,'Bed '+bed.bed);
    for(const [tag,on] of s.bedOverrides?.get(bed.bedKey)||[]) {
      if(on) tags.set(tag,['This bed only']);
      else tags.delete(tag);
    }
    return [...tags].map(([key,from])=>({key,label:key,source:from.join(' · ')}));
  }

  // Edit a copy. Exact labels, including leading zeroes, are preserved.
  function draft(grant) {
    const cells=new Set(Array.isArray(grant)?grant:grant?.cells);
    const beds=new Map();
    for(const [cell,labels] of grant?.beds||[]) beds.set(cell,new Set(labels));
    return {mode:grant==null?'whole':beds.size?'individual':'partial',cells,beds};
  }
  function serialize(d) {
    if(d.mode==='whole') return null;
    const cells=[...d.cells].sort();
    if(!d.beds.size) return cells;
    return {cells,beds:new Map([...d.beds].map(([key,values])=>[key,[...values].sort()]))};
  }
  function setCell(d,label,on) {
    d.beds.delete(label);
    if(on) d.cells.add(label);
    else d.cells.delete(label);
  }
  function toggleBed(d,label,bed,labels) {
    if(!labels.includes(bed)) return;
    const marked=d.cells.has(label)?new Set(labels):d.beds.get(label)||new Set();
    if(!marked.delete(bed)) marked.add(bed);
    setCell(d,label,marked.size===labels.length);
    if(marked.size&&marked.size<labels.length) d.beds.set(label,marked);
  }
  return {covers,inherited,has,setChoice,withOverrides,sources,draft,serialize,setCell,toggleBed};
})();
if(typeof module!=='undefined') module.exports=BedTags;
