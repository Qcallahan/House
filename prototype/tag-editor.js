/* Match module types by exact spreadsheet title. Only the editor owns a draft. */
function editorFor(title,tag=s.tags.get(title).keys().next().value) {
  const grant=s.tags.get(title).get(tag);
  const modules=s.modules.filter(m=>m.titles.includes(title)).map(m=>({
    m,cells:m.rooms.filter(c=>c.title===title),beds:m.beds.filter(b=>b.title===title)
  }));
  const byCell=new Map();
  for(const {beds} of modules) for(const b of beds) {
    if(!byCell.has(b.label)) byCell.set(b.label,new Map());
    const options=byCell.get(b.label);
    if(!options.has(b.bed)) options.set(b.bed,[]);
    options.get(b.bed).push(b);
  }
  const labels=[...byCell.keys()].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  editor={title,tag,modules,byCell,labels,...BedTags.draft(grant)};
}
function allTags() {
  // A tag can be in use on one bed even when no module type grants it.
  return [...new Set([...(SampleHousing.policy?.bedTags??Demo.features),...[...s.tags.values()].flatMap(tags=>[...tags.keys()]),
    ...Demo.rulesFor(s).flatMap(references),...[...s.bedOverrides.values()].flatMap(tags=>[...tags.keys()])])];
}
let titleQuery='';
function filterTitles(value) {
  titleQuery=value;
  const terms=value.trim().toLowerCase().split(/\s+/);
  let hits=0;
  for (const row of document.querySelectorAll('.title-row')) {
    row.hidden=!terms.every(t=>row.dataset.search.includes(t));
    if(!row.hidden) hits++;
  }
  $('#no-title').hidden=hits>0;
}

