/* Single-bed changes are separate from the shared spreadsheet defaults. */
function renderBoardKeepingDorms() {
  const open=new Set([...document.querySelectorAll('details.dorm[open]')].map(el=>el.dataset.room));
  render();
  for(const el of document.querySelectorAll('details.dorm')) el.open=open.has(el.dataset.room);
}
function bedEditsNote(b,onlyTag) {
  const changes=s.bedOverrides.get(b.bedKey);
  if(!changes) return '';
  const items=[...changes].filter(([name])=>!onlyTag||name===onlyTag)
    .map(([name,on])=>(on?'Added ':'Removed ')+escapeText(name));
  return `<small class="bed-edits-note">This bed only · ${items.join(' · ')}</small>`;
}
function bedExceptions(beds,disabled,tag) {
  return `<details class="bed-exceptions"><summary>Individual changes · ${beds.length} ${beds.length===1?'bed':'beds'}</summary>
    <div>${beds.map(b=>button('cell:'+b.id,`<span>${escapeText(locationPath(b))}${bedEditsNote(b,tag)}</span>${icon('next',15)}`,
      'pick',disabled?'disabled':'')).join('')}</div></details>`;
}
function tagBoardHelp(m) {
  const edited=m.beds.filter(b=>s.bedOverrides.has(b.bedKey)).length;
  return `<div class="tag-board-help between wrap"><span>Choose a bed to edit its tags.</span>
    ${edited?pill(edited+' '+(edited===1?'bed':'beds')+' edited in this module','teal'):''}</div>`;
}
function tagBedCard(b) {
  const own=s.bedOverrides.get(b.bedKey);
  const tags=BedTags.sources(s,b,Demo.postLabel(b.floor)).map(t=>t.key);
  const priority=t=>own?.get(t)?0:t==='Wheelchair accessible'?1:t==='Tier jumper safe'?2:3;
  tags.sort((a,b)=>priority(a)-priority(b));
  const chips=tags.slice(0,4).map(t=>{
    const glyph=t==='Wheelchair accessible'?'access':t==='Tier jumper safe'?'feature':'';
    return `<span class="${glyph||own?.get(t)?'highlight':''}">${glyph?icon(glyph,14):''}${escapeText(t)}</span>`;
  }).join('');
  const label='Edit tags for '+locationPath(b)+' · '+(tags.join(', ')||'No tags');
  return button('tag-bed:'+b.id,`<span class="between wrap"><b>Bed ${escapeText(b.bed)}</b>
    <span class="inline">${own?'Edited':''}${icon('edit',14)}</span></span>
    <span class="bed-card-tags">${chips||'<small>No tags</small>'}${tags.length>4?'<span>+'+(tags.length-4)+'</span>':''}</span>`,
    'tag-bed-card'+(own?' edited':''),`aria-label="${escapeText(label)}" title="${escapeText(label)}"`);
}

