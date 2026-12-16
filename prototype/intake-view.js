/* Keep edits in a draft until the final action, including unsaved hazard tags. */
let intakeDraft;
function startIntake(id) {
  const p=s.ids[id], picking=dialog.open&&!!$('#matches');
  intakeDraft={
    id,name:p?.name||'',race:p&&p.profile.race!=='Not recorded'?p.profile.race:'',
    sex:p?.profile.sex||'',rank:p?.rank||null,site:p?Number($('#target').value):Demo.anySite,
    external:Intake.externalLinks(s,id),hazards:new Set(p?.hazards),separate:new Set(p?.separate),custom:{},
    picker:picking?{query:$('#find').value,scope:batchScope,choices:batchChoice}:null
  };
  if(intakeDraft.external.length) intakeDraft.hazards.add('K/S');
  intakeDetails();
}
function intakeBack() {
  const {picker:from,id}=intakeDraft;
  intakeDraft=null;
  if(from) {
    if(from.choices) {batchChoice=from.choices;backToPicker();}
    else picker(true);
    $('#find').value=from.query;
    filterPicker(from.scope);
  } else if(id) stageDialog(id);
  else dialog.close();
}
function intakeStep(step) {
  return `<div class="step-progress" aria-hidden="true"><i class="active"></i><i class="${step===2?'active':''}"></i></div>`;
}
function intakeDetails() {
  const d=intakeDraft;
  const options=(key,values)=>values.map(v=>segment('intake-'+key+':'+v,v,d[key]===v)).join('');
  modal((d.id?'Edit intake':'New intake')+' · 1 of 2',`<section class="wizard"><div class="intake-form">
    ${intakeStep(1)}<h2>Who’s arriving?</h2>
    <div class="intake-fields">
      <label class="field">Full name<input id="intake-name" type="text" value="${escapeText(d.name)}" autofocus autocomplete="off" required maxlength="60" placeholder="Enter a fictional name"></label>
      <div class="field">Destination${siteSelect(d.site,'intake-site','Destination facility')}</div>
    </div>
    <div class="field">Security class<div role="group" aria-label="Security class" class="segmented intake-rank">${options('rank',Intake.ranks)}</div></div>
    <div class="field">Sex<div role="group" aria-label="Sex" class="segmented intake-sex">${options('sex',Intake.sexes)}</div></div>
    <label class="field">Race (optional) · Profile only<input id="intake-race" type="text" value="${escapeText(d.race)}" autocomplete="off" maxlength="40" placeholder="Not recorded"></label>
    <p class="intake-help" id="intake-hint" role="status"></p>
    <small class="intake-tip">${icon('info',16)}Use fictional details. Resetting or refreshing clears this demo.</small>
  </div></section>`,
    button('intake-back',d.id||d.picker?icon('back',15)+'Back':'Cancel','textbutton')+button('intake-next','Choose tags'+icon('arrow',16),'primary'));
  intakeHint();
}
function intakeHint() {
  const d=intakeDraft;
  $('#intake-hint').textContent=d.sex==='Unconfirmed'?'Placement will wait for staff to confirm sex.':'';
}
function intakeNext() {
  const d=intakeDraft, name=$('#intake-name');
  d.name=Intake.clean(name.value);
  d.race=Intake.clean($('#intake-race').value);
  d.site=Number($('#intake-site').value);
  if(!d.name) {name.setCustomValidity('Enter a name.');name.reportValidity();return;}
  if(!d.rank||!d.sex) {
    $('#intake-hint').textContent=!d.rank?'Choose a security class.':'Choose a sex or select Unconfirmed.';
    $('.intake-'+(!d.rank?'rank':'sex')+' button').focus();
    return;
  }
  intakeTags();
}
function intakeCatalog() {return {...Demo.hazards,...s.extraHazards,...intakeDraft.custom};}
function intakeTags() {
  const d=intakeDraft;
  const action=d.id?'Save changes':d.picker?.choices?'Create & select':'Create & stage';
  modal((d.id?'Edit intake':'New intake')+' · 2 of 2',`<section class="wizard"><div class="intake-form">
    ${intakeStep(2)}
    <div class="intake-person"><span class="avatar">${initials(d)}</span><div><h2>Tags for ${escapeText(d.name)}</h2>
      <small>${Demo.siteLabel(d.site)} · Class ${d.rank} · ${d.sex}${d.race?' · '+escapeText(d.race):''}</small></div>
      <span class="pill teal" id="intake-total" role="status"></span></div>
    <div id="intake-picked"></div>
    ${tagSearchField('intake-tag-search','intake-tags','Search tags by name or code',true)}
    <div id="intake-tags" role="group" aria-label="Person tags"></div>
    <small class="tag-empty" hidden>No matching tags. Try another name or code.</small>
    <div id="intake-separation"></div>
    <details class="new-hazard" ${d.pendingTag?'open':''}><summary>Add a new hazard tag</summary>
      <div class="inline"><input type="text" maxlength="40" autocomplete="off" id="hazard-name" value="${escapeText(d.pendingTag||'')}" aria-label="New hazard tag" placeholder="Hazard name">${button('intake-custom','Add tag')}</div>
      <small>New tags appear on the profile. Create a rule to use one in placement checks.</small>
    </details>
    <p id="intake-error" role="alert"></p>
  </div></section>`,
    button('intake-details',icon('back',15)+'Back','textbutton')+
    (d.id||d.picker?.choices?'':button('intake-save:later','Save to intake','secondary'))+
    button('intake-save:stage',icon('check',16)+action,'primary'));
  buildIntakeTags(d.tagQuery);
  intakeSeparation();
  if(d.enemyQuery&&$('#intake-enemy')) {
    $('#intake-enemy').value=d.enemyQuery;
    intakeSearch($('#intake-enemy'));
  }
}
function buildIntakeTags(query='') {
  const input=$('#intake-tag-search'),catalog=intakeCatalog();
  input.value=query;
  const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
  const keys=Object.keys(catalog).sort((a,b)=>collator.compare(catalog[a],catalog[b]));
  $('#intake-tags').innerHTML=keys.map(key=>{
    const label=catalog[key]==='K/S'?'Enemy list':catalog[key],code=SampleHousing.hazardCodes[key];
    const short=code&&code!==label?`<small>${escapeText(code)}</small>`:'';
    const locked=key==='K/S'&&intakeDraft.external.length;
    return button('intake-tag:'+key,`<span class="tag-check"></span><span>${escapeText(label)}</span>${short}`,
      'intake-option',`${tagAttributes(label,key)} ${locked?'disabled':''}`);
  }).join('');
  paintIntakeTags();
  filterTagChoices(input);
}
function paintIntakeTags() {
  const {hazards,external}=intakeDraft,catalog=intakeCatalog();
  $('#intake-total').textContent=hazards.size+' selected';
  for(const option of $('#intake-tags').children) {
    const on=hazards.has(option.dataset.act.slice('intake-tag:'.length));
    if(option.getAttribute('aria-pressed')===String(on)) continue;
    option.setAttribute('aria-pressed',String(on));
    option.firstElementChild.innerHTML=icon(option.disabled?'lock':on?'check':'plus',14);
  }
  const chosen=[...hazards].map(key=>{
    const label=escapeText(catalog[key]);
    if(key==='K/S'&&external.length) return pill(icon('lock',14)+label,'teal');
    return button('intake-remove:'+key,label+icon('x',14),'pill teal',`aria-label="Remove ${label}"`);
  }).join('');
  const active=Demo.reservations(s).find(r=>hazards.has(r.who));
  $('#intake-picked').innerHTML=chosen?`<div class="tag-options" role="group" aria-label="Selected tags">${chosen}</div>
    ${active?`<small>Reserved beds · ${escapeText(active.tag)}${Demo.fallback(active)!=='stop'?' · Warn before using '+(active.backups?.length?active.backups.map(escapeText).join(' or '):'any eligible bed'):''}</small>`:''}`:'';
}
function intakeSeparation() {
  const {hazards,separate,external}=intakeDraft;
  $('#intake-separation').innerHTML=hazards.has('K/S')?`<div class="intake-enemies">
    <label for="intake-enemy">Enemy list</label>
    ${external.length?`<small>${icon('lock',14)} Linked through other keep-separate records</small>
      <div class="tag-options">${external.map(other=>pill(escapeText(s.ids[other]?.name||other),'purple')).join('')}</div>`:''}
    <div class="tag-options">${[...separate].map(id=>button('intake-unlink:'+id,
      escapeText(s.ids[id].name)+' · '+id+icon('x',14),'tag-choice',`aria-label="Remove ${escapeText(s.ids[id].name)} from list"`)).join('')}</div>
    <input type="search" autocomplete="off" aria-label="Search enemy list by name or ID" placeholder="Search by name or ID" id="intake-enemy">
    <div id="intake-results"></div>
    ${separate.size||external.length?'':'<small>You can save now. Placement will wait for a named person on this list.</small>'}</div>`:'';
}
function focusEnemy() {
  const field=$('#intake-enemy');
  field.focus({preventScroll:true});
  field.scrollIntoView({block:'center'});
}
function intakeSearch(input) {
  input.setCustomValidity('');
  const terms=input.value.toLowerCase().trim().split(/\s+/),d=intakeDraft;
  const rows=s.people.filter(p=>p.id!==d.id&&!d.separate.has(p.id)&&!d.external.includes(p.id)&&
    terms.every(word=>(p.name+' '+p.id).toLowerCase().includes(word))).slice(0,6);
  $('#intake-results').innerHTML=terms[0]?rows.map(p=>{
    const b=s.locations[current(p.id)];
    return button('intake-link:'+p.id,`<span><b>${escapeText(p.name)}</b><small>${p.id} · ${b?cellLabel(b):'Intake'}</small></span>${icon('plus',16)}`,'pick');
  }).join('')||'<small>No matching people.</small>':'';
}
function intakeCustom() {
  const input=$('#hazard-name'), value=Intake.clean(input.value), catalog=intakeCatalog();
  const duplicate=Object.values(catalog).some(t=>t.toLowerCase()===value.toLowerCase());
  if(!value||duplicate) {
    input.setCustomValidity(duplicate?'That tag is already listed above.':'Enter a hazard name.');
    input.reportValidity();return;
  }
  let i=1;
  while(catalog['custom'+i]) i++;
  intakeDraft.custom['custom'+i]=value;
  intakeDraft.hazards.add('custom'+i);
  input.value='';
  intakeDraft.pendingTag='';
  $('.new-hazard').open=false;
  buildIntakeTags();
  $('#intake-tag-search').focus();
  return true;
}
function saveIntake(mode) {
  const d=intakeDraft;
  if($('#intake-enemy')?.value.trim()) {
    const input=$('#intake-enemy');
    input.setCustomValidity('Choose a person from the list or clear the search.');
    input.reportValidity();return;
  }
  if($('#hazard-name').value.trim()) {
    $('.new-hazard').open=true;
    if(!intakeCustom()) return;
  }
  let p;
  try {p=Intake.save(s,{...d,separate:d.hazards.has('K/S')?d.separate:[]});}
  catch(error) {$('#intake-error').textContent=error.message;return;}
  const choices=d.picker?.choices;
  if(d.id) {
    invalidate();render();
    stageDialog(p.id,true);
  } else if(choices) {
    batchChoice=choices;
    batchChoice.set(p.id,p.site);
    backToPicker();
  } else if(mode==='later') {
    picker(true,false,p.name+' · '+p.id+' saved to intake');
    filterPicker('intake');
  } else {
    s.stage.push({id:p.id,site:p.site});
    invalidate();go('plan');
    toast(p.name+' · '+p.id+' added to the batch.');
  }
  intakeDraft=null;
}
function intakeAction(action,arg,btn) {
  const d=intakeDraft;
  switch(action) {
    case 'intake-new':startIntake();break;
    case 'intake-edit':startIntake(arg);break;
    case 'intake-back':intakeBack();break;
    case 'intake-next':intakeNext();break;
    case 'intake-details':
      d.pendingTag=$('#hazard-name').value;
      d.tagQuery=$('#intake-tag-search').value;
      d.enemyQuery=$('#intake-enemy')?.value;
      intakeDetails();break;
    case 'intake-rank':case 'intake-sex':
      d[action.slice(7)]=action==='intake-rank'?Number(arg):arg;
      for(const option of btn.parentNode.children) {
        option.classList.toggle('on',option===btn);
        option.setAttribute('aria-pressed',String(option===btn));
      }
      intakeHint();break;
    case 'intake-remove':case 'intake-tag':
      if(arg==='K/S'&&d.external.length) break;
      if(!d.hazards.delete(arg)) {
        const reservations=Demo.reservations(s);
        if(reservations.some(r=>r.who===arg)) {
          const previous=reservations.find(r=>d.hazards.has(r.who));
          if(previous) {
            d.hazards.delete(previous.who);
            toast(labelFor(arg)+' replaces '+labelFor(previous.who)+' because they require different reserved beds.');
          }
        }
        d.hazards.add(arg);
      }
      paintIntakeTags();
      if(arg==='K/S') intakeSeparation();
      if(arg==='K/S'&&d.hazards.has(arg)) focusEnemy();
      else if(action==='intake-remove') $('#intake-tag-search').focus({preventScroll:true});
      break;
    case 'intake-link':case 'intake-unlink':
      if(action==='intake-link') d.separate.add(arg);
      else d.separate.delete(arg);
      intakeSeparation();focusEnemy();break;
    case 'intake-custom':intakeCustom();break;
    case 'intake-save':saveIntake(arg);break;
  }
}
