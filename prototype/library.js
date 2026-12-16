/* One person tag, the location tag it matches, and the outcome of a mismatch. */
const bedChecks={
  site:['building','Requested facility','Search all facilities unless you choose one. Anyone moved to make space stays at their current facility.'],
  space:['bed','Open, verified bed','The bed must be in service and vacant when the move happens. An earlier move can free it.'],
  capacity:['board','Within module capacity','Count all occupants against the module limit. An unknown capacity needs staff review.']
};
function policyScope(r) {
  const scope=[];
  if(r.include?.length) scope.push('Only '+r.include.join(' or '));
  if(r.exclude?.length) scope.push('Except '+r.exclude.join(' or '));
  return scope.join(' · ');
}
const enemySentence=r=>'Listed enemies cannot share a '+r.level+'.';
const ruleTag=(label,side)=>`<span class="rule-tag ${side}">${escapeText(label)}</span>`;
const personTag=label=>ruleTag(label,'person-tag');
const placeTag=label=>ruleTag(label,'location-tag');
function tagPair(r) {
  if(r.kind==='sex') return ['Sex · '+r.sex,Demo.areas[Demo.housingTags[r.sex]]];
  if(r.kind==='class') return ['Security class','Module class range'];
  return [r.who?labelFor(r.who):null,r.tag];
}
function matchHeader() {
  return `<div class="match-grid match-header">
    <span>${icon('user',16)}Person tag</span><span></span><span>${icon('bed',16)}Bed tag</span>
    <span class="outcome-label">Action</span></div>`;
}
function tagOutcome(r) {
  if(r.avoid) return `<span class="avoid-outcome">${icon('ban',15)}Avoid</span>`;
  if(r.backups?.length) return `<span class="backup-outcome">
    <span>${icon('warn',14)}If full, warn and use</span>
    <span class="backup-tags">${r.backups.map(placeTag).join('<span>or</span>')}</span></span>`;
  return r.effect==='Warning'?`<span class="backup-outcome"><span>${icon('warn',14)}If full, warn and use</span><b>Any eligible bed</b></span>`:
    `<span class="stop-outcome">${icon('check',15)}Required</span>`;
}
function scopeTags(r) {
  const row=(label,tags)=>tags?.length?`<span>${label} ${tags.map(t=>placeTag(t)).join(' or ')}</span>`:'';
  const scope=row(r.reserved?'Backup only in':'Only in',r.include)+row('Except',r.exclude);
  return scope?`<span class="scope-tags">${scope}</span>`:'';
}
function matchLine(r,details=false) {
  const [who,where]=tagPair(r);
  const missing=text=>`<span class="empty-match">${text}</span>`;
  const status=details&&r.kind!=='sex'&&r.kind!=='class'&&coverageGap(s,r)?pill(icon('warn',14)+'Check coverage','amber'):'';
  return `<span class="match-grid match-line${r.avoid?' avoid-line':''}">
    <span>${who?personTag(who):missing('Choose a person tag')}</span>
    ${icon(r.avoid?'ban':'arrow',18)}
    <span>${where?placeTag(where):missing('Choose a bed tag')}</span>
    <span class="match-outcome">${tagOutcome(r)}</span>
    ${details?icon('next',16):''}
    ${scopeTags(r)}${status}
  </span>`;
}
function profileRules() {
  return [...Object.keys(Demo.housingTags).map(sex=>({kind:'sex',sex})),{kind:'class'}];
}
function coreRule(key) {
  if(Object.hasOwn(bedChecks,key)) {
    const [glyph,name,detail]=bedChecks[key];
    modal(name,`<div class="inline">${badge('feature',icon(glyph,22))}<p>${detail}</p></div>`,button('close','Done','primary'));
    return;
  }
  const rank=key==='class',rules=profileRules().filter(r=>rank?r.kind==='class':r.kind==='sex');
  const note=rank?'The person’s class must fall within the module’s range. For example, class 2 fits a module marked 1–3. A missing class needs staff review.':
    'The person’s recorded sex must match the module’s housing designation. An unconfirmed value needs staff review.';
  modal(rank?'Security class':'Sex & housing',`<section class="profile-rules">${matchHeader()}${rules.map(r=>matchLine(r)).join('')}
    <p>${note}</p><small>${icon('lock',14)} Always checked</small></section>`,button('close','Done','primary'));
}
function unassignedHazards() {
  const covered=new Set(Demo.rulesFor(s).map(r=>r.who));
  covered.add('K/S');
  return Object.keys({...Demo.hazards,...s.extraHazards}).filter(key=>!covered.has(key));
}
function viewUnassigned() {
  const query=$('#rule-filter').value;
  const tags=unassignedHazards().sort((a,b)=>labelFor(a).localeCompare(labelFor(b),undefined,{numeric:true}));
  modal('Tags without a rule',`<p>Select a person tag to set which beds to match or avoid.</p>
    ${tagSearchField('unused-search','unused-list','Search tags by name or code',true)}
    <div id="unused-list">${tags.map(key=>button('hazard-rule:'+key,personTag(labelFor(key))+icon('plus',15)+'Create rule','pick',
      tagAttributes(labelFor(key),key))).join('')}</div>
    <small class="tag-empty" hidden>No matching tags.</small>`,button('close','Done','primary'));
  const field=$('#unused-search');
  if(tags.some(key=>tagSearch(query)(tagTerms(labelFor(key),key)))) field.value=query;
  filterTagChoices(field);
}
function matchRow(r,action) {
  const terms=[...tagPair(r),r.kind==='class'?'security class rank classification range':'',
    r.kind==='sex'?'sex housing profile':r.reserved?'reserved':'',
    r.backups?.length?'backup '+r.backups.join(' '):r.effect==='Warning'?'backup any eligible bed':'',policyScope(r),r.avoid?'avoid block':Demo.fallback(r)!=='stop'?'warning':'block required',
    r.tag==='Protective custody'?'protected custody':'',
    r.who?tagTerms(labelFor(r.who),r.who):''].join(' ');
  return button(action,matchLine(r,true),'match-row '+(r.kind==='sex'||r.kind==='class'?'profile-row':'policy-row'),
    `data-find="${escapeText(terms.toLowerCase())}"`);
}
function keepSeparateCard(r,index) {
  const pending=s.people.filter(p=>Demo.enemyListStatus(s,p)).length;
  return `<section class="enemy-rule" data-find="keep-separate k/s ks enemy enemies separation apart pairs verify ${escapeText((r.level+' '+policyScope(r)).toLowerCase())}">
    <div class="between"><h2>${icon('apart',19)}Keep-separate</h2>${iconButton('review-rule:'+index,'edit','Review keep-separate rule')}</div>
    <div class="enemy-terms"><p>${enemySentence(r)}</p>${scopeTags(r)}</div>
    ${button('ks-open',icon('book',16)+'View '+countText(s.separationRecords.length)+' pairs'+icon('next',15),'secondary pairs-link')}
    ${pending?button('ks-open:pending',icon('warn',15)+countText(pending)+' to verify','textbutton verify-link'):''}
  </section>`;
}
function rulesView() {
  const rules=Demo.rulesFor(s),apart=rules.findIndex(r=>r.kind==='apart');
  const search=`<label class="rule-search">${icon('search',17)}<input type="search" aria-label="Find a rule" id="rule-filter" placeholder="Search rules"></label>`;
  // Show both directions of a bed policy together, with the requirement first.
  const paired=new Set(rules.filter(r=>r.avoid).map(r=>r.tag));
  const priority=r=>paired.has(r.tag)?0:r.reserved?2:1;
  const tagRows=rules.flatMap((r,i)=>r.kind==='apart'?[]:[{r,i}])
    .sort(({r:a},{r:b})=>priority(a)-priority(b)||(paired.has(a.tag)?
      a.tag.localeCompare(b.tag)||Number(!!a.avoid)-Number(!!b.avoid):0))
    .map(({r,i})=>matchRow(r,'review-rule:'+i)).join('');
  const unused=unassignedHazards();
  const basics=Object.entries(bedChecks).map(([key,[symbol,label]])=>
    button('core-rule:'+key,icon(symbol,17)+`<span>${label}</span>`+icon('next',15),'core-check',`data-find="${(key+' '+label).toLowerCase()}"`)).join('');
  const manage=button('rule',icon('plus',17)+'Create a rule','primary');
  return title('Rule library','',search+manage)+`
    <div class="library">
      <section class="match-list" aria-label="Tag rules">
        ${matchHeader()}
        ${profileRules().map(r=>matchRow(r,'core-rule:'+r.kind)).join('')}
        ${tagRows}
        ${unused.length?button('unused-hazards',icon('tag',16)+unused.length+(unused.length===1?' tag':' tags')+' without a rule'+icon('next',14),
          'textbutton unused-link','data-find="without a rule"'):''}
        <p id="no-rule" role="status" hidden>No matches. Try a person or bed tag.</p>
      </section>
      <aside class="other-checks">
        ${keepSeparateCard(rules[apart],apart)}
        <section class="bed-checks"><h2>Every move also needs</h2>${basics}</section>
      </aside>
    </div>`;
}
function filterRules(query) {
  const matches=tagSearch(query);
  for(const node of document.querySelectorAll('.library [data-find]'))
    node.hidden=!matches(node.dataset.find);
  const unused=$('.unused-link');
  if(unused?.hidden) unused.hidden=!unassignedHazards().some(key=>matches(tagTerms(labelFor(key),key)));
  $('.bed-checks').hidden=!document.querySelector('.core-check:not([hidden])');
  const otherHidden=$('.enemy-rule').hidden&&$('.bed-checks').hidden;
  const anyTags=!!document.querySelector('.match-list [data-find]:not([hidden])');
  $('.other-checks').hidden=otherHidden;
  $('.match-list').hidden=!anyTags&&!otherHidden;
  $('.match-list .match-header').hidden=!document.querySelector('.match-row:not([hidden])');
  $('#no-rule').hidden=anyTags||!otherHidden;
}