function coverageByModule(grant) {
  return editor.modules.map(({m,beds,cells})=>{
    const selected=beds.filter(b=>BedTags.covers(grant,b));
    return {m,matched:selected.length,total:beds.length,cellTotal:cells.length,
      cellCount:new Set(selected.map(b=>b.cellKey)).size};
  });
}
function coverageRows(coverage) {
  return coverage.map(({m,matched,total,cellCount,cellTotal})=>`<div class="grant-row">
    <span>${m.facility} · ${m.code}</span>
    <progress class="grant-meter" aria-hidden="true" value="${matched}" max="${total}"></progress>
    <b>${countText(matched)} of ${countText(total)} beds</b>
    <small>${cellCount} of ${cellTotal} cells</small></div>`).join('');
}
function totalGranted(coverage) {
  return coverage.reduce((count,row)=>count+row.matched,0);
}
function coverageSummary(coverage) {
  const rows=coverageRows(coverage);
  if(coverage.length<4) return rows;
  return `<details class="tag-coverage"><summary>${countText(totalGranted(coverage))} beds across ${coverage.filter(c=>c.matched).length} of ${coverage.length} modules</summary>${rows}</details>`;
}
function grantChanged() {
  const {tag,title,modules}=editor;
  if(!tag) return false;
  const current=s.tags.get(title).get(tag), next=BedTags.serialize(editor);
  if(current===undefined||(current===null)!==(next===null)) return true;
  return modules.some(({beds})=>beds.some(b=>BedTags.covers(current,b)!==BedTags.covers(next,b)));
}
function cellButton(label,individual) {
  const full=editor.cells.has(label),some=editor.beds.has(label);
  const text=individual?'Cell '+label:label;
  return button('toggle:'+label,text+(full?icon('check',13):some?' −':''),
    full?'on':some?'some':'',`aria-label="Cell ${label}" aria-pressed="${some?'mixed':full}"`);
}
function bedPicker() {
  const {mode,cells,beds,labels,byCell}=editor;
  if(mode==='whole') return '';
  const individual=mode==='individual';
  const controls=`<div class="between wrap selection-tools">
    ${individual&&labels.length>5?`<div class="cell-pages">
      ${iconButton('scroll-beds:up','back','Previous cells')}<span>${labels.length} cells</span>
      ${iconButton('scroll-beds:down','next','Next cells')}</div>`:'<b>Choose cells</b>'}<div class="inline">
    ${button('choose-range','Add cell range','textbutton')+button('clear','Clear','textbutton')}</div></div>`;
  const features={B:'Lower',M:'Middle',T:'Upper',L:'Left',R:'Right'};
  const order=key=>Object.keys(features).indexOf(key);
  const choices=labels.map(label=>{
    const cell=cellButton(label,individual);
    if(!individual) return cell;
    const bedChoices=[...byCell.get(label)].sort(([a],[b])=>order(a)-order(b)||a.localeCompare(b,'en',{numeric:true}));
    const options=bedChoices.map(([code,examples])=>{
      const picked=cells.has(label)||!!beds.get(label)?.has(code);
      const labelText=['Cell '+label,'Bed '+code,...examples[0].bedTags].join(' · ');
      const destinations=examples.map(b=>Demo.facilities[b.site]+' '+b.module).join(', ');
      return button('bed-toggle:'+label+'|'+code,icon(picked?'check':'bed',14)+code+(features[code]?`<span>${features[code]}</span>`:''),picked?'on':'',
        `aria-label="${escapeText(labelText)}" aria-pressed="${picked}" title="${escapeText(labelText+' · '+destinations)}"`);
    }).join('');
    return `<div class="bed-pick-row">${cell}<div>${options}</div></div>`;
  }).join('');
  const unique=[];
  if(individual&&editor.modules.length===2) {
    for(const {m,beds} of editor.modules) {
      const other=editor.modules.find(item=>item.m!==m);
      const codes=[...new Set(beds.map(b=>b.bed))].filter(code=>!other.beds.some(b=>b.bed===code));
      if(codes.length&&codes.length<=3) unique.push(codes.join(', ')+' only in '+m.facility+' '+m.code);
    }
  }
  const note=unique.length?`<small class="label-note">${unique.join(' · ')}</small>`:'';
  return controls+note+`<div class="coverage${individual?' individual-beds':''}">${choices}</div>`;
}
function changeGrant(action,arg) {
  const scroll=$('.coverage')?.scrollTop||0;
  const picking=action==='toggle'||action==='bed-toggle';
  const focus=document.activeElement?.dataset.act;
  if(action==='clear') {
    editor.cells.clear();editor.beds.clear();
  } else if(action==='toggle') {
    BedTags.setCell(editor,arg,!editor.cells.has(arg));
  } else if(action==='bed-toggle') {
    const [cell,bed]=arg.split('|');
    BedTags.toggleBed(editor,cell,bed,[...editor.byCell.get(cell).keys()]);
  } else {
    // When narrowing a whole title, start with all beds selected.
    if(editor.mode==='whole'&&s.tags.get(editor.title).get(editor.tag)===null&&action!=='whole'&&!editor.cells.size&&!editor.beds.size) {
      editor.cells=new Set(editor.labels);
    }
    editor.mode=action;
  }
  render();
  if(picking) $('.coverage').scrollTop=scroll;
  if(focus) document.querySelector('[data-act="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true});
}
function tagView() {
  if(!editor) editorFor(s.tags.has(Demo.sharedTitle)?Demo.sharedTitle:s.tags.keys().next().value);
  const {title:selected,tag,mode}=editor;
  const list=[...s.tags.keys()],tags=s.tags.get(selected);
  const grant=BedTags.serialize(editor);
  const coverage=coverageByModule(grant),count=totalGranted(coverage);
  const draft=grantChanged(),isNew=!!tag&&!tags.has(tag);
  const tagNames=[...tags.keys(),...(isNew?[tag]:[])];
  const rows=list.map((name,i)=>{
    const modules=s.modules.filter(m=>m.titles.includes(name));
    const codes=modules.map(m=>m.facility+' '+m.code);
    const preview=codes.length<=2?codes.join(' · '):codes.length+' matching modules';
    const search=[name,...codes,...modules.map(m=>m.uid),...s.tags.get(name).keys()].join(' ').toLowerCase();
    return button('title:'+i,`<span>${escapeText(name)}<small>${preview}</small></span>${icon('next',15)}`,
      'title-row '+(selected===name?'selected':''),`data-search="${escapeText(search)}" ${draft?'disabled':''}`);
  }).join('');
  const hint=mode==='whole'?'Every bed with this module type gets the tag.':
    mode==='partial'?(editor.beds.size?'A dash marks a partly tagged cell. Choose By bed to see which beds.':'All beds in the selected cells get the tag.'):'Choose individual beds, or select a cell to change the entire row.';
  const exceptions=editor.modules.flatMap(({beds})=>beds.filter(b=>s.bedOverrides.has(b.bedKey)));
  return title('Bed tags','Set shared defaults by module type.',button('browse-tags',icon('edit',15)+'Edit individual beds','secondary',draft||!editor.modules.length?'disabled':''))+`<div class="split grant-editor"><section class="panel titles">
    <h3>Module types</h3>
    <input type="search" id="title-search" placeholder="Type, tag or module" aria-label="Find a spreadsheet title, tag or module" value="${escapeText(titleQuery)}">
    <div class="title-list">${rows}<p id="no-title" hidden>No matching titles</p></div></section>
    <section class="panel editor-panel"><small>Spreadsheet title · ${coverage.length} matching module${coverage.length===1?'':'s'}</small><h2>${escapeText(selected)}</h2>
    <div class="tag-row">${tagNames.length>8?
      button('assigned-tags',icon('tag',15)+escapeText(tag)+icon('down',15),'chip chosen',draft?'disabled':'')+
      button('assigned-tags','Browse '+tagNames.length+' tags','textbutton',draft?'disabled':''):
      tagNames.map((name,i)=>button('tag:'+i,icon('tag',15)+escapeText(name),
      'chip '+(name===tag?'chosen':''),`aria-pressed="${name===tag}" ${draft?'disabled':''}`)).join('')}
      ${button('new-tag',icon('plus',15)+'Add tag','textbutton',draft?'disabled':'')}</div>
    ${exceptions.length?bedExceptions(exceptions,draft):''}
    ${tag?`<div class="between wrap divider"><h3>Which beds get this tag by default?</h3>
    <div class="segmented grant-mode">${segment('whole','All beds',mode==='whole')+segment('partial','By cell',mode==='partial')+segment('individual','By bed',mode==='individual')}</div></div>
    <p class="scope-hint">${hint}</p>
    ${bedPicker()}
    <div class="coverage-info" aria-live="polite">${coverageSummary(coverage)}</div>
    ${draft?'':affectedRules(tag)}
    <div class="between wrap foot">${!draft?button('untag','Remove tag','textbutton red'):button('discard','Discard changes','textbutton')}
    ${button('preview-tag','Review change','primary',draft&&count?'':'disabled')}</div>`:
    callout('Add a tag to choose which beds inherit it.')}</section></div>`;
}
function chooseRange() {
  const choices=editor.labels;
  const pick=(id,label,selected)=>`<label class="field">${label}<select id="${id}">${choices.map(t=>`<option ${selected===t?'selected':''}>${t}</option>`).join('')}</select></label>`;
  modal('Add a range of cells',`<p>Both endpoints are included. Only existing cell labels will be selected.</p>
    ${pick('range-start','From',choices[0])}${pick('range-end','Through',choices.at(-1))}`,button('close','Cancel')+button('apply-range','Add cells','primary'));
}
function applyRange() {
  const first=$('#range-start').selectedIndex,last=$('#range-end').selectedIndex;
  const labels=[...$('#range-start').options].slice(Math.min(first,last),Math.max(first,last)+1);
  for(const item of labels) BedTags.setCell(editor,item.value,true);
  dialog.close();render();
}
function newTag() {
  modal('Add tag',`<label class="field">Find a tag or enter a new name
    <input autofocus type="text" maxlength="50" id="tag-name" autocomplete="off" placeholder="Search tags"></label>
    <div id="tag-suggestions"></div>`,
    button('close','Cancel')+button('create-tag','Choose coverage','primary','disabled'));
  tagSuggestions();
}
function tagSuggestions() {
  const input=$('#tag-name'), value=input.value.trim().toLowerCase();
  input.setCustomValidity('');
  const tags=allTags(),matches=tagSearch(value,true);
  const options=tags.map((t,i)=>({t,i})).filter(({t})=>!s.tags.get(editor.title).has(t)&&matches(tagTerms(t)));
  const exact=tags.find(t=>t.toLowerCase()===value);
  const duplicate=exact&&s.tags.get(editor.title).has(exact);
  const render=entries=>entries.map(({t,i})=>
    button('pick-tag:'+i,icon('tag',15)+escapeText(t),'tag-choice')).join('');
  $('#tag-suggestions').innerHTML=`${duplicate?'<small>This title already has that tag.</small>':''}
    ${options.length?`<div class="tag-row">${render(options)}</div>`:''}
    ${value&&!exact?`<small>Create “${escapeText(input.value.trim())}” and choose which beds get it.</small>`:''}`;
  const submit=dialog.querySelector('[data-act="create-tag"]');
  submit.disabled=!value||!!duplicate;
  submit.textContent=value&&!exact?'Create tag':'Choose coverage';
}
function createTag() {
  const input = $('#tag-name'), value = input.value.trim();
  const tag = allTags().find(t=>t.toLowerCase() === value.toLowerCase()) || value;
  if (!tag || s.tags.get(editor.title).has(tag)) {
    input.setCustomValidity(tag ? 'This title already has that tag.' : 'Enter a name.'); input.reportValidity(); return;
  }
  editorFor(editor.title,tag);
  dialog.close(); render();
}
function previewTag(removing) {
  const {title,tag,modules}=editor, before=s.tags.get(title).get(tag);
  const next=removing?undefined:BedTags.serialize(editor);
  const tags=new Map(s.tags), updated=new Map(tags.get(title));
  if(removing) updated.delete(tag);
  else updated.set(tag,next);
  tags.set(title,updated);
  const proposed={...s,tags};
  const describe=grant=>{
    if(grant===undefined) return 'No tag';
    const count=totalGranted(coverageByModule(grant));
    return (grant===null?'All ':'')+countText(count)+(count===1?' bed':' beds');
  };
  const changes=[];
  let protectedBeds=0;
  for(const {m,beds} of modules) for(const bed of beds) {
    const was=Demo.has(s,bed,tag),now=Demo.has(proposed,bed,tag);
    if(s.bedOverrides.get(bed.bedKey)?.has(tag)) protectedBeds++;
    if(was!==now) changes.push(`<div class="between data-line"><span>${m.facility} · ${m.code} · Cell ${bed.label} · Bed ${bed.bed}</span><b>${now?'Add':'Remove'}</b></div>`);
  }
  modal(removing ? 'Remove tag?' : 'Review bed tags',
    `<p>${escapeText(title)}</p><h3>${placeTag(tag)}</h3><div class="box"><p>Before · ${describe(before)}</p>
    <p>After · ${describe(next)}</p></div>
    ${changes.length?`<details class="tag-coverage grant-changes" ${changes.length<=4?'open':''}><summary>Changes to ${countText(changes.length)} ${changes.length===1?'bed':'beds'}</summary>${changes.join('')}</details>`:
       '<p>The tags on the current beds stay the same.</p>'}
    ${affectedRules(tag,proposed)}
    ${impactSummary(proposed)}
    ${protectedBeds?callout(countText(protectedBeds)+' individual bed settings for this tag stay in place.'):''}
    <h3>Default coverage by module</h3>${coverageRows(coverageByModule(next))}
    ${callout('Existing occupants stay in place. Any proposed batch will need a fresh review.')}`,
    button('close','Back')+button(removing ? 'delete-tag' : 'save-tag','Apply to demo','primary'));
}
function saveTag(remove) {
  const {title,tag}=editor,tags=s.tags.get(title);
  if(remove) tags.delete(tag);
  else tags.set(tag,BedTags.serialize(editor));
  editorFor(title,remove?undefined:tag);
  dialog.close();invalidate();render();toast('Bed tags updated for all matching titles.');
}
