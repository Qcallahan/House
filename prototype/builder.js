/* Compose a rule against a draft and preview changes before saving. */
const badge=(key,text)=>`<span class="bubble ${key}">${text||icon(key,23)}</span>`;
const labelFor=who=>who==='all'?'Everyone':Demo.hazardLabel(s,who);
const ruleName=r=>r.kind==='apart'?'Keep-separate':escapeText(r.tag);
const shortRule=r=>r.kind==='apart'?separationLabel(r):escapeText(labelFor(r.who))+' · '+
  (r.avoid?'Avoid':r.backups?.length?'If full, warn before using '+r.backups.map(escapeText).join(' or '):
    r.effect==='Warning'?'If full, warn before using another eligible bed':r.reserved?'Reserved':'Required');
function references(r) {
  return [...new Set([r.tag,...(r.backups||[]),...(r.include||[]),...(r.exclude||[])].filter(Boolean))];
}
// The example and coverage alert must agree when staff exclude a backup.
function coveredBackups(state,r) {
  if(!r.backups?.length) return [];
  const reserved=Demo.reservations(state);
  return r.backups.filter(tag=>state.beds.some(b=>{
    if(b.closed||b.unverified||!Demo.has(state,b,tag)||Demo.has(state,b,r.tag)||!Demo.inScope(state,b,r)) return false;
    return !r.reserved||reserved.every(other=>!Demo.has(state,b,other.tag)||r.backups.includes(other.tag));
  }));
}
function coverageGap(state,r) {
  const available=b=>!b.closed&&!b.unverified;
  const inArea=b=>available(b)&&Demo.inScope(state,b,r);
  if(!state.beds.some(inArea)) return 'No in-service bed is covered by this rule.';
  if(r.kind==='apart'||r.avoid) return '';
  if(!state.beds.some(b=>(r.reserved?available(b):inArea(b))&&Demo.has(state,b,r.tag)))
    return 'No in-service bed in scope has the preferred tag.';
  const covered=coveredBackups(state,r);
  const missing=(r.backups||[]).filter(t=>!covered.includes(t));
  return missing.length?'No matching backup beds for '+missing.map(escapeText).join(' or ')+'.':'';
}
function affectedRules(tag,proposed) {
  const uses=Demo.rulesFor(s).map((r,i)=>({r,i})).filter(({r})=>references(r).includes(tag));
  if(!uses.length) return '';
  const text=uses.length===1?'1 rule uses this tag':uses.length+' rules use this tag';
  const gap=proposed&&uses.some(({r})=>!coverageGap(s,r)&&coverageGap(proposed,r));
  const names=uses.map(({r,i})=>{
    const why=r.exclude?.includes(tag)?'Exception':r.include?.includes(tag)?'In scope':shortRule(r);
    return proposed?`<p>${ruleName(r)} · ${why}</p>`:
      button('review-rule:'+i,ruleName(r)+' · '+why+icon('next',14),'textbutton');
  }).join('');
  return `<details class="affected" ${gap?'open':''}><summary>${text}</summary>${names}
    ${gap?callout('This change leaves a rule without any matching in-service beds.','warn'):''}</details>`;
}
function choose(action,label,selected,graphic='',hint='') {
  return button(action,graphic+`<span class="copy"><b>${escapeText(label)}</b>${hint?`<small>${escapeText(hint)}</small>`:''}</span><span class="tick">${selected?icon('check',15):''}</span>`,
    'choice '+(selected?'picked':''),`aria-pressed="${!!selected}"`);
}
function segment(action,label,on) {
  return button(action,label,on?'on':'',`aria-pressed="${on}"`);
}
function inMap(b,r) {
  if(!Demo.inScope(s,b,r)) return false;
  if(r.avoid) return Demo.has(s,b,r.tag);
  if(!r.reserved) return true;
  if(Demo.has(s,b,r.tag)) return false;
  const owner=Demo.reservations(s).find(other=>Demo.has(s,b,other.tag));
  return owner?r.backups.includes(owner.tag):r.effect==='Warning'||r.backups.some(tag=>Demo.has(s,b,tag));
}
function scopeCount(r) {
  return s.beds.filter(b=>!b.closed&&!b.unverified&&inMap(b,r)).length;
}
const coverageLabel=r=>r.avoid?'beds to avoid':r.reserved?'backup beds':'beds covered';
function scopeMap(r) {
  const counts=Demo.facilities.map(()=>({matched:0,total:0}));
  for(const b of s.beds) {
    if(b.closed||b.unverified) continue;
    counts[b.site].total++;
    if(inMap(b,r)) counts[b.site].matched++;
  }
  const sample=counts.map(({matched,total},i)=>`<span class="map-module ${!matched?'outside':matched<total?'some':''}"
    title="${matched} of ${total} beds">${icon(!matched?'ban':matched===total?'check':'board',14)}${Demo.facilities[i]} ${matched}</span>`).join('');
  const total=counts.reduce((sum,item)=>sum+item.matched,0);
  return `<div class="scope-map"><b>${countText(total)} ${coverageLabel(r)}</b><div>${sample}</div>
    <small>${icon('check',13)} All ${icon('board',13)} Some ${icon('ban',13)} None</small></div>`;
}
function twoRooms(together) {
  const rooms = `<span class="mini-room">${icon('user',20)}</span><span class="mini-room">${icon('user',20)}</span>`;
  return `<span class="rooms ${together?'together':''}">${rooms}</span>`;
}
function fallbackExample(r) {
  const preferred=scenario===0;
  const covered=coveredBackups(s,r);
  const possible=r.backups.length?covered.length>0:r.effect==='Warning'&&scopeCount(r)>0;
  const backup=scenario===1&&possible;
  const options=r.backups.length?covered.map(escapeText).join(' or '):'Any eligible bed';
  const answer=preferred?escapeText(r.tag):backup?options+' · Warning':'Stop for review';
  const tiles=open=>`<span class="test-beds">${[0,1,2].map(i=>`<i class="${open&&i===2?'free':''}">${icon(open&&i===2?'bed':'user',17)}</i>`).join('')}</span>`;
  return `<div class="trial"><div class="segmented fit">${['Space open','First choice full',...(possible?['All full']:[])].map((label,i)=>segment('wizard-scenario:'+i,label,i===scenario)).join('')}</div>
    <div class="trial-row"><span>${escapeText(r.tag)}${tiles(preferred)}</span>
      ${possible?`<span>${options}${tiles(scenario!==2)}</span>`:''}
      ${icon('arrow',20)}${pill(icon(preferred?'check':backup?'warn':'ban',16)+answer,preferred?'teal':backup?'amber':'blocked')}</div></div>`;
}
function draftState() {
  const copy={...s,policies:[...s.policies],rules:[...s.rules]};
  const target=editing<0?ruleIndex():editing;
  if(target<0) copy.rules.push(draft);
  else if(target<copy.policies.length) copy.policies[target]=draft;
  else copy.rules[target-copy.policies.length]=draft;
  return copy;
}
function runTrial() {
  trialResult=Demo.propose(draftState());
}
function trialSummary() {
  if(!s.stage.length) return '';
  if(!trialResult) return button('wizard-try',icon('plan',17)+'Try on the current batch','textbutton run-trial');
  const {issues,steps}=trialResult;
  let body;
  if(issues) body=issues.map(({name,details})=>callout(`<b>${escapeText(name)}</b><br>${escapeText(details)}`,'warn')).join('');
  else {
    const warnings=steps.filter(x=>x.warnings.length);
    body=callout(`${steps.length} proposed moves · ${warnings.length} with warnings`,warnings.length?'warn':'check')+
      warnings.map(x=>`<p>${escapeText(s.ids[x.id].name)} · ${x.warnings.map(escapeText).join(' ')}</p>`).join('')+
      `<details><summary>View trial moves</summary>${summary(steps)}</details>`;
  }
  return `<div id="trial-result"><h3>Trial only · No changes made</h3>${body}</div>`;
}

