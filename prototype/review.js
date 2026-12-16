/* Review the occupied board independently of queued or proposed moves. */
const HousingReview=(()=>{
  const engine=typeof module!=='undefined'?require('./demo.js'):Demo;
  function existing(check) {
    // Today's vacancy count cannot establish availability at admission.
    return {...check,warnings:check.warnings.map(w=>w.startsWith('No open space with ')?
      'Backup housing · '+w.slice(w.lastIndexOf('. ')+2):w)};
  }
  function scan(state) {
    const flagged=new Map(), rules=engine.rulesFor(state);
    const homes=new Map(Object.entries(state.occupancy).map(([code,id])=>[id,state.locations[code]]));
    for(const [id,bed] of homes) {
      const person=state.ids[id];
      const {blocks,warnings}=existing(engine.checks(state,person,bed,state.occupancy,null,{rules}));
      if(!blocks.length&&!warnings.length) continue;
      const peers=new Set();
      if(blocks.concat(warnings).some(m=>m==='Same-cell restriction'||m==='Separation in this module')) {
        for(const row of engine.separationReview(state,person,bed,state.occupancy)) {
          if(row.applies&&row.conflict) peers.add(row.id);
        }
      }
      flagged.set(id,{id,bed,blocks:[...new Set(blocks)],warnings:[...new Set(warnings)],peers:[...peers]});
    }
    return flagged;
  }
  function grouped(flags) {
    // Combine a symmetric two-person restriction only when both rows tell the same story.
    const list=[], used=new Set();
    for(const item of flags.values()) {
      if(used.has(item.id)) continue;
      const peer=item.peers.length===1?flags.get(item.peers[0]):null;
      const both=peer&&peer.peers.length===1&&peer.peers[0]===item.id&&
        item.blocks.length+item.warnings.length===1&&item.blocks.join()===peer.blocks.join()&&
        item.warnings.join()===peer.warnings.join();
      if(both) used.add(peer.id);
      list.push({members:both?[item,peer]:[item],blocks:item.blocks,warnings:item.warnings});
    }
    return list.sort((a,b)=>Number(!a.blocks.length)-Number(!b.blocks.length));
  }
  function impact(before,after) {
    const added=[],cleared=[],changed=[];
    for(const [id,entry] of after) {
      const old=before.get(id);
      if(!old) added.push(entry);
      else if(['blocks','warnings','peers'].some(key=>
        JSON.stringify(old[key].slice().sort())!==JSON.stringify(entry[key].slice().sort()))) changed.push(entry);
    }
    for(const [id,row] of before) if(!after.has(id)) cleared.push(row);
    return {added,changed,cleared};
  }
  return {scan,grouped,impact,existing};
})();
if(typeof module!=='undefined') module.exports=HousingReview;
