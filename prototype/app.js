'use strict';
const $ = selector => document.querySelector(selector);
const dialog = $('#dialog');
const escapeText = value => String(value).replace(/[&<>"']/g, s => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[s]));
const paths = {
  moon:'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  pin:'M12 22C10 19 4 14 4 9a8 8 0 1 1 16 0c0 5-6 10-8 13z M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  home:'M3 10l9-7 9 7v11h-7v-7h-4v7H3z',
  group:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 20q1-11 16 0z M17 5q6 3 0 6 M18 15q4 1 4 5',
  people:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1 20c1-8 13-8 14 0 M16 5q7 3 0 6 M17 15q4 0 5 5',
  apart:'M2 12h7M6 8l-4 4 4 4M22 12h-7m3-4 4 4-4 4M12 3v18',
  feature:'M12 2l9 4v6q-1 7-9 10-8-3-9-10V6z M8 12l3 3 5-6',
  bed:'M3 5v15 M21 20v-7H3 M3 16h18 M7 9h2 M12 13V8h6q3 0 3 5',
  ban:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M5 5l14 14',
  eye:'M2 12Q12-3 22 12 12 27 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  board:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  plan:'M3 7h17l-4-4 M21 17H4l4 4 M20 7l-4 4 M4 17l4-4',
  trends:'M3 3v18h18 M6 15l5-6 4 3 6-8',
  tag:'M3 3h9l9 9-9 9-9-9z M8 8h.1',
  rules:'M5 5h15v16H5z M9 3h7v4H9z M9 12h7 M9 16h5',
  book:'M12 6Q6 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  reset:'M3 10a9 9 0 1 1 2 8 M3 4v6h6',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
  minus:'M5 12h14',
  plus:'M5 12h14 M12 5v14', arrow:'M4 12h16 M14 6l6 6-6 6',
  back:'M20 12H4 M10 6l-6 6 6 6', down:'M6 9l6 6 6-6', next:'M9 6l6 6-6 6',
  building:'M3 21h18 M5 21V4h10v17 M15 10h5v11 M9 8h2 M9 12h2 M9 16h2',
  x:'M6 6l12 12M6 18 18 6', check:'M4 12l5 5L20 6',
  access:'M12 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 12 4 M10 8l1 6h6l3 6 2-1 M11 10h5 M7 11a5.5 5.5 0 1 0 7 6',
  unlock:'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0 M12 14v3',
  lock:'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
  link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-3 3 M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l3-3',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v6 M12 7v.3',
  warn:'M12 3L1.5 21h21z M12 10v4 M12 17v.3',
  user:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M3 21c1-8 17-8 18 0',
  edit:'M4 16l13-13 4 4-13 13-5 1z M14 6l4 4',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
  send:'M3 11l18-8-7 18-3-7z M11 14L21 3'
};
const icon = (key, size = 18) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const button = (action, content, style = 'secondary', opts = '') =>
  `<button type="button" data-act="${action}" class="${style}" ${opts}>${content}</button>`;
const iconButton = (action, key, label) => button(action, icon(key), 'iconbutton', `aria-label="${escapeText(label)}" title="${escapeText(label)}"`);
const pill = (text, color = '') => `<span class="pill ${color}">${text}</span>`;
const title = (name, subtitle, tools = '') => `<div class="page-title"><div><h1>${name}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div><div class="actions">${tools}</div></div>`;
const callout = (text, kind = 'info') => `<div class="callout ${kind}">${icon(kind,20)}<div>${text}</div></div>`;
const vacancy = (c,occ=s.occupancy) => !c.closed&&!c.unverified&&!occ[c.id];
function availableStatus(c,occ=s.occupancy) {
  if (c.closed) return 'Closed';
  if (c.unverified) return 'Unverified';
  const m=s.units[c.unit];
  if (m.limit==null) return 'Check capacity';
  return Demo.moduleCount(s,c,occ)>=m.limit?'At capacity':'Available';
}
const current = id => Demo.current(s.occupancy, id);
const staged = id => s.stage.some(x => x.id === id);
const initialDestination = id => deferred(id)?.site ?? (current(id) ? Demo.anySite : s.ids[id].site);
function siteSelect(selected,id,label) {
  const options=[Demo.anySite,...Demo.facilities.keys()].map(value=>
    `<option value="${value}"${value===selected?' selected':''}>${Demo.siteLabel(value)}</option>`).join('');
  return `<label class="site">${icon('building')}<select aria-label="${escapeText(label)}" id="${id}">${options}</select>${icon('down',15)}</label>`;
}
const screens = {home:'Home',board:'Housing board',plan:'Move planner',rules:'Rule library',tag:'Bed tags',trends:'Trends',review:'Housing review'};
let s, page, site, moduleCode, result, skipped, receipt, editor, timer, names;
const cellLabel = b => Demo.facilities[b.site]+' '+b.module+'-'+b.label+' · Bed '+b.bed;
const locationPath = b => [Demo.facilities[b.site],Demo.postLabel(b.floor),'Module '+b.module,(b.dorm?'Dorm ':'Cell ')+b.label,'Bed '+b.bed].join(' › ');
let openOnly=false, recentUnits={}, focusNeed=null, boardMode='beds', ruleQuery='';
function resetStateForBoard() { names=true;openOnly=false;recentUnits={};focusNeed=null;boardMode='beds'; }
function reset() {
  s = Demo.create();trend=trendDefaults();intakeDraft=null;batchChoice=null;
  const initial=s.modules.find(m=>m.beds.length);
  site=initial.site;
  moduleCode=initial.uid;
  page = 'home'; resetStateForBoard();
  receipt = null;
  editor = null; titleQuery=''; ruleQuery='';
  invalidate();
}
function toast(message) {
  clearTimeout(timer);
  $('#notice').textContent = message;
  timer = setTimeout(() => $('#notice').textContent = '', 4200);
}
function modal(name, body, controls = '') {
  dialog.classList.toggle('explanation',body.includes('class="evidence"'));
  dialog.classList.toggle('comparing',body.includes('class="plan-compare"')||body.includes('class="bed-preview"'));
  dialog.classList.toggle('wide',body.includes('class="wizard"'));
  dialog.innerHTML = `<div class="modal-head"><h2 id="dialog-title">${name}</h2>${iconButton('close','x','Close')}</div><div class="modal-body">${body}</div>${controls ? `<div class="modal-foot">${controls}</div>` : ''}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  (dialog.querySelector('[autofocus]') || dialog.querySelector('button')).focus();
}
function sectionLinks() {
  const active=page==='review'?'board':page;
  const link=(key,label,symbol)=>button('page:'+key,icon(symbol,18)+label,'bar-link',
    key===active?`aria-current="${key===page?'page':'location'}"`:'');
  return `<nav class="bar-links" aria-label="Main">
    ${link('board','Browse','building')}${link('plan','Moves','plan')}
    ${link('trends','Trends','trends')}${link('rules','Rules','rules')}
    ${link('tag','Bed tags','tag')}
  </nav>`;
}
function textSizeControls() {
  return `<button type="button" class="size-toggle" popovertarget="text-size" title="Text size" aria-label="Text size"><span aria-hidden="true">Aa</span></button>
    <div popover id="text-size" role="group" aria-labelledby="size-label">
      <div class="between"><h2 id="size-label">Text size</h2>
        <button type="button" class="iconbutton" aria-label="Close text size" popovertarget="text-size" popovertargetaction="hide">${icon('x',20)}</button>
      </div>
      <div class="size-stepper">
        ${button('size:smaller',icon('minus',22),'secondary','aria-label="Decrease text size"')}
        <output aria-live="polite" aria-label="Current text size"></output>
        ${button('size:larger',icon('plus',22),'secondary','aria-label="Increase text size"')}
      </div>
      ${button('size:reset','Reset to 100%','textbutton')}
    </div>`;
}
function render(moveTop=false) {
  const isHome=page==='home';
  document.title=screens[page]+' · Housing demo';
  $('#app').innerHTML=`<header><div class="topline">
    ${button('page:home',`<svg viewBox="0 0 36 36" width="32" height="32" fill="none" aria-hidden="true">
      <path d="M4 14 18 4l14 10v17H21V20h-6v11H4Z" fill="#08786a"/><path d="M4 14 18 4l5 4L4 21Z" fill="#50b69f"/></svg><span>Housing</span>`,'brand','aria-label="Housing home" title="Home"')}
    ${isHome?'':sectionLinks()}
    <div class="header-actions">
      ${isHome?'':button('search',icon('search',17)+'Find<kbd aria-hidden="true">Ctrl K</kbd>','find-link','aria-label="Find a person or location" aria-keyshortcuts="Control+k Meta+k"')}
      ${textSizeControls()}
      ${button('theme',icon('moon',20)+icon('sun',20),'theme-toggle','aria-label="Night mode"')}
    </div>
    </div></header><main>${({home:homeView,board:boardView,plan:planView,tag:tagView,rules:rulesView,trends:trendsView,review:reviewView})[page]()}</main>`;
  theme.apply();
  textSize.apply();
  watchTrendChart();
  if(page==='tag') {
    filterTitles(titleQuery);
    const selected=$('.title-row.selected'), list=$('.title-list');
    if(selected&&!selected.hidden) list.scrollTop=selected.offsetTop-list.offsetTop;
    const rows=$('.individual-beds');
    const first=rows?.querySelector('.bed-pick-row:has(.some)')||rows?.querySelector('.bed-pick-row:has(.on)');
    if(first) rows.scrollTop=first.offsetTop-rows.firstElementChild.offsetTop;
  }
  if (moveTop) window.scrollTo(0,0);
}
// Store only a screen key and scroll position in browser navigation. The
// current board, review decisions, and search terms live in memory only.
function go(key,restore=false) {
  document.getElementById('destination')?.close();
  clearTimeout(timer);
  $('#notice').textContent='';
  dialog.close();
  if(!restore&&key!==page) {
    history.replaceState({screen:page,scroll:window.scrollY},'');
    history.pushState({screen:key,scroll:0},'');
  }
  // Keep the filtered library when inspecting a tag and coming straight back.
  if(page==='rules' && key==='tag') ruleQuery=$('#rule-filter').value;
  else if(page!=='tag'||(key!=='tag'&&key!=='rules')) ruleQuery='';
  page = key;
  render(!restore);
  if(page==='rules' && ruleQuery) {
    $('#rule-filter').value=ruleQuery;
    filterRules(ruleQuery);
  }
}
function homeView() {
  const moves=s.stage.length, held=s.deferred.length, issues=currentIssues().size;
  const rules=Demo.rulesFor(s).filter(r=>r.kind==='tag').length;
  const ruleInfo=countText(rules)+(rules===1?' tag rule':' tag rules')+' + K/S';
  const typeInfo=countText(s.tags.size)+(s.tags.size===1?' module type':' module types');
  const moveInfo=[moves&&moves+' staged',held&&held+' set aside'].filter(Boolean).join(' · ')||'Start a batch';
  const summaryReport=Trends.report(s,trend.key,trend.site,12,false,trend.rank);
  const opens=summaryReport.series.map(d=>d.free), max=Math.max(...opens,1);
  const line=opens.map((n,i)=>(i?'L':'M')+(8+15*i)+' '+(73-58*n/max)).join(' ');
  const m=s.units[moduleCode];
  const sample=m.beds.slice(0,12).map(b=>`<i class="${s.occupancy[b.id]?'taken':vacancy(b)?'free':'off'}"></i>`).join('');
  const faces=s.stage.slice(0,3).map(x=>`<span>${initials(s.ids[x.id])}</span>`).join('');
  const item=(page,graphic,heading,detail,art)=>button('page:'+page,`<span class="home-art" aria-hidden="true">${art}</span>
    <span class="home-caption"><b>${heading}</b><small>${detail}</small></span>${icon('next',18)}`,'entry '+graphic);
  return `<section class="desk"><h1><label for="lookup">Find a person or location</label></h1>
    <div class="lookup">${icon('search',22)}<input type="search" id="lookup" placeholder="Name, ID, location or hazard" autocomplete="off" aria-describedby="lookup-hint">
    <kbd>Ctrl K</kbd></div>
    ${findHelp('lookup')}
    <div id="lookup-results" class="lookup-results" data-mode="search"></div>
    <nav class="entry-points" aria-label="Main">
      ${item('board','browse-art','Browse housing',issues?countText(issues)+(issues===1?' person':' people')+' flagged':Demo.facilities.length+' facilities',sample?`<span class="home-map">${sample}</span>`:icon('building',40))}
      ${item('plan','move-art','Plan moves',moveInfo,`<span class="home-faces">${faces||icon('people',32)}${icon('plan',26)}</span>`)}
      ${item('trends','trend-art','Capacity trends',countText(summaryReport.now.free)+(trend.key.tags.length||trend.rank||trend.site!==-1?' matching spaces open':' open spaces'),`<svg viewBox="0 0 184 86" width="184" height="86">
        <path d="M8 15H173M8 44H173M8 73H173" stroke="var(--spark-grid)" stroke-dasharray="3 3"/>
        <path d="${line} L173 73H8Z" fill="#f6be65" opacity=".22"/>
        <path d="${line}" fill="none" stroke="var(--spark)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="173" cy="${73-58*opens.at(-1)/max}" r="5" fill="var(--spark)" stroke="var(--surface)" stroke-width="2"/></svg>`)}
      ${item('rules','rules-art','Rule library',ruleInfo,`<svg width="146" height="106" viewBox="0 0 146 106" fill="none">
        <rect x="30" y="12" width="86" height="90" rx="10" fill="currentColor" opacity=".18" transform="rotate(-8 73 57)"/>
        <rect x="30" y="10" width="86" height="90" rx="10" fill="var(--surface)"/>
        <rect x="52" y="4" width="42" height="13" rx="5" fill="currentColor"/>
        <g stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="m45 36 4 4 8-9m-12 26 4 4 8-9m-12 26 4 4 8-9"/>
          <path opacity=".45" d="M68 36h31M68 57h25M68 78h17"/>
        </g>
      </svg>`)}
    ${item('tag','tags-art','Bed tags',typeInfo,`<svg width="150" height="106" viewBox="0 0 150 106" fill="none">
        <g transform="rotate(-12 75 53)">
          <path d="M15 30q0-8 8-8h78l31 31-31 31H23q-8 0-8-8Z" fill="currentColor" opacity=".2" transform="translate(-5 7)"/>
          <path d="M15 30q0-8 8-8h78l31 31-31 31H23q-8 0-8-8Z" fill="var(--surface)"/>
          <circle cx="108" cy="53" r="6" fill="currentColor"/>
          <path d="M35 38v30m49 0V55H35m0 6h49M43 47h7m8 8V43h16q10 0 10 12" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
      </svg>`)}
    </nav>
    <div class="desk-footer">
      ${SampleHousing.policy?`<b>Policy preview · ${SampleHousing.policy.versionId}</b>`:button('guide',icon('book',16)+'Demo guide','textbutton')}
      ${button('reset',icon('reset',16)+'Reset demo','textbutton')}
      <span>Sample people and availability</span>
    </div></section>`;
}
function level(label,symbol,items) {
  return `<div class="layer" role="group" aria-label="${label}">
    <span class="layer-label">${icon(symbol,18)}${label}</span><div class="layer-options">${items.join('')}</div></div>`;
}
function levelButton(action,label,on,hint='',detail='') {
  return button(action,escapeText(label)+detail,'level-button',
    `aria-pressed="${on}" ${hint?'title="'+escapeText(hint)+'"':''}`);
}
function boardPath(m) {
  const floors=s.floors.filter(f=>f.site===site);
  const floor=floors.find(f=>f.number===m.floor);
  const matches=focusNeed?Trends.report(s,focusNeed.key,-1,1,false,focusNeed.rank).rows:[];
  function totals(items) {
    if(!focusNeed) return '';
    const free=items.reduce((total,row)=>total+row.free,0);
    const note=!items.length?'No match':free?countText(free)+' open':items.some(row=>row.usable)?'Full':'Offline';
    return `<span class="level-note">${note}</span>`;
  }
  const sites=Demo.facilities.map((name,i)=>levelButton('facility:'+i,name,site===i,'',
    totals(matches.filter(row=>row.m.site===i))));
  const posts=floors.map(f=>levelButton('floor:'+f.number,f.number,m.floor===f.number,Demo.postLabel(f.number),
    totals(matches.filter(row=>row.m.site===site&&row.m.floor===f.number))));
  const wards=floor.modules.map(uid=>{
    const unit=s.units[uid], count=Demo.capacity(unit,s.occupancy);
    const note=unit.status==='historical'?'Historical':unit.status==='workbook'?'Sheet only':
      unit.inactive?'Inactive':!count.usable?'Unverified':count.free+' open';
    const alias=unit.ward.length>1 && unit.code!==unit.ward && unit.code!==unit.floor+unit.ward && unit.floor!=='LW'?' · '+unit.ward:'';
    return levelButton('unit:'+uid,unit.code+alias,uid===m.uid,unit.title||note,
      focusNeed&&unit.size?totals(matches.filter(row=>row.m.uid===uid)):`<span class="level-note">${note}</span>`);
  });
  const filter=focusNeed?`<div class="board-focus">
    ${button('clear-need',trendTitle(focusNeed)+icon('x',16),'chip chosen','aria-label="Clear trend filter"')}
    <span>Only matching beds counted</span>
    ${button('page:trends',icon('back',15)+'Back to trends','textbutton')}</div>`:'';
  return `${filter}<section class="board-path${focusNeed?' filtered-path':''}" aria-label="Choose a location">
    ${level('Facility','building',sites)}${level('Floor / post','layers',posts)}${level('Module','board',wards)}</section>`;
}
function describeUnit() {
  const m=s.units[moduleCode], c=Demo.capacity(m,s.occupancy);
  const line=(name,value)=>`<div class="between data-line"><span>${name}</span><b>${value}</b></div>`;
  const split=m.titles.length>1;
  const intro=m.status==='workbook'?'The workbook lists this module without a cell inventory.':
    m.status==='historical'?'Only a zero-capacity location appears in the historical data.':
    'Bed labels and capacity are counted separately. Occupancy is simulated.';
  modal(m.facility+' · Module '+m.code,
    `<p>${intro}</p><div class="data-list">
      ${line('Facility code',m.fac)}${line('Floor / post',m.floor)}${line('Ward',m.ward)}
      ${m.role?line('Recorded role',m.role)+line('Recorded class',m.classification):''}
      ${line('Workbook capacity',m.limit)}
      ${m.size?line('Bed labels',m.labelCount)+line('Cells × beds each',m.distribution.map(pair=>pair.join(' × ')).join(', ')):''}</div>
      ${m.size?`<h3>Demo board</h3><div class="data-list">
        ${line('Housing',Demo.areas[m.area])}${line('Class range',Demo.rankText(m))}
        ${line('Occupied',c.used)}${line('Closed or unverified',c.closed+c.unknown)}${line('Vacant',c.vacant)}
        ${line('Open within capacity',c.free)}</div>
        <h3>${split?'Titles by cell':'Bed tags'}</h3>
        ${m.titles.map((t,i)=>button('unit-tags:'+i,`<span>${escapeText(t)}<small>${split?m.rooms.filter(c=>c.title===t).length+' cells · ':''}${[...s.tags.get(t).keys()].map(escapeText).join(' · ')||'Add tags'}</small></span>${icon('next',17)}`,'pick')).join('')}
        <p>Titles, cell assignments and availability use sample data.</p>`:''}`,
    button('close','Done','primary'));
}
function selectedByTrend(b) {return !focusNeed||Trends.includes(s,b,focusNeed.key,focusNeed.rank);}
function bedChoice(b,free,shared=[]) {
  const p=s.ids[s.occupancy[b.id]], open=vacancy(b)&&free>0;
  const text=p?names?p.name:'Occupied':availableStatus(b);
  const flag=p&&currentIssues().has(p.id);
  const hint=[locationPath(b),text,...(flag?['Review current placement']:[]),...Demo.locationTags(s,b).map(t=>t.label)].join(' · ');
  const marks=[[0,'access'],[1,'feature']].filter(([n])=>!shared.includes(n)&&Demo.has(s,b,Demo.features[n]))
    .map(([n,key])=>`<span title="${Demo.features[n]}">${icon(key,13)}</span>`).join('');
  return button('cell:'+b.id,`<span>Bed ${b.bed} ${marks}</span><span class="bed-value">${icon(flag?'warn':p?'user':open?'bed':'lock',16)}${escapeText(text)}</span>`,
    'bed-choice '+(flag?'needs-review':open?'open':p?'':'closed'),`title="${escapeText(hint)}" aria-label="${escapeText(hint)}"`);
}
function cellMap(rooms,free) {
  const tile=r=>{
    const beds=r.beds.filter(b=>selectedByTrend(b)&&(!openOnly||free&&vacancy(b)));
    const status=b=>s.occupancy[b.id]?'occupied':vacancy(b)&&free?'available':'offline';
    const count=beds.filter(b=>status(b)==='available').length;
    const used=beds.filter(b=>status(b)==='occupied').length;
    const marks=beds.map(b=>`<i class="${status(b)}"></i>`).join('');
    const first=beds[0], label=r.dorm?'Dorm ':'Cell ';
    const description=[label+r.label,used+' occupied',count+' available',beds.length-used-count+' unavailable'];
    const feature=r.beds.every(b=>Demo.has(s,b,Demo.features[0]))?'access':r.beds.every(b=>Demo.has(s,b,Demo.features[1]))?'feature':'';
    if(feature) description.push(feature==='access'?Demo.features[0]:Demo.features[1]);
    const key=description.join(' · ');
    return button('room:'+first.id,`<span>${r.label}${feature?icon(feature,15):''}</span><span class="bed-marks">${marks}</span>`,
      'cell-tile'+(count?' has-space':''),`title="${key}" aria-label="${key}"`);
  };
  return `<div class="map-key"><span><i class="available"></i>Available</span><span><i class="occupied"></i>Occupied</span>
    <span><i class="offline"></i>Unavailable</span></div>
    <section class="cell-overview ${rooms.some(c=>c.dorm)?'large-cell':''}" aria-label="Cells, one mark per bed">${rooms.map(tile).join('')}</section>`;
}
function roomDialog(code) {
  const b=s.locations[code], m=s.units[b.unit], room=m.rooms.find(r=>r.room===b.room);
  const {free}=Demo.capacity(m,s.occupancy);
  const beds=room.beds.filter(b=>selectedByTrend(b)&&(!openOnly||free&&vacancy(b)));
  modal((room.dorm?'Dorm ':'Cell ')+b.label,`<p>${m.facility} · ${Demo.postLabel(m.floor)} · Module ${m.code}</p>
    <div class="room room-pick ${room.dorm?'dorm-beds':''}">${beds.map(t=>bedChoice(t,free)).join('')}</div>`,
    button('close','Back to board','secondary'));
}
function boardView() {
  const m=s.units[moduleCode];
  const compact=boardMode==='cells',tagging=boardMode==='tags';
  const {rooms,beds}=m;
  const selected=beds.filter(selectedByTrend);
  const {used,closed,unknown,free,vacant}=Demo.capacity(m,s.occupancy,selected);
  const dorm=rooms.some(c=>c.dorm);
  const relevant=selectedByTrend;
  const visible=rooms.filter(c=>c.beds.some(b=>relevant(b)&&(!openOnly||free&&vacancy(b))));
  const displayRoom=r=>{
    const shown=r.beds.filter(b=>relevant(b)&&(!openOnly||free&&vacancy(b)));
    const shared=r.dorm||tagging?[]:[[0,'access'],[1,'feature']].filter(([n])=>r.beds.every(b=>Demo.has(s,b,Demo.features[n])));
    const content=shown.map(b=>tagging?tagBedCard(b):bedChoice(b,free,shared.map(([n])=>n))).join('');
    const flags=shared.map(([n,k])=>`<span role="img" title="${Demo.features[n]}" aria-label="${Demo.features[n]}">${icon(k,17)}</span>`).join('');
    if (!r.dorm) return `<section class="room"><h3>Cell ${r.label}<span>${flags}</span></h3>${content}</section>`;
    const strip=shown.map(b=>`<i class="${vacancy(b)?'free':s.occupancy[b.id]?'taken':'unknown'}"></i>`).join('');
    return `<details class="room dorm" data-room="${escapeText(r.room)}"><summary><span><b>Dorm ${r.label}</b> · ${shown.length} beds · ${shown.filter(b=>vacancy(b)).length} vacant</span>
      <span class="dorm-strip" aria-hidden="true">${strip}</span></summary><div class="dorm-beds">${content}</div></details>`;
  };
  const head=title('Browse housing','',reviewLink()+button('add',icon('plus',17)+'Stage a move','secondary'))+boardPath(m);
  const detail=button('unit-info',icon('info',16)+'Details','textbutton');
  const name=`<div class="inline wrap"><h2>${m.facility} · ${m.code}</h2>${detail}</div>`;
  if(!rooms.length) return head+`<section class="empty-unit">${name}
    <h3>${m.limit?'Listed in the workbook only':'Historical location'}</h3>
    <p>${m.limit?'Workbook capacity is '+m.limit+'. Cell and bed details are missing.':'Capacity is zero. This location is excluded from placements.'}</p></section>`;
  const status=m.inactive?'Marked empty in the workbook. These beds are closed in the demo.':
    unknown&&unknown===selected.length?'The inventory is incomplete. All beds need verification.':
    vacant>free?`${vacant} beds are vacant. The workbook limit allows ${free} more placements.`:'';
  return head+`<section class="unit-band" aria-live="polite"><div>${name}
      <p>${escapeText(m.title)} · Class ${Demo.rankText(m)} · ${Demo.areas[m.area]}</p></div>
      <div class="unit-counts">${pill(icon('bed',16)+free+' open',free?'teal':'')}
      <span>${used} occupied</span>
      ${closed+unknown?`<span>${closed+unknown} offline</span>`:''}</div></section>
    ${status?`<p class="unit-note">${icon('info',15)} ${status}</p>`:''}
    <div class="board-line"><div class="inline wrap">
      <div class="segmented board-mode" role="group" aria-label="Browse view">${segment('mode:beds','Beds',boardMode==='beds')}${segment('mode:cells',dorm?'Dorms':'Cells',compact)}${segment('mode:tags',icon('tag',14)+'Tags',tagging)}</div>
      <span>${visible.length===rooms.length?'':visible.length+' of '}${rooms.length} ${dorm?'dorms':'cells'} · ${focusNeed?selected.length+' matching bed'+(selected.length===1?'':'s'):beds.length+' bed labels · Capacity '+m.limit}</span></div>
    <div class="board-filters"><label class="switch"><input id="open-only" type="checkbox" ${openOnly?'checked':''}><i></i>Openings only</label>
    <label class="switch" ${boardMode!=='beds'?'hidden':''}><input id="names" type="checkbox" ${names?'checked':''}><i></i>Show names</label></div></div>
    ${tagging&&visible.length?tagBoardHelp(m):''}
    ${visible.length?'':`<div class="empty-unit"><h3>No matching ${dorm?'dorms':'cells'}</h3>${button('clear-board','Show all '+(dorm?'dorms':'cells'),'textbutton')}</div>`}
    ${compact && visible.length?cellMap(visible,free):`<div class="room-grid ${dorm?'dorms':''}">${visible.map(displayRoom).join('')}</div>`}`;
}
function changeLayer(action,arg) {
  const previous=s.units[moduleCode];
  if(action==='facility') site=Number(arg);
  const post=action==='floor'?arg:previous.floor;
  const choices=s.modules.filter(m=>m.site===site);
  recentUnits[previous.site]=previous.uid;
  let next=action==='unit'?s.units[arg]:(action==='floor'?post===previous.floor?previous:choices.find(m=>m.floor===post):
    s.units[recentUnits[site]]||choices.find(m=>m.size&&!m.beds.every(b=>b.unverified)))||choices[0];
  if(focusNeed&&action!=='unit') {
    const eligible=choices.filter(m=>action!=='floor'||m.floor===post)
      .map(m=>({m,...Demo.capacity(m,s.occupancy,m.beds.filter(selectedByTrend))}));
    const match=eligible.find(x=>x.m===next&&x.usable&&(!openOnly||x.free))||
      eligible.find(x=>x.free)||eligible.find(x=>x.usable);
    next=match?.m||next;
  }
  moduleCode=recentUnits[site]=next.uid;
  render();
  $('button[data-act="'+action+':'+arg+'"]')?.focus({preventScroll:true});
}
function stayDetails(p) {
  const records=s.records.stays.filter(row=>row.CIN===p.id).reverse();
  if(!records.length) return '';
  const rows=records.map(row=>{
    const b=s.locations[s.bySource.get(Demo.sourceKey(row))];
    return `<div class="stay"><span>${cellLabel(b)}</span><small>${shortDate(row.IN_DT.slice(0,10))} – ${row.OUT_DT?shortDate(row.OUT_DT.slice(0,10)):'Current'}</small></div>`;
  }).join('');
  return `<details class="stays"><summary>${icon('clock',15)} Housing history</summary>${rows}</details>`;
}
function profile(p,occupancy=s.occupancy) {
  const where=id=>s.locations[Demo.current(occupancy,id)];
  const rule=ksRule(),related=Demo.relatedPeople(s,p);
  return `<div class="profile"><div class="inline"><span class="avatar">${initials(p)}</span><div><h3>${escapeText(p.name)}</h3><small>${p.id}</small></div></div>
   <div class="tag-list">${Demo.personTags(p,s).map(t=>factTag(t,true)).join('')}</div>
   <div class="enemy-preview"><b>Enemy list</b>${Demo.enemyListStatus(s,p)?callout('Verify the named enemy list.','warn'):''}${related.map(id=>`<p>${escapeText(s.ids[id]?.name||id)} · ${where(id)?cellLabel(where(id)):'Unknown location'}<small>${separationLabel(rule)}${policyScope(rule)?' · '+escapeText(policyScope(rule)):''}</small></p>`).join('')||(Demo.enemyListStatus(s,p)?'':' · No one listed')}</div>${stayDetails(p)}</div>`;
}
function initials(p) {return escapeText(p.name.trim().split(/\s+/).slice(0,2).map(word=>[...word][0]).join('').toUpperCase());}
function showCell(code) {
  const b=s.locations[code],id=s.occupancy[code],p=s.ids[id];
  const room=s.units[b.unit].rooms.find(c=>c.room===b.room);
  const others=room.dorm?[]:room.beds.filter(t=>t.id!==b.id);
  modal((b.dorm?'Dorm ':'Cell ')+b.label+' · Bed '+b.bed,`<p>${locationPath(b)}</p>
    <div class="between wrap bed-actions">
      ${p?button('current-check:'+code,icon(currentIssues().has(id)?'warn':'check',17)+(currentIssues().has(id)?'Review flagged placement':'See placement checks')+icon('next',15),'textbutton review-now'+(currentIssues().has(id)?' flagged':'')):pill(availableStatus(b),availableStatus(b)==='Available'?'teal':'amber')}
      ${button('bed-edit:'+code,icon('edit',15)+'Edit tags','secondary')}
    </div>
    ${p?profile(p):''}
    <div class="between wrap bed-tag-heading"><h3>Bed tags</h3>${button('bed-type:'+code,'View module defaults'+icon('next',14),'textbutton')}</div>
    <div class="tag-list">${Demo.locationTags(s,b).map(t=>factTag(t,true)).join('')}</div>
    ${bedEditsNote(b)}
    ${s.stage.length?button('inspect:'+code,icon('feature',17)+'Check for a staged person'+icon('next',14),'textbutton inspect-action'):''}
    <div class="other-beds">${others.map(t=>button('cell:'+t.id,`Bed ${t.bed} · ${escapeText(s.ids[s.occupancy[t.id]]?.name||availableStatus(t))}${icon('next',14)}`,'textbutton')).join('')}</div>`,
    (page==='board'&&boardMode==='cells'&&moduleCode===b.unit&&selectedByTrend(b)&&(!openOnly||vacancy(b))?button('room:'+code,icon('back',14)+'Beds'):button('locate:'+code,'Show on board'))+(p?staged(id)?button('page:plan','View in planner','primary'):button('stage:'+id,icon('plus')+'Stage a move','primary'):''));
}
let batchChoice, batchScope, batchSearch;
function picker(adding,multiple=false,saved='') {
  batchChoice=multiple?new Map():null;
  batchScope='all';
  const tools=adding?`<div class="between batch-tools">
    <div role="group" aria-label="Filter people" class="segmented">
      ${segment('people:all','All',true)}${segment('people:intake','Intake',false)}${segment('people:housed','Housed',false)}</div>
      ${multiple?'':button('multiple','Select several','textbutton')}</div>`:'';
  modal(multiple?'Select people':adding?'Stage a person':'Find a person or location',
    `${saved?`<div class="intake-saved" role="status">${icon('check',16)}${escapeText(saved)}</div>`:''}
    <input type="search" autofocus placeholder="Name, ID, location or hazard" aria-label="Search by name, demo ID, location or hazard" id="find" autocomplete="off" aria-describedby="find-hint">
    ${findHelp('find')}
    ${tools}${adding?button('intake-new',icon('plus',16)+'New person','textbutton intake-add'):''}<div id="matches" data-mode="${adding?'stage':'search'}"></div>`,
    multiple?button('close','Cancel')+button('review-batch','Review selection','primary','disabled'):'');
  matches('');
}
function filterPicker(scope) {
  batchScope=scope;
  for(const el of dialog.querySelectorAll('[data-act^="people:"]')) {
    const active=el.dataset.act==='people:'+scope;
    el.classList.toggle('on',active);
    el.setAttribute('aria-pressed',String(active));
  }
  matches($('#find').value);
}
function toggleChoice(id) {
  if(batchChoice.has(id)) batchChoice.delete(id);
  else batchChoice.set(id,initialDestination(id));
  const control=$('[data-act="review-batch"]');
  control.disabled=!batchChoice.size;
  control.textContent='Review selection'+(batchChoice.size?' ('+batchChoice.size+')':'');
  const row=$('[data-act="choose-person:'+id+'"]');
  row.classList.toggle('selected-person',batchChoice.has(id));
  row.setAttribute('aria-pressed',String(batchChoice.has(id)));
  row.querySelector('.tick').innerHTML=batchChoice.has(id)?icon('check',15):'';
}
function reviewBatch() {
  if($('#find')) batchSearch=pickerSearch();
  modal('Check destinations',`<section class="batch-review">${[...batchChoice].map(([id,target])=>{
    const p=s.ids[id], verify=Demo.enemyListStatus(s,p);
    return `<div class="batch-row"><div><b>${escapeText(p.name)}</b><small>${p.id} · Class ${p.rank}</small>
      ${verify?pill('Verify enemy list','amber'):''}</div>
      ${siteSelect(target,'batch-'+id,'Destination for '+p.name)}
      ${iconButton('unchoose:'+id,'x','Remove '+p.name)}</div>`;
  }).join('')}</section>`,button('back-batch',icon('back',14)+'Back','textbutton')+
    button('stage-batch','Add '+batchChoice.size+' to batch','primary'));
}
function pickerSearch() {
  const {scope,join}=$('#matches').dataset;
  return {value:$('#find').value,scope:scope||'all',join:join||'all',filter:batchScope};
}
function restorePickerSearch({value,scope,join,filter}) {
  $('#find').value=value;
  Object.assign($('#matches').dataset,{scope,join});
  filterPicker(filter);
}
function backToPicker(search=batchSearch) {
  const saved=[...batchChoice];
  picker(true,true);
  for(const [id,site] of saved) batchChoice.set(id,site);
  const control=$('[data-act="review-batch"]');
  control.disabled=!saved.length;
  if(saved.length) control.textContent='Review selection ('+saved.length+')';
  restorePickerSearch(search);
}
function matches(value,pageNo=0) {
  const target=dialog.open?$('#matches'):$('#lookup-results');
  const adding=target.dataset.mode==='stage',query=findText(value),terms=searchTerms(value);
  if(!terms.length) {
    target.dataset.scope='all';
    target.dataset.join='all';
    if(target.id==='lookup-results') {target.innerHTML='';return;}
  }
  const scope=target.dataset.scope||'all';
  const mode=terms.length>1&&target.dataset.join==='any'?'any':'all';
  const search=compileFind(s,terms,scope,mode);
  const rows=[],homes=new Map(Object.entries(s.occupancy).map(([code,id])=>[id,s.locations[code]]));
  const places=!adding&&terms.length&&(scope==='all'||scope==='places');
  const place=b=>[cellLabel(b),b.module+'-'+b.label+b.bed,locationPath(b),b.id,b.dorm?'Dorm '+b.label:''].join(' ');
  if(places) {
    for(const m of s.modules) {
      const label=m.facility+' '+m.code;
      if(!search.place([label,'Module '+m.code,m.ward,m.title,Demo.postLabel(m.floor),m.uid].join(' '),m.facility)) continue;
      const priority=[m.code,label,m.uid].some(t=>findText(t)===query)?0:2;
      rows.push({priority,view:()=>button('module:'+m.uid,`<span><b>${escapeText(label)}</b><small>${Demo.postLabel(m.floor)} · ${escapeText(m.title)||'No inventory'}</small></span>${pill('Module')}${icon('next',16)}`,'pick')});
    }
  }
  if(scope!=='places') {
    const intake=s.people.filter(p=>p.created&&!homes.has(p.id)).map(p=>p.id).reverse();
    const people=new Set([...intake,...s.examples,...s.people.map(p=>p.id)]);
    for(const id of people) {
      const p=s.ids[id],b=homes.get(id);
      if(adding&&((batchScope==='intake'&&b)||(batchScope==='housed'&&!b)||(staged(id)&&(!query||batchChoice)))) continue;
      const status=staged(id)?'Staged':deferred(id)?'Set aside':!b?p.reason:'Resident';
      const evidence=search.person(p,b?place(b):'Intake',b?Demo.facilities[b.site]:'',status+(b?' housed':' intake'));
      if(!evidence) continue;
      const name=findText(p.name);
      const priority=name===query||findText(id)===query?0:(!query||evidence.length||name.startsWith(query)||name.split(' ').includes(query))?1:3;
      rows.push({priority,view:()=>{
        const facts=evidence.length?`<span class="find-evidence">${evidence.map(t=>pill(escapeText(t),'purple')).join('')}</span>`:'';
        const copy=`<span><b>${escapeText(p.name)}</b><small>${p.id} · ${b?cellLabel(b):'Intake'} · Class ${p.rank}</small>${facts}</span>`;
        if(adding&&batchChoice) {
          const chosen=batchChoice.has(id);
          return button('choose-person:'+id,copy+`<span class="tick">${chosen?icon('check',15):''}</span>`,
            'pick'+(chosen?' selected-person':''),`aria-pressed="${chosen}"`);
        }
        const action=!adding&&b?'cell:'+b.id:staged(id)&&adding?'page:plan':'stage:'+id;
        return button(action,copy+pill(escapeText(status))+icon('next',16),'pick');
      }});
      if(!terms.length&&rows.length>=12) break;
    }
  }
  if(places) for(const b of s.beds) {
    if((s.occupancy[b.id]&&scope!=='places')||!search.place(place(b),Demo.facilities[b.site])) continue;
    rows.push({priority:3,view:()=>button('cell:'+b.id,`<span>${cellLabel(b)}<small>${Demo.postLabel(b.floor)}</small></span>${pill(s.occupancy[b.id]?'Occupied':availableStatus(b))}${icon('next',16)}`,'pick')});
  }
  const size=30,start=pageNo*size;
  const shown=rows.sort((a,b)=>a.priority-b.priority).slice(start,start+size);
  const categories=adding?{all:'All fields',hazards:'Hazards only'}:{all:'All',people:'People',hazards:'Hazards',places:'Locations'};
  const filters=terms.length?`<div class="find-filters">
    <div class="segmented" role="group" aria-label="Search in">${Object.entries(categories).map(([k,v])=>segment('find-scope:'+k,v,k===scope)).join('')}</div>
    ${terms.length>1?`<div class="segmented" role="group" aria-label="Combine search terms">${segment('find-join:all','Match all',mode==='all')}${segment('find-join:any','Match any',mode==='any')}</div>`:''}
    <small role="status">${rows.length>size?(start+1)+'–'+(start+shown.length)+' of ':''}${countText(rows.length)} ${rows.length===1?'result':'results'}</small></div>`:'';
  const pages=rows.length>size?`<div class="find-pages">${button('find-page:'+(pageNo-1),icon('back',14)+'Previous','textbutton',start?'':'disabled')}${button('find-page:'+(pageNo+1),'Next'+icon('next',14),'textbutton',start+size<rows.length?'':'disabled')}</div>`:'';
  const tip=terms.length>1&&mode==='all'?'Try Match any or remove a filter.':scope!=='all'?'Try another category.':'Try a name, location or hazard code.';
  target.innerHTML=filters+(shown.map(r=>r.view()).join('')||'<p>No matching records. '+tip+'</p>')+pages;
  target.scrollTop=0;
}
function changeFind(action,arg) {
  const target=dialog.open?$('#matches'):$('#lookup-results'),field=dialog.open?$('#find'):$('#lookup');
  if(action==='find-scope') target.dataset.scope=arg;
  if(action==='find-join') target.dataset.join=arg;
  matches(field.value,action==='find-page'?Number(arg):0);
  const focus=action==='find-page'?target.querySelector('.pick'):target.querySelector('[data-act="'+action+':'+arg+'"]');
  focus?.focus({preventScroll:true});
}
function stageDialog(id,saved=false) {
  const p = s.ids[id], existing = s.stage.find(x => x.id === id);
  modal(existing ? 'Change destination' : 'Stage a move',
    `${saved?`<div class="intake-saved" role="status">${icon('check',16)}Intake details saved</div>`:''}
    ${p.created&&!current(id)?button('intake-edit:'+id,icon('edit',16)+'Edit intake details','textbutton edit-intake'):''}
    ${profile(p)}
    <div class="field">Destination facility${siteSelect(existing?.site ?? initialDestination(id),'target','Destination facility')}</div>`,
    (existing?button('defer:'+id,'Set aside','textbutton'):button('close','Cancel'))+button('add-person:'+id,existing?'Update destination':deferred(id)?'Return to batch':'Add to batch','primary'));
}

let editingPeople=false;
function planView() {
  const reviewing=!!result?.steps&&!editingPeople;
  const heading=title(reviewing?'Proposed moves':'Move planner',reviewing?moveTotals(result.steps):'',reviewing?button('edit-batch',icon('back')+'Edit people'):button('intake-new',icon('user')+'New intake')+button('add',icon('plus')+'Add person','primary'));
  const history=receipt?button('receipt',icon('check')+'View last demo submission','textbutton'):'';
  if (!reviewing) return heading+(result?.issues||[]).map(issueCard).join('')+
    `<section class="panel"><div class="inline"><h2>Who’s moving?</h2>${pill(s.stage.length,'teal')}</div>
    ${s.stage.length?s.stage.map(({id,site})=>{
      const p=s.ids[id],from=current(id);
      return `<div class="person-row">${button('stage:'+id,`<span class="avatar">${initials(p)}</span><span><b>${escapeText(p.name)}</b><small>${from?cellLabel(s.locations[from]):'New arrival'}</small></span>`,'identity')}
      <div class="hazard-icons">${p.hazards.map(h=>pill(h==='K/S'&&Demo.enemyListStatus(s,p)?'K/S · Verify enemy list':escapeText(Demo.hazardLabel(s,h)),h==='K/S'?'amber':'purple')).join('')||p.reason}</div>
      ${button('stage:'+id,icon('building',16)+Demo.siteLabel(site)+icon('edit',15),'target-site',`aria-label="Edit destination for ${escapeText(p.name)}, ${Demo.siteLabel(site)}"`)}
      ${iconButton('remove:'+id,'x','Remove '+p.name)}</div>`;
    }).join(''):'<p class="empty">Add someone from intake or the housing board.</p>'}
    <div class="foot wrap">${editingPeople?`<small>Changing the batch clears this proposal and any locked beds.</small>`+
      button('resume-plan','Back to proposal'+icon('arrow'),'primary'):button('propose','Find placements'+icon('arrow'),'primary',s.stage.length?'':'disabled')}</div></section>${deferredList()}${history}`;
  return heading+reviewMoves(result.steps);
}
function factTag(t,showSource=false) {
  return `<span class="fact">${escapeText(t.label)}${showSource?`<small>${escapeText(t.source)}</small>`:''}</span>`;
}
function separationRows(rows,ks=false,missing=false) {
  return `<section class="enemies"><h3>Enemy list ${ks?pill('K/S · Hazard','purple'):''}</h3>
    ${rows.length?rows.map(x=>{
      const status=!x.applies?'Exception · '+x.reason:x.reason+(x.atOther?' · Rule at other bed':'');
      const original=s.locations[current(x.id)];
      const changed=original && original.id!==x.place?.id;
      return `<div class="enemy-row"><div><b>${escapeText(x.name)}</b><small>${x.id} · ${x.level==='cell'?'Separate cells':'Separate modules'}${x.inbound?' · Listed by this person':''}</small></div>
        <div>${x.place?`${x.place.module} · Cell ${x.place.label} · Bed ${x.place.bed}<small>${Demo.facilities[x.place.site]} · ${Demo.postLabel(x.place.floor)}${changed?' · After earlier move':''}</small>`:'No location'}</div>
        ${pill(icon(x.applies&&!x.conflict&&x.place?'check':'info',15)+escapeText(status),!x.applies||x.conflict||!x.place?'amber':'teal')}</div>`;
    }).join(''):`<span class="empty-enemy">${missing?'Verify the named list':'No one listed'}</span>`}</section>`;
}
function inspectPeople(code) {
  const bed=s.locations[code];
  modal('Check a bed',`<p>${locationPath(bed)}</p>
    <div class="check-picks">${s.stage.map((req,i)=>{
      const p=s.ids[req.id],e=inspectChoice(i,bed);
      const status=e.canTry&&e.occupied?pill('Needs a move','amber'):e.check.blocks.length?pill('Blocked','blocked'):e.check.warnings.length?pill('Warning','amber'):pill('Matches','teal');
      return button('inspect-for:'+i+'|'+code,`<span><b>${escapeText(p.name)}</b><small>${Demo.siteLabel(req.site)} · Class ${p.rank}</small></span>${status}${icon('next',16)}`,'pick');
    }).join('')}</div>
    <p>Uses current occupancy. Select a person to see the checks.</p>`,button('cell:'+code,icon('back')+'Back to bed'));
}
function whyMove(i,code=null,occupied=false) {
  const steps=code?[]:result.steps, move=steps[i];
  const e=occupied?Demo.explain(s,[{id:s.occupancy[code],from:code,to:code}],0):
    code?inspectChoice(i,s.locations[code]):Demo.explain(s,steps,i);
  if(occupied) e.check=HousingReview.existing(e.check);
  const {person:p,bed:b}=e;
  const rows=e.pairs.map(pair=>{
    const who=e.people.find(t=>t.key===pair.person)||{label:pair.personText||'Everyone',source:pair.personText?'Hazard':'Rule'};
    const where=e.location.filter(t=>t.key===pair.location);
    const good=pair.status==='match', warning=pair.status==='warn';
    const status=good?(pair.avoid?'Avoided':'Match'):warning?'Warning':pair.status==='except'?'Exception':'Blocked';
    return `<div class="compare-row ${pair.status}">
      <div>${factTag(who,true)}</div>
      <span class="result-mark">${icon(good?'check':warning?'warn':pair.status==='block'?'ban':'info',17)}<span>${status}</span></span>
      <div>${where.length?where.map(tag=>factTag(tag,true)).join(''):factTag({label:pair.text||pair.location,source:pair.avoid?'Tag absent':pair.backup?'Backup':pair.text?'Rule skipped':'Missing'},true)}</div></div>`;
  }).join('');
  const dependency=code?'Current board · No changes made':e.prior>=0?'Available after move '+(e.prior+1)+' · '+s.ids[steps[e.prior].id].name+' leaves this bed':
    move.linked?'Frees '+cellLabel(s.locations[move.from])+' for '+s.ids[move.neededBy].name:
    'Bed '+b.bed+' is open';
  const roommate=e.roommates.length>4?e.roommates.length+' others in this dorm':e.roommates.map(x=>'Bed '+x.bed.bed+' · '+x.person.name).join(', ');
  const other=(list,location)=>list.length?list.map(t=>factTag(t,location)).join(''):'<small>None</small>';
  const next=i<steps.length-1;
  const blocks=e.check.blocks;
  const tryBed=code&&e.canTry?button('try-bed:'+i+'|'+code,icon('plan',16)+'Try in plan','primary'):button('close','Done','primary');
  const reason=!code&&move.linked?Demo.spaceReason(s,steps,i,{fixed:locks,skipped}):
    !code&&e.prior>=0?Demo.spaceReason(s,steps,e.prior,{fixed:locks,skipped}):null;
  const trial=code?(e.canTry&&e.occupied?callout(escapeText(s.ids[e.occupied].name)+' would need to move first. Try this bed to check the full sequence.','warn'):blocks.length?callout((occupied?'<b>Review</b>':'<b>Blocked</b>')+' · '+blocks.map(escapeText).join(' · '),'ban'):
    e.check.warnings.length?'':callout('This bed passes the current demo checks.','check')):'';
  modal(occupied?'Current placement':code?'Check a bed':'Why this move?',`<article class="evidence">
    ${occupied?`<div class="between move-evidence"><b>Current bed</b>${currentBedLink(b,'checks')}</div>`:code?'':`<div class="between move-evidence">${moveOrigin(move)}${goBedLink(move,i,'why')}</div>`}
    <div class="evidence-title"><h2>${escapeText(p.name)}</h2>${icon('arrow',20)}<h2>${b.dorm?'Dorm':'Cell'} ${b.label} · Bed ${b.bed}</h2></div>
    <p class="breadcrumb">${Demo.facilities[b.site]} › ${Demo.postLabel(b.floor)} › Module ${b.module}</p>
    <div class="bed-note">${icon('bed',18)}${escapeText(dependency)}${roommate?' · '+escapeText(roommate):''}</div>
    ${spaceNote(reason,true)}
    ${trial}${e.check.warnings.map(w=>callout(escapeText(w),'warn')).join('')}
    <div class="compare-head"><b>Person tags</b><b>Bed tags</b></div>${rows}
    ${e.remainingPeople.length||e.remainingLocation.length?`<div class="unmatched">
      <div class="neutral-heading">Other tags on record</div>
      <div class="neutral-row"><div>${other(e.remainingPeople,false)}</div><div>${other(e.remainingLocation,true)}</div></div></div>`:''}
    ${separationRows(e.separations,e.ks,!!Demo.enemyListStatus(s,p))}
    </article>`,occupied?(page==='review'?button('close','Back to review'):button('cell:'+code,'Back to bed'))+placementButton(p.id):code?button('inspect:'+code,icon('back')+'Staged people','textbutton')+tryBed:button('why:'+(i-1),icon('back',15)+'Previous','textbutton',i?'':'disabled')+
    `<span>Move ${i+1} of ${steps.length}</span>`+
    button(next?'why:'+(i+1):'close',next?'Next move'+icon('arrow',15):'Done','primary'));
}
function summary(steps,view='') {
  return steps.map((x,i) => `<div class="summary move-summary">
    <div><b>${i+1}. ${escapeText(s.ids[x.id].name)}</b>${moveOrigin(x)}</div>
    <div class="summary-route">${x.from?cellLabel(s.locations[x.from]):'Intake'} ${icon('arrow',15)}
      ${view?goBedLink(x,i,view,cellLabel(s.locations[x.to])):cellLabel(s.locations[x.to])}</div></div>
    ${view&&x.linked?extraMoveDetails(steps,i,view):''}`).join('');
}
function confirmPlan() {
  const warnings = result.steps.flatMap(x=>x.warnings.map(w=>s.ids[x.id].name + ' · ' + w));
  const preview=Demo.replay(s,result.steps,{fixed:locks,skipped});
  if(!preview.ok) { invalidate();render(true);toast(preview.reason+' Find placements again.');return; }
  modal('Review demo submission', '<p>'+moveTotals(result.steps)+'</p>'+summary(result.steps,'approval') + outsideBatch() +
    impactSummary({...s,occupancy:preview.occupancy},'moves') +
    warnings.map(w=>callout(escapeText(w),'warn')).join('') +
    (warnings.length ? '<label class="ack"><input type="checkbox" id="ack"> I reviewed the warnings for this plan.</label>' : '') +
    '<p>This simulates approval and completion in sequence. Only the fictional board in this tab will change.</p>',
    button('close','Back')+button('submit',icon('send')+'Simulate approval','primary',warnings.length ? 'disabled' : ''));
}
function submitDemo() {
  if (!result?.steps || result.blocked || ($('#ack') && !$('#ack').checked)) return;
  const checked=Demo.replay(s,result.steps,{fixed:locks,skipped});
  if(!checked.ok) {
    dialog.close();invalidate();render(true);toast(checked.reason+' Find placements again.');return;
  }
  HousingRecords.recordMoves(s,result.steps);
  s.occupancy = checked.occupancy;
  receipt = result.steps;
  for (const x of receipt) Object.assign(s.ids[x.id],{site:s.locations[x.to].site,reason:'Housing change'});
  s.stage = [];
  invalidate();
  render(true);
  showReceipt();
}
function showReceipt() {
  modal('Demo submission complete', callout('All steps are reflected on the sample board. Nothing was transmitted.','check') +
    summary(receipt),button('close','Close') + button('locate:'+receipt[0].to,'View housing board','primary'));
}


function guide() {
  const jump=(action,key,name,hint)=>button(action,badge(key)+`<span class="copy">${name}<small>${hint}</small></span>${icon('next') }`,'kind-option');
  modal('Try the demo',`<div class="pick-kind">
    ${jump('page:board','building','Browse housing','Switch between cells and individual beds.')}
    ${jump('page:trends','trends','Check capacity','See openings or test a change in class range.')}
    ${jump('page:plan','plan','Find placements','Choose Before and after to step through the plan.')}
    ${jump('page:review','feature','Review current housing','See why a pair is flagged and who is already staged.')}
    ${jump('guide-group','group','Match housing tags','Try Group A with Group B as backup.')}
    ${jump('ks-open','apart','Keep-separate','Find either person on an enemy list.')}
    ${jump('page:tag','tag','Bed tags','Apply a tag by module type, cell or individual bed.')}
    </div><p>Fictional layout, people, tags and bed status. Refresh to reset.</p>`);
}
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const [action, arg] = btn.dataset.act.split(':');
  switch (action) {
    case 'size': textSize.change(arg); watchTrendChart(); break;
    case 'theme': theme.toggle(); break;
    case 'page':go(arg); break;
    case 'close': dialog.close(); break;
    case 'guide-group':beginRule(-1,'a');break;
    case 'guide': guide(); break;
    case 'reset':
      modal('Reset the demo?', '<p>Restore the original sample board, batch, tags and rules. All edits in this tab will be cleared.</p>',button('close','Cancel')+button('restore','Reset demo','primary')); break;
    case 'restore': reset(); go('home'); toast('Demo restored.'); break;
    case 'facility':case 'floor':case 'unit':changeLayer(action,arg);break;
    case 'module':moduleCode=arg;site=s.units[arg].site;openOnly=false;focusNeed=null;go('board');break;
    case 'unit-info':describeUnit();break;
    case 'bed-type':{
      const b=s.locations[arg];
      titleQuery='';editorFor(b.title);go('tag');break;
    }
    case 'rule-grant':{
      const [index,which]=arg.split('|');
      titleQuery='';editorFor([...s.tags.keys()][+index],which==='tag'?draft.tag:draft.backups[+which]);go('tag');break;
    }
    case 'unit-tags':titleQuery='';editorFor(s.units[moduleCode].titles[+arg]);go('tag');break;
    case 'clear-need':focusNeed=null;render();break;
    case 'clear-board':openOnly=false;focusNeed=null;render();break;
    case 'search': picker(false); break;
    case 'add': picker(true); break;
    case 'multiple':{
      const saved=pickerSearch();
      picker(true,true);
      restorePickerSearch(saved);
      break;
    }
    case 'find-catalog':case 'find-tag':findHazards(action,btn);break;
    case 'find-scope':case 'find-join':case 'find-page':changeFind(action,arg);break;
    case 'people':filterPicker(arg);break;
    case 'choose-person':toggleChoice(arg);break;
    case 'review-batch':reviewBatch();break;
    case 'back-batch':backToPicker();break;
    case 'unchoose':batchChoice.delete(arg);if(batchChoice.size)reviewBatch();else backToPicker();break;
    case 'stage-batch':
      s.deferred=s.deferred.filter(x=>!batchChoice.has(x.id));
      for(const [id,target] of batchChoice) if(!staged(id)) s.stage.push({id,site:target});
      batchChoice=null;invalidate();go('plan');break;
    case 'stage': stageDialog(arg); break;
    case 'mode':boardMode=arg;renderBoardKeepingDorms();$('button[data-act="mode:'+arg+'"]').focus({preventScroll:true});break;
    case 'browse-tags':{
      const {m}=editor.modules.find(({m})=>m.uid===moduleCode)||editor.modules[0];
      moduleCode=m.uid;site=m.site;boardMode='tags';openOnly=false;focusNeed=null;go('board');break;
    }
    case 'bed-edit':case 'tag-bed':openBedEditor(arg,action==='bed-edit');break;
    case 'bed-choice':case 'bed-inherit':case 'bed-cancel':case 'bed-save':case 'bed-create':editBedAction(action,arg);break;
    case 'room':roomDialog(arg);break;
    case 'cell': showCell(arg); break;
    case 'locate':
      site = s.locations[arg].site; moduleCode = s.locations[arg].unit; boardMode='beds'; openOnly=false; focusNeed=null; go('board');
      const found=$('button[data-act="cell:'+arg+'"]');
      if(found.closest('details')) found.closest('details').open=true;
      found.focus(); found.scrollIntoView({block:'center'}); break;
    case 'defer':deferPerson(arg);break;
    case 'return-person':returnPerson(arg);break;
    case 'add-person':
      if(s.stage.some(x=>x.id===arg&&x.site===Number($('#target').value))) {
        dialog.close(); go('plan');break;
      }
      s.deferred=s.deferred.filter(x=>x.id!==arg);
      s.stage = s.stage.filter(x=>x.id !== arg);
      s.stage.push({id:arg,site:Number($('#target').value)});
      invalidate(); go('plan'); break;
    case 'remove': s.stage = s.stage.filter(x=>x.id !== arg); invalidate(); render(); break;
    case 'propose': invalidate(); result = Demo.propose(s); render(true); break;
    case 'edit-batch': editingPeople=true; render(true); break;
    case 'resume-plan': editingPeople=false; render(true); break;
    case 'inspect':inspectPeople(arg);break;
    case 'try-bed':{
      const [index,code]=arg.split('|');
      tryDestination(+index,code);break;
    }
    case 'inspect-for':{
      const [index,code]=arg.split('|');
      whyMove(+index,code);break;
    }
    case 'current-check':whyMove(0,arg,true);break;
    case 'review-slice':reviewFilter.offset=+arg;render(true);break;
    case 'review-clear':resetReview();render(true);break;
    case 'destination':openDestination(arg);break;
    case 'why':whyMove(+arg);break;
    case 'bed-preview':bedPreview(+arg);break;
    case 'lock':toggleLock(arg);break;
    case 'use-option':useOption();break;
    case 'undo-choice':undoChoice();break;
    case 'alternate': alternate(Number(arg)); break;
    case 'keep-plan':delete result.blocked;delete result.note;render();break;
    case 'confirm': if(!result.blocked)confirmPlan(); break;
    case 'submit': submitDemo(); break;
    case 'receipt': showReceipt(); break;
    case 'title': editorFor([...s.tags.keys()][Number(arg)]); render(); break;
    case 'assigned-tags':browseBedTags('Tags on this module type',[...s.tags.get(editor.title).keys()].map((t,i)=>({t,i})),'tag',editor.tag);break;
    case 'tag': dialog.close();editorFor(editor.title,[...s.tags.get(editor.title).keys()][Number(arg)]); render(); break;
    case 'choose-range':chooseRange();break;
    case 'apply-range':applyRange();break;
    case 'scroll-beds':{
      const grid=$('.individual-beds');
      const step=Math.max(1,Math.floor(grid.clientHeight/grid.firstElementChild.offsetHeight));
      const rows=[...grid.children],top=rows[0].offsetTop;
      const start=rows.findLastIndex(row=>row.offsetTop-top<=grid.scrollTop+1);
      const target=rows[Math.max(0,Math.min(rows.length-1,start+(arg==='up'?-step:step)))];
      grid.scrollTop=target.offsetTop-top;break;
    }
    case 'whole':case 'partial':case 'individual':case 'clear':case 'toggle':case 'bed-toggle':
      changeGrant(action,arg);break;
    case 'discard': editorFor(editor.title,s.tags.get(editor.title).has(editor.tag) ? editor.tag : undefined); render(); break;
    case 'new-tag': newTag(); break;
    case 'pick-tag': $('#tag-name').value=allTags()[+arg];createTag();break;
    case 'create-tag': createTag(); break;
    case 'untag': previewTag(true); break;
    case 'preview-tag': previewTag(false); break;
    case 'delete-tag': saveTag(true); break;
    case 'save-tag': saveTag(false); break;
    case 'core-rule':coreRule(arg);break;
    case 'unused-hazards':viewUnassigned();break;
    case 'hazard-rule':
      beginRule(-1,arg);break;
    case 'rule':beginRule();break;
    case 'review-rule': beginRule(+arg);break;
    case 'save-rule': saveRule();break;
    case 'try-group':tryGroup();break;
    case 'remove-rule':
      modal('Delete this rule?',`<p>${ruleName(Demo.rulesFor(s)[+arg])}</p>${impactSummary({...s,rules:s.rules.filter((r,i)=>i+s.policies.length!==+arg)})}`,button('close','Cancel')+button('delete-rule:'+arg,'Delete rule','primary'));break;
    case 'delete-rule':
      s.rules.splice(+arg-s.policies.length,1);dialog.close();invalidate();render();toast('Rule removed.');break;
    default: if(action.startsWith('ks-')) ksAction(action,arg); else if(action.startsWith('intake-')) intakeAction(action,arg,btn); else if (action.startsWith('wizard-')) ruleAction(action,arg,btn); else trendAction(action,arg);
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'find'||e.target.id==='lookup') {
    matches(e.target.value);
    syncFindHazards(e.target);
  }
  if(e.target.id==='ks-query'||e.target.hasAttribute('data-ks')) ksInput(e.target);
  if(e.target.id==='rule-filter') filterRules(e.target.value);
  if(e.target.hasAttribute('data-tag-search')) filterTagChoices(e.target);
  if(e.target.id==='one-bed-search') bedCreateOption();
  if(e.target.id==='review-query') filterReview();
  if(e.target.id==='title-search') filterTitles(e.target.value);
  if(e.target.id==='tag-name') tagSuggestions();
  if(e.target.matches('#intake-name,#hazard-name')) e.target.setCustomValidity('');
  if(e.target.id==='intake-enemy') intakeSearch(e.target);
});
document.addEventListener('change', e => {
  if (e.target.id==='review-site'||e.target.id==='review-kind') filterReview();
  if (e.target.id==='open-only') {openOnly=e.target.checked;render();$('#open-only').focus({preventScroll:true});}
  if (e.target.id==='names') {names=e.target.checked;render();$('#names').focus({preventScroll:true});}
  if(e.target.id.startsWith('batch-')) batchChoice.set(e.target.id.slice(6),Number(e.target.value));
  if (e.target.id === 'ack') $('button[data-act="submit"]').disabled = !e.target.checked;
});
document.addEventListener('keydown', e => {
  if(e.target.closest('#destination')) return;
  if(e.key==='Escape'&&e.target.closest('.find-panel')&&!e.target.value) {
    e.preventDefault();
    findHazards('find-catalog');
    return;
  }
  if(e.target.hasAttribute('data-tag-search')) return tagSearchKey(e);
  if(e.key==='Enter'&&!e.isComposing&&e.target.matches('#intake-name,#intake-race,#hazard-name,#intake-enemy')) {
    e.preventDefault();
    if(e.target.id==='hazard-name') intakeCustom();
    else if(e.target.id==='intake-enemy') $('#intake-results button')?.click();
    else intakeNext();
    return;
  }
  if(e.key==='Enter'&&e.target.id==='tag-name') {
    e.preventDefault();
    if(!dialog.querySelector('[data-act="create-tag"]').disabled) createTag();
    return;
  }
  if((e.key==='Enter'||e.key==='ArrowDown')&&!e.isComposing&&e.target.matches('#lookup,#find,[data-ks]')) {
    const top=e.target.hasAttribute('data-ks')?$('#ks-options-'+e.target.dataset.ks+' button'):
      $(e.target.id==='lookup'?'#lookup-results .pick':'#matches .pick');
    if(top) {e.preventDefault();if(e.key==='ArrowDown') top.focus();else top.click();}
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !dialog.open) {
    e.preventDefault(); if(page==='home') $('#lookup').focus(); else picker(false);
  }
});
window.addEventListener('popstate',e=>{
  const key=e.state?.screen;
  if(!Object.hasOwn(screens,key)) return;
  go(key,true);
  window.scrollTo(0,e.state.scroll||0);
});
history.scrollRestoration='manual';
history.replaceState({screen:'home',scroll:0},'');
reset();
render();