let draft,editing,reading,reviewing,choosing,limitsOpen,scenario,showExample,trialResult,restoreAdSep;
function loadDraft(rule) {
  draft={effect:'Block',include:[],exclude:[],backups:[],...structuredClone(rule)};
  limitsOpen=false;
  restoreAdSep=false;
  scenario=0;showExample=false;trialResult=null;
}
function beginRule(index=-1,who=null) {
  editing=index;
  reading=reviewing=index>=0;
  loadDraft(reading?Demo.rulesFor(s)[index]:Demo.reservations(s).find(r=>r.who===who)||Demo.newTagRule(who));
  choosing=reading||draft.tag?null:who?'bed':'person';
  drawRule();
}
function ruleIndex() {
  return Demo.rulesFor(s).findIndex(r=>r.kind===draft.kind&&(
    r.kind==='apart'||(r.who===draft.who&&r.tag===draft.tag)));
}
function rulePreview(r) {
  if(r.kind==='apart') return `<div class="apart-preview"><b>${enemySentence(r)}</b>${scopeTags(r)}</div>`;
  if(!r.who) return '';
  return `<div class="tag-preview" aria-live="polite">${matchHeader()}${matchLine(r)}</div>`;
}
function catalog(key) {
  const person=key==='person',backups=key==='backups',multi=isMulti();
  const pinned=person?['access','tier','lower','medical','a','b','worker','pc']:
    multi?['Group A','Group B','General population','Protective custody','Worker housing','Ad-sep']:
    ['Wheelchair accessible','Tier jumper safe','Lower level','Lower bunk','Single bed','Upper bunk'];
  const items=person?[...Object.keys(Demo.hazards).filter(k=>k!=='K/S'),...Object.keys(s.extraHazards),'all']:allTags();
  const sorted=[...new Set([...pinned,...items])].filter(v=>items.includes(v)&&(!backups||v!==draft.tag));
  const choices=sorted.map(v=>{
    const action=person?'wizard-who:'+v:(multi?'wizard-option:':'wizard-feature:')+items.indexOf(v);
    const on=person?v===draft.who:multi?selection.has(v):v===draft.tag;
    const label=person?labelFor(v):v;
    return button(action,(on?icon('check',15):'')+escapeText(label),'choice'+(on?' picked':''),
      `aria-pressed="${on}" ${tagAttributes(label,person?v:null)}`);
  }).join('');
  const hint=person?'Find a person tag':backups?'Find a backup tag':'Find a bed tag';
  return `<div class="tag-picker ${person?'people-picker':''}">
    ${tagSearchField('choice-search','rule-choices',hint)}
    <div class="choice-grid choice-catalog" id="rule-choices">${choices}</div>
    <small id="choice-empty" class="tag-empty" hidden>No matching tags.</small></div>`;
}
function scopeEditor() {
  const reserved=draft.reserved;
  if(reserved&&Demo.fallback(draft)==='stop') return '';
  const title=reserved?'Limit backup beds':'Add limits or exceptions';
  const other={...draft,exclude:draft.exclude.filter(t=>t!==Demo.adSep)};
  const chosen=other.include.length||other.exclude.length;
  const summary=button('wizard-limits',icon(limitsOpen?'down':'next',16)+(chosen?(reserved?'Backup limits':'Limits and exceptions'):title),
    'textbutton limit-toggle',`aria-expanded="${limitsOpen}"`);
  const contradiction=draft.avoid&&draft.exclude.includes(draft.tag);
  const conflict=contradiction?callout('The bed tag to avoid is also an exception. Remove it from the exceptions.','warn'):'';
  if(!limitsOpen) {
    const checked=draft.exclude.includes(Demo.adSep);
    const toggle=draft.tag===Demo.adSep?'':`<label class="adsep-option"><input type="checkbox" data-act="wizard-adsep" ${checked?'checked':''}>${reserved?'No backups in Ad-sep':'Except in Ad-sep'}</label>`;
    return `<div class="rule-limits"><div class="scope-actions">${toggle}${summary}</div>${scopeTags(other)}${conflict}</div>`;
  }
  const field=(key,label)=>button('wizard-choose:'+key,`<span>${label}</span>
    <span>${draft[key].map(placeTag).join(' or ')||'<span class="empty-match">'+(key==='include'?'All beds':'None')+'</span>'}</span>
    ${icon('next',15)}`,'limit-field');
  const count=scopeCount(draft);
  const detail=count||draft.avoid?`<small>${countText(count)} ${coverageLabel(draft)}</small>`:
    callout('No eligible beds match these limits. Change a tag or exception.','warn');
  return `<section class="rule-limits">${summary}
    <div class="limit-box">
      ${field('include',reserved?'Allow backups in':'Apply only in')}
      ${field('exclude','Except in')}
    </div>
    ${draft.kind==='apart'?'<small>Both locations must qualify for an exception.</small>':''}
    ${conflict||detail}
  </section>`;
}
function tagFields() {
  const mode=editing>=0&&draft.reserved?'':`<div class="segmented rule-mode" role="group" aria-label="Bed tag action">
    ${segment('wizard-mode:match',icon('arrow',16)+'Match',!draft.avoid)}
    ${segment('wizard-mode:avoid',icon('ban',16)+'Avoid',!!draft.avoid)}
  </div>`;
  const field=(key,name,value,makeTag,placeholder)=>{
    const locked=editing>=0&&draft.reserved;
    const content=`<span>${name}</span><span>${value?makeTag(value):placeholder}${locked?'':icon('down',15)}</span>`;
    return button('wizard-choose:'+key,content,'tag-field '+key+(choosing===key?' choosing':''),locked||key==='bed'&&!draft.who?'disabled':'');
  };
  return `${mode}<div class="tag-fields${draft.avoid?' avoid-line':''}">
    ${field('person','Person tag',draft.who&&labelFor(draft.who),personTag,'Choose a tag')}
    ${icon(draft.avoid?'ban':'arrow',18)}
    ${field('bed',draft.avoid?'Bed tag to avoid':'Preferred bed tag',draft.tag,placeTag,'Choose a tag')}
  </div>`;
}
function fallbackOptions() {
  const mode=Demo.fallback(draft);
  const row=(key,text)=>{
    const active=mode===key;
    const notes=key!=='stop'?`<span class="fallback-warn">${icon('warn',14)}Warning</span>`:'';
    const tags=key==='tags'&&draft.backups.length?`<span class="fallback-picks">${draft.backups.map(placeTag).join(' or ')}</span>`:'';
    return button('wizard-fallback:'+key,`<span class="radio-mark"></span>
      <span>${text}${tags}</span>${notes}${key==='tags'?icon('next',15):''}`,
      'fallback-choice'+(active?' active':''),`aria-pressed="${active}"`);
  };
  return `<section class="fallback-options"><h3>If no matching bed is open</h3>
    ${row('stop','Stop for review')}
    ${row('any','Use any eligible bed')}
    ${row('tags','Choose backup tags')}
    ${mode==='any'?'<small>All other rules and bed reservations still apply.</small>':''}
  </section>`;
}
function bedTagSources(rule,which) {
  const tag=which==='tag'?rule.tag:rule.backups[which];
  if(!tag) return '';
  const matches=s.beds.filter(b=>Demo.has(s,b,tag));
  const types=[...s.tags].flatMap(([title,tags],i)=>{
    if(!tags.has(tag)) return [];
    const grant=tags.get(tag);
    const count=matches.filter(b=>b.title===title&&BedTags.covers(grant,b)).length;
    const scope=grant===null?'All beds':grant.beds?'Selected beds':'Selected cells';
    return [button('rule-grant:'+i+'|'+which,`<span>${escapeText(title)}<small>${scope} · ${countText(count)} ${count===1?'bed':'beds'}</small></span>${icon('next',16)}`,'pick')];
  });
  const direct=matches.some(b=>!s.bedOverrides.get(b.bedKey)?.has(tag)&&(b.floorTags.includes(tag)||b.bedTags.includes(tag)));
  const exceptions=s.beds.filter(b=>s.bedOverrides.get(b.bedKey)?.has(tag));
  const label=which==='tag'?'Bed tag':'Backup';
  return `<details class="coverage-peek grant-links"><summary>${label} · ${escapeText(tag)} · ${countText(matches.length)} ${matches.length===1?'bed':'beds'}</summary>
    ${direct?'<p>Some beds get this tag from their floor or bed label.</p>':''}
    ${types.length?'<small>Module types that give beds this tag</small>'+types.join(''):direct||exceptions.length?'':'<p>No module type gives beds this tag.</p>'}
    ${exceptions.length?bedExceptions(exceptions,false,tag):''}
  </details>`;
}