let bedEdit;
function moduleProperty(name) {
  return Object.values(Demo.areas).includes(name)||/^Class [1-6]([–-][1-6])?$/.test(name);
}
function openBedEditor(code,fromDetails) {
  const bed=s.locations[code];
  const saved=new Map(s.bedOverrides.get(bed.bedKey));
  const options=[...new Set([...allTags(),...bed.bedTags,...bed.floorTags])].filter(t=>!moduleProperty(t));
  options.sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  bedEdit={bed,fromDetails,options,saved,choices:new Map(saved)};
  modal('Edit bed tags',`<section class="one-bed">
    <div class="one-bed-location">${icon('bed',21)}<div><b>${escapeText(locationPath(bed))}</b>
      <small>Changes apply only to this bed until reload.</small></div></div>
    <div class="between wrap"><h3>On this bed</h3>${button('bed-inherit',icon('reset',14)+'Restore defaults','textbutton')}</div>
    <div id="one-bed-picked" class="tag-row"></div>
    ${tagSearchField('one-bed-search','one-bed-options','Search bed tags',true)}
    <div id="one-bed-options" role="group" aria-label="Available bed tags"></div>
    <div class="tag-empty" hidden></div>
    <div id="one-bed-impact" aria-live="polite"></div>
  </section>`,button('bed-cancel','Cancel')+button('bed-save','Save changes','primary','disabled'));
  buildBedOptions();
}
function buildBedOptions() {
  const {options}=bedEdit;
  const linked=new Map();
  for(const rule of Demo.rulesFor(s)) {
    if(rule.kind==='tag'&&!rule.avoid&&rule.who!=='all'&&SampleHousing.hazardCodes[rule.who]) {
      if(!linked.has(rule.tag)) linked.set(rule.tag,[]);
      linked.get(rule.tag).push(rule.who);
    }
  }
  $('#one-bed-options').innerHTML=options.map((tag,i)=>button('bed-choice:'+i,
    `<span class="tag-check"></span><span>${escapeText(tag)}</span>`,'intake-option',
    tagAttributes(tag,linked.get(tag)?.length===1?linked.get(tag)[0]:undefined))).join('');
  filterTagChoices($('#one-bed-search'));
  paintBedEditor();
}
function bedCreateOption() {
  const empty=$('.one-bed .tag-empty');
  if(empty.hidden) return;
  const tag=$('#one-bed-search').value.trim();
  empty.innerHTML=!tag||tag.length>50||moduleProperty(tag)?'No matching tags.':
    button('bed-create',icon('plus',15)+'Create “'+escapeText(tag)+'” for this bed','textbutton');
}
function paintBedEditor() {
  const {bed,options,saved,choices}=bedEdit;
  const proposed=BedTags.withOverrides(s,bed,choices);
  const on=tag=>BedTags.has(proposed,bed,tag);
  const changed=options.filter(t=>saved.get(t)!==choices.get(t));
  const active=options.filter(on);
  $('#one-bed-picked').innerHTML=active.map(t=>button('bed-choice:'+options.indexOf(t),
    escapeText(t)+icon('x',14),'chip chosen',`aria-label="Remove ${escapeText(t)}"`)).join('')||'<small>No editable tags</small>';
  for(const btn of $('#one-bed-options').children) {
    const selected=on(options[Number(btn.dataset.act.split(':')[1])]);
    btn.setAttribute('aria-pressed',String(selected));
    btn.querySelector('.tag-check').innerHTML=selected?icon('check',15):'';
  }
  $('[data-act="bed-inherit"]').disabled=!choices.size;
  $('[data-act="bed-save"]').disabled=!changed.length;
  const text=changed.map(tag=>{
    const same=on(tag)===BedTags.has(s,bed,tag);
    const verb=same?'Use default':on(tag)?'Add':'Remove';
    return `<span class="${!same&&!on(tag)?'removing':''}">${verb} · ${escapeText(tag)}</span>`;
  }).join('');
  const note=choices.size?[...choices].filter(([t,v])=>!v&&!changed.includes(t)).map(([t])=>escapeText(t)).join(', '):'';
  const impact=changed.length&&s.occupancy[bed.id]?impactSummary(proposed):'';
  $('#one-bed-impact').innerHTML=`${note?'<small>Removed on this bed · '+note+'</small>':''}
    ${text?'<div class="bed-diff">'+text+'</div>':''}
    ${impact}
    ${changed.length&&result?'<small>Saving clears the current proposal. Staged people stay in the batch.</small>':''}`;
  const warning=$('#one-bed-impact .impact.caution');
  if(warning) warning.open=true;
}
function editBedAction(action,arg) {
  const {bed,choices,options,fromDetails}=bedEdit;
  const search=$('#one-bed-search');
  if(action==='bed-create') {
    const name=search.value.trim();
    if(!name||name.length>50||moduleProperty(name)||options.some(t=>t.toLowerCase()===name.toLowerCase())) return;
    options.push(name);
    BedTags.setChoice(s,bed,choices,name,true);
    search.value='';
    buildBedOptions();
    search.focus();
    return;
  }
  if(action==='bed-choice'||action==='bed-inherit') {
    if(action==='bed-inherit') choices.clear();
    else {
      const tag=options[Number(arg)];
      const before=choices.get(tag)??BedTags.inherited(s,bed,tag);
      BedTags.setChoice(s,bed,choices,tag,!before);
    }
    const chip=$('#one-bed-picked').contains(document.activeElement);
    paintBedEditor();
    if(chip||action==='bed-inherit') search.focus({preventScroll:true});
    return;
  }
  const save=action==='bed-save';
  if(save) {
    s.bedOverrides=BedTags.withOverrides(s,bed,choices).bedOverrides;
    invalidate();
    renderBoardKeepingDorms();
  }
  bedEdit=null;
  if(fromDetails) showCell(bed.id);
  else {
    dialog.close();
    const target=$('[data-act="tag-bed:'+CSS.escape(bed.id)+'"]')||$('[data-act="mode:tags"]');
    target?.focus({preventScroll:true});
  }
  if(save) toast('Saved tags for '+cellLabel(bed)+'.');
}
