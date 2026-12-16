let reviewCache, reviewFilter;
function resetReview() {
  reviewCache=null;
  reviewFilter={site:-1,kind:'all',query:'',offset:0};
}
function currentIssues() {
  if(!reviewCache) reviewCache=HousingReview.scan(s);
  return reviewCache;
}
function reviewLink() {
  const count=currentIssues().size;
  return button('page:review',icon(count?'warn':'check',17)+'Housing review'+(count?pill(count,'amber'):''),
    'textbutton review-link','aria-label="Housing review, '+count+' flagged"');
}
function impactSummary(next,kind='edit') {
  const diff=HousingReview.impact(currentIssues(),HousingReview.scan(next));
  const groups=[['New flags',diff.added],['Changed flags',diff.changed],['Cleared',diff.cleared]].filter(([,list])=>list.length);
  if(!groups.length) return kind==='moves'?'':`<div class="impact steady">${icon('check',16)} No change to current housing flags</div>`;
  const counts=groups.map(([text,list])=>`<b>${text} · ${list.length.toLocaleString()}</b>`).join('');
  const detail=groups.map(([heading,list])=>{
    const limited=list.slice(0,5);
    return `<h3>${heading}</h3>${limited.map(x=>`<p><b>${escapeText(s.ids[x.id].name)}</b> · ${cellLabel(x.bed)}
      <small>${x.blocks.concat(x.warnings).map(escapeText).join(' · ')}</small></p>`).join('')}
      ${list.length>limited.length?`<small>+ ${(list.length-limited.length).toLocaleString()} others</small>`:''}`;
  }).join('');
  const caution=diff.added.length||diff.changed.length;
  return `<details class="impact ${caution?'caution':''}">
    <summary><span>${icon(caution?'warn':'check',17)} Current housing</span>${counts}${icon('down',15)}</summary>
    <div>${detail}<small>Counts are people. ${kind==='moves'?'Based on completing the full sequence.':'No one will be moved. See Housing review after saving.'}</small></div>
  </details>`;
}
function placementButton(id) {
  return staged(id)?button('page:plan',icon('check',16)+'In planner','textbutton'):
    button('stage:'+id,deferred(id)?'Set aside':icon('plus',15)+'Stage a move','secondary');
}
function reviewCard(group) {
  const {members,blocks,warnings}=group;
  const pair=members.length===2;
  const b=members[0].bed;
  const reason=pair?(b.cellKey===members[1].bed.cellKey&&[...blocks,...warnings].includes('Same-cell restriction')?
    'Must be in different cells':'Must be in different modules'):escapeText(blocks[0]||warnings[0]);
  const more=[...blocks.slice(1),...warnings.slice(blocks.length?0:1)];
  const location=`${Demo.facilities[b.site]} · ${Demo.postLabel(b.floor)} · Module ${b.module}`;
  const rows=members.map(({id,bed})=>{
    const person=s.ids[id];
    return `<div class="review-member">
      ${button('current-check:'+bed.id,`<span class="avatar">${initials(person)}</span>
        <span><b>${escapeText(person.name)}</b><small>${id}</small></span>`,'identity')}
      <div class="move-to">${currentBedLink(bed,'review',true)}</div>
      <div class="actions">${button('current-check:'+bed.id,icon('info',16)+'See checks','textbutton')}
      ${placementButton(id)}</div></div>`;
  }).join('');
  return `<section class="panel review-card">
    <div class="review-reason"><div class="inline">
      <span class="review-icon">${icon(pair?'apart':blocks.length?'ban':'warn',22)}</span>
      <div><h2>${reason}</h2><p>${location}</p></div></div>
      ${pill(blocks.length?'Restriction':'Warning',blocks.length?'blocked':'amber')}</div>
      ${more.length?`<small>${more.map(escapeText).join(' · ')}</small>`:''}
      ${rows}
    </section>`;
}
function reviewResults() {
  const {site,kind,query,offset}=reviewFilter;
  const grouped=HousingReview.grouped(currentIssues()).filter(group=>{
    const b=group.members[0].bed;
    if(site>=0&&b.site!==site) return false;
    if(kind!=='all'&&(kind==='block')!==!!group.blocks.length) return false;
    const terms=[...group.blocks,...group.warnings,...group.members.flatMap(x=>
      [s.ids[x.id].name,x.id,locationPath(x.bed),cellLabel(x.bed)])].join(' ').toLowerCase();
    return query.toLowerCase().trim().split(/\s+/).every(word=>terms.includes(word));
  });
  const count=grouped.reduce((n,x)=>n+x.members.length,0);
  const perPage=12, last=offset+perPage;
  const pages=grouped.length>perPage?`<div class="review-paging">
    ${button('review-slice:'+Math.max(0,offset-perPage),icon('back',15)+'Previous','secondary',offset?'':'disabled')}
    <span>${1+offset/perPage} of ${Math.ceil(grouped.length/perPage)}</span>
    ${button('review-slice:'+last,'Next'+icon('arrow',15),'secondary',last>=grouped.length?'disabled':'')}</div>`:'';
  return !count?`<p class="panel empty">No matches. ${button('review-clear','Clear filters','textbutton')}</p>`:
    `<div class="between"><h3 role="status">${count.toLocaleString()} ${count===1?'person':'people'} flagged</h3>${pages}</div>
    ${grouped.slice(offset,last).map(reviewCard).join('')}${pages}`;
}
function reviewView() {
  const issues=currentIssues(), {site,kind,query}=reviewFilter;
  const heading=title('Housing review','Checks occupied beds against the current rules.',button('page:board',icon('building',17)+'Browse housing'));
  if(!issues.size) return heading+`<section class="panel review-clear">${icon('check',28)}<h2>No one flagged</h2>
    <p>${Object.keys(s.occupancy).length.toLocaleString()} people checked on the demo board.</p></section>`;
  const opts=(values,selected)=>values.map(([key,name])=>`<option value="${key}" ${key===selected?'selected':''}>${name}</option>`).join('');
  const filters=issues.size>3?`<div class="review-filters">
    <input id="review-query" type="search" placeholder="Find a person, location or reason" aria-label="Filter housing review" value="${escapeText(query)}">
    <select id="review-site" aria-label="Facility">${opts([[-1,'All facilities'],...Demo.facilities.map((v,i)=>[i,v])],site)}</select>
    <select id="review-kind" aria-label="Type of flag">${opts([['all','All flags'],['block','Restrictions'],['warn','Warnings only']],kind)}</select>
  </div>`:'';
  return heading+`<div class="review-container">${filters}<div id="review-results">${reviewResults()}</div></div>`;
}
function filterReview() {
  reviewFilter={kind:$('#review-kind').value,site:+$('#review-site').value,query:$('#review-query').value,offset:0};
  $('#review-results').innerHTML=reviewResults();
}