function avoidExplanation(r) {
  const reserved=Demo.reservations(s).some(rule=>rule.tag===r.tag);
  return 'Block these beds, even as backups.'+(reserved&&policyScope(r)?' Exceptions leave the reservation in place.':'');
}
function reviewContent() {
  const r=draft,apart=r.kind==='apart',gap=coverageGap(s,r);
  const mode=Demo.fallback(r);
  const outcome=apart?'Applies to all '+countText(s.separationRecords.length)+' enemy pairs. Both locations must qualify for an exception.':
    r.avoid?avoidExplanation(r):
    mode==='any'?'If no preferred bed is open, staff must acknowledge a warning. All other rules still apply.':
    mode==='tags'?'Use a backup only if no preferred bed is open. Staff must acknowledge the warning.':
    r.reserved?'These beds are reserved for people with this tag or an approved backup.':'Block the placement if the bed tag is missing.';
  const sources=reading&&!apart?bedTagSources(r,'tag')+r.backups.map((_,i)=>bedTagSources(r,i)).join(''):'';
  const example=!apart&&(r.reserved||mode!=='stop')?
    button('wizard-example',icon(showExample?'down':'next',15)+'Try an example','textbutton example-toggle',`aria-expanded="${showExample}"`)+(showExample?fallbackExample(r):''):'';
  const count=apart||r.avoid||policyScope(r)?scopeCount(r):null;
  const coverage=r.avoid&&count===0?'<p class="rule-outcome">No beds in scope currently have this tag.</p>':
    count!==null?`<details class="coverage-peek"><summary>${countText(count)} ${coverageLabel(r)} · See facilities</summary>${scopeMap(r)}</details>`:'';
  return `${rulePreview(r)}
    ${reading||apart||r.avoid?`<p class="rule-outcome">${outcome}</p>`:''}
    ${gap?callout(gap,'warn'):''}
    ${!reading?impactSummary(draftState()):''}
    ${sources}${coverage}${example}
    ${reading?apart?button('ks-open',icon('book',16)+'View enemy lists','textbutton'):'' :trialSummary()}`;
}

let selection;
const isMulti=()=>['include','exclude','backups'].includes(choosing);
function startSelection(key) {
  choosing=key;
  selection=new Set(draft[key]);
}
function applySelection() {
  if(choosing==='backups') {
    if(!selection.size) return;
    if(draft.reserved&&Demo.fallback(draft)==='stop') draft.exclude=[Demo.adSep];
    if(selection.has(Demo.adSep)) draft.exclude=draft.exclude.filter(t=>t!==Demo.adSep);
    draft.effect='Block';
  } else {
    const other=choosing==='include'?'exclude':'include';
    draft[other]=draft[other].filter(tag=>!selection.has(tag));
    limitsOpen=true;
  }
  draft[choosing]=[...selection];
  choosing=null;
}
function selectionTitle() {
  if(choosing==='backups') return 'Choose backup tags';
  if(choosing==='include') return draft.reserved?'Allow backups only in':'Apply the rule only in';
  return draft.reserved?'Exclude these beds from backups':'Exclude these beds from the rule';
}
function selectionBody() {
  const help=choosing==='backups'?'Select one or more tags. A bed only needs one of them.':
    choosing==='include'?'Choose any tags that qualify. Leave empty for all beds.':'A bed with any selected tag is excluded.';
  return `<p class="pick-hint">${help}</p><div id="rule-picked" class="tag-options" aria-label="Selected tags" role="group">${pickedTags()}</div>${catalog(choosing)}`;
}
function pickedTags() {
  const tags=allTags();
  return [...selection].map(t=>button('wizard-unpick:'+tags.indexOf(t),escapeText(t)+icon('x',14),'pill teal',
    `aria-label="Remove ${escapeText(t)}"`)).join('');
}
function editorContent() {
  const r=draft;
  if(isMulti()) return selectionBody();
  if(r.kind==='apart') return `<h3>Keep listed enemies in</h3><div class="pick-kind">
    ${choose('wizard-level:module','Different modules',r.level==='module',twoRooms(false))}
    ${choose('wizard-level:cell','Different cells',r.level==='cell',twoRooms(true))}</div>${scopeEditor()}`;
  if(choosing) return tagFields()+catalog(choosing);
  const action=r.avoid?`<p class="avoid-note">${avoidExplanation(r)}</p>`:fallbackOptions();
  if(conflictingRule()) {
    const index=ruleIndex(),other=Demo.rulesFor(s)[index];
    return tagFields()+callout(`These tags already have a ${other.avoid?'rule to avoid this bed':'matching rule'}. ${button('review-rule:'+index,'View rule'+icon('next',14),'textbutton')}`,'warn');
  }
  return tagFields()+action+scopeEditor();
}
function conflictingRule() {
  const i=ruleIndex();
  return i>=0&&(editing>=0?editing!==i:!!Demo.rulesFor(s)[i].avoid!==!!draft.avoid);
}
function canReview() {
  if(choosing||!(draft.tag||draft.level)||conflictingRule()) return false;
  if(!draft.include.length&&!draft.exclude.length) return true;
  if(draft.avoid) return !draft.exclude.includes(draft.tag)&&s.beds.some(b=>!b.closed&&!b.unverified&&Demo.inScope(s,b,draft));
  return scopeCount(draft)>0;
}
function drawRule(restore) {
  const multi=isMulti(),saved=editing>=0||ruleIndex()>=0&&!conflictingRule();
  const title=multi?selectionTitle():reading?draft.kind==='apart'?'Keep-separate':'Tag rule':
    reviewing?'Review rule':editing>=0?'Edit rule':saved?'Update existing rule':'Create a rule';
  const back=button('wizard-back',icon('back',15)+'Back','textbutton');
  const cancel=button('close','Cancel','textbutton');
  let controls;
  if(reading) controls=(editing>=s.policies.length?button('remove-rule:'+editing,'Delete','textbutton red'):'')+
    button('close','Close','textbutton')+button('wizard-edit',icon('edit',17)+'Edit rule','primary');
  else if(reviewing) controls=back+button('save-rule',saved?'Save changes':'Save rule','primary');
  else if(multi) controls=back+button('wizard-done',selection.size?'Done · '+selection.size:'Done','primary',!selection.size&&choosing==='backups'?'disabled':'');
  else if(choosing) controls=draft.tag||choosing==='bed'?back:cancel;
  else controls=cancel+button('wizard-next','Review rule'+icon('arrow',16),'primary',canReview()?'':'disabled');
  const scroll=dialog.scrollTop;
  const html=reviewing?reviewContent():editorContent();
  modal(title,`<section class="compose${reviewing?' rule-review':''}"><div class="rule-question">${html}</div></section>`,controls);
  if($('#choice-search')) filterTagChoices($('#choice-search'));
  if(restore) {
    dialog.scrollTop=scroll;
    const node=dialog.querySelector('[data-act="'+restore+'"]');
    node?.focus({preventScroll:true});
    const region=limitsOpen&&node?.closest('.rule-limits')||showExample&&node?.closest('.example-toggle')&&dialog.querySelector('.trial')||node;
    region?.scrollIntoView({block:'nearest'});
  }
}
function ruleAction(action,arg,btn) {
  if(action==='wizard-unpick') {
    dialog.querySelector('[data-act="wizard-option:'+arg+'"]').click();
    $('#choice-search').focus({preventScroll:true});
    return;
  }
  if(action==='wizard-option') {
    // Keep focus, filter text and list position while selecting several tags.
    const tag=allTags()[+arg];
    if(!selection.delete(tag)) selection.add(tag);
    const on=selection.has(tag);
    btn.classList.toggle('picked',on);
    btn.setAttribute('aria-pressed',String(on));
    btn.innerHTML=(on?icon('check',15):'')+escapeText(tag);
    $('#rule-picked').innerHTML=pickedTags();
    const done=dialog.querySelector('[data-act="wizard-done"]');
    done.disabled=!selection.size&&choosing==='backups';
    done.textContent=selection.size?'Done · '+selection.size:'Done';
    return;
  }
  if(!['wizard-scenario','wizard-example','wizard-try'].includes(action)) trialResult=null;
  let restore=null;
  switch(action) {
    case 'wizard-try':runTrial();drawRule();$('#trial-result')?.scrollIntoView({block:'center'});return;
    case 'wizard-edit':reading=reviewing=false;showExample=false;break;
    case 'wizard-example':showExample=!showExample;restore=action;break;
    case 'wizard-scenario':scenario=+arg;restore=action+':'+arg;break;
    case 'wizard-choose':
      if(arg==='include'||arg==='exclude') startSelection(arg);
      else choosing=arg;
      break;
    case 'wizard-mode':{
      if(editing>=0&&draft.reserved) return;
      const avoid=arg==='avoid';
      if(avoid===!!draft.avoid) return;
      const existing=!avoid&&editing<0&&Demo.reservations(s).find(r=>r.who===draft.who);
      if(existing||draft.reserved) {
        loadDraft(existing||Demo.newTagRule(draft.who,avoid));
        choosing=draft.tag?null:'bed';
      } else {
        draft.avoid=avoid;
        draft.effect='Block';
        draft.backups=[];
        const match=ruleIndex();
        if(editing<0&&match>=0&&!conflictingRule()) loadDraft(Demo.rulesFor(s)[match]);
      }
      restore=action+':'+arg;break;
    }
    case 'wizard-adsep':
      if(btn.checked) {
        draft.include=draft.include.filter(t=>t!==Demo.adSep);
        draft.exclude.push(Demo.adSep);
      } else draft.exclude=draft.exclude.filter(t=>t!==Demo.adSep);
      restore=action;break;
    case 'wizard-who':
      if(draft.who!==arg) {
        if(editing<0) loadDraft(!draft.avoid&&Demo.reservations(s).find(r=>r.who===arg)||Demo.newTagRule(arg,!!draft.avoid));
        else draft.who=arg;
      }
      choosing=draft.tag?null:'bed';
      break;
    case 'wizard-feature':{
      const tag=allTags()[+arg];
      if(draft.tag!==tag) {
        if(editing<0&&ruleIndex()>=0) loadDraft(Demo.newTagRule(draft.who,!!draft.avoid));
        // Selecting Ad-sep itself suspends its default exception. Preserve the
        // user's prior choice if they switch back to a different bed tag.
        if(tag===Demo.adSep) {
          restoreAdSep=draft.exclude.includes(Demo.adSep);
          draft.exclude=draft.exclude.filter(t=>t!==Demo.adSep);
        } else if(draft.tag===Demo.adSep&&restoreAdSep&&!draft.include.includes(Demo.adSep)&&!draft.exclude.includes(Demo.adSep)) {
          draft.exclude.push(Demo.adSep);
        }
        draft.tag=tag;
        draft.backups=draft.backups.filter(t=>t!==tag);
        const match=ruleIndex();
        if(editing<0&&match>=0&&!conflictingRule()) loadDraft(Demo.rulesFor(s)[match]);
      }
      choosing=null;break;
    }
    case 'wizard-level':draft.level=arg;restore=action+':'+arg;break;
    case 'wizard-fallback':
      if(arg==='tags') {startSelection('backups');break;}
      if(draft.reserved&&arg==='any'&&Demo.fallback(draft)==='stop') draft.exclude=[Demo.adSep];
      draft.effect=arg==='any'?'Warning':'Block';
      draft.backups=[];
      if(draft.reserved&&arg==='stop') {draft.include=[];draft.exclude=[];limitsOpen=false;}
      restore=action+':'+arg;break;
    case 'wizard-limits':limitsOpen=!limitsOpen;restore=action;break;
    case 'wizard-done':
      restore=choosing==='backups'?'wizard-fallback:tags':'wizard-choose:'+choosing;
      applySelection();break;
    case 'wizard-back':
      if(reviewing) {reviewing=false;showExample=false;}
      else if(choosing==='bed'&&!draft.tag) choosing='person';
      else choosing=null;
      break;
    case 'wizard-next':
      if(!canReview()) return;
      reviewing=true;scenario=0;showExample=false;break;
  }
  drawRule(restore);
}
function saveRule() {
  if(reading||!reviewing||!canReview()) return;
  const target=editing<0?ruleIndex():editing;
  if (target<0) s.rules.push(draft);
  else if (target<s.policies.length) s.policies[target]=draft;
  else s.rules[target-s.policies.length]=draft;
  invalidate(); go('rules');
  if (!SampleHousing.policy && draft.reserved && draft.who==='a' && Demo.fallback(draft)!=='stop' && s.examples.slice(5,7).every(id=>!current(id)&&!deferred(id))) {
    modal('Rule saved',`<div class="try-group"><div class="inline">${badge('a','A')}<b>2 arrivals</b>${icon('arrow')}${badge('a',icon('bed'))}<b>1 Group A space</b></div>
      <p>Add Alex and Rory to the planner to try the backup.</p></div>`,button('close','Done')+button('try-group','Try these arrivals'+icon('arrow'),'primary'));
  } else toast('Rule saved. The next plan will use it.');
}
function tryGroup() {
  for(const id of s.examples.slice(5,7)) {
    if(!staged(id)) s.stage.push({id,site:initialDestination(id)});
  }
  invalidate(); result=Demo.propose(s);go('plan');
}
