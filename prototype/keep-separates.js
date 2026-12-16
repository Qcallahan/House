/* Browse the relationship data independently from the shared rule. */
let ksFilter, ksDraft;
const ksRule=()=>Demo.enemyRule(s);
const separationLabel=r=>r.level==='module'?'Different modules':'Different cells';
const ksLocation=id=>s.locations[current(id)];
function ksRecords(list='all',query='') {
  ksFilter={list,query,page:0};
  modal('Keep-separate records',`<section class="ks-screen">
    <input type="search" id="ks-query" placeholder="Search either name or ID" aria-label="Search either name or ID" value="${escapeText(query)}" autocomplete="off" autofocus>
    <div class="ks-tabs" role="group" aria-label="Filter records">
      ${Object.entries({all:'All pairs',pending:'To verify'}).map(([key,title])=>
        segment('ks-list:'+key,title,key===list)).join('')}</div>
    <div id="ks-results"></div>
  </section>`,button('close','Done','textbutton')+button('ks-new',icon('plus',16)+'Add keep-separate','primary'));
  ksResults();
}
function ksResults() {
  const {list,query,page}=ksFilter;
  const pending=list==='pending';
  const records=pending?s.people.filter(p=>Demo.enemyListStatus(s,p)).map(({id})=>({id})):s.separationRecords;
  const words=query.trim().toLowerCase().split(/\s+/);
  const rows=records.filter(row=>{
    const haystack=[row.id,s.ids[row.id]?.name,row.other,s.ids[row.other]?.name].join(' ').toLowerCase();
    return words.every(term=>haystack.includes(term));
  });
  const size=8,start=page*size,end=Math.min(start+size,rows.length);
  const person=id=>`<span class="ks-name"><b>${escapeText(s.ids[id]?.name||'Unknown person')}</b><small>${escapeText(id)}</small></span>`;
  const shown=rows.slice(start,end).map(({id,other})=>pending?
    button('ks-verify:'+id,person(id)+pill('Verify list','amber')+icon('next',15),'ks-row pending'):
    button('ks-record:'+id+'|'+other,person(id)+icon('apart',17)+person(other)+icon('next',15),'ks-row')).join('');
  const pages=rows.length>size?`<div class="inline">${button('ks-page:'+(page-1),icon('back',16),'iconbutton','aria-label="Previous records"'+(!page?' disabled':''))}
    ${button('ks-page:'+(page+1),icon('next',16),'iconbutton','aria-label="Next records"'+(end===rows.length?' disabled':''))}</div>`:'';
  $('#ks-results').innerHTML=`<div class="between ks-total"><small role="status">${rows.length?countText(start+1)+'–'+countText(end)+' of '+countText(rows.length)+(pending?' to verify':' pairs'):'No matches'}</small>${pages}</div>
    ${shown||'<p>Try another name or ID.</p>'}`;
}
function ksPerson(id) {
  const p=s.ids[id],b=ksLocation(id);
  return `<div class="ks-person"><div class="inline"><span class="avatar">${p?initials(p):'?'}</span>
    <span><b>${escapeText(p?.name||'Unknown person')}</b><small>${escapeText(id)} · ${b?cellLabel(b):p?'Intake':'Location unknown'}</small></span></div>
    ${b?currentBedLink(b,'records'):''}</div>`;
}
function ksRecord(id,other) {
  const back=button('ks-back',icon('back',15)+'Back to records','textbutton');
  const rule=ksRule();
  if(!other) {
    modal('Verify K/S list',ksPerson(id)+callout('Confirm the named list before placement. Known restrictions still apply.','warn'),
      back+(s.ids[id].created?button('stage:'+id,'View intake','primary'):''));
    return;
  }
  const b=ksLocation(id);
  const entry=b&&Demo.separationReview(s,s.ids[id],b,s.occupancy).find(x=>x.id===other);
  const status=entry&&entry.place?(entry.applies?entry.conflict?'Current housing conflicts with this rule.':entry.reason:'Exception · '+entry.reason):
    'Check both locations when a bed is proposed.';
  modal('Keep-separate record',ksPerson(id)+ksPerson(other)+callout(escapeText(status),entry?.applies&&entry.conflict?'warn':'info')+
    `<div class="ks-policy"><small>Keep-separate</small><b>${separationLabel(rule)}</b>
    <small>${escapeText(policyScope(rule)||'All beds')}</small></div>`,
    back+(entry?.applies&&entry.conflict?button('page:review','Housing review','primary'):button('close','Done','primary')));
}
function ksNew() {
  const {ids}=ksDraft;
  const field=(id,i)=>`<div class="ks-pick"><label for="ks-name-${i}">${i?'Keep apart from':'Person'}</label>
    ${id?button('ks-clear:'+i,`<span>${escapeText(s.ids[id].name)}<small>${id}</small></span>${icon('x',16)}`,'pick selected-person'):
      `<input type="search" id="ks-name-${i}" data-ks="${i}" placeholder="Search name or ID" autocomplete="off" ${i===ids.findIndex(x=>!x)?'autofocus':''}>
        <div class="ks-options" id="ks-options-${i}"></div>`}</div>`;
  const duplicate=ids.every(Boolean)&&Demo.relatedPeople(s,s.ids[ids[0]]).includes(ids[1]);
  modal('Add keep-separate',`<div class="ks-create">
    ${ids.map(field).join('')}
    <div class="ks-policy">${enemySentence(ksRule())}<small>${escapeText(policyScope(ksRule()))}</small></div>
    ${duplicate?callout('These people already have a keep-separate record.','warn'):
      '<small>Both profiles will show K/S. Saving clears the current proposal.</small>'}
    </div>`,button('ks-back',icon('back',15)+'Back','textbutton')+
    button('ks-save','Save record','primary',!duplicate&&ids.every(Boolean)?'':'disabled'));
}
function ksInput(input) {
  if(input.id==='ks-query') {
    ksFilter.query=input.value;ksFilter.page=0;ksResults();return;
  }
  const i=+input.dataset.ks, words=input.value.trim().toLowerCase().split(/\s+/);
  const rows=s.people.filter(p=>!ksDraft.ids.includes(p.id)&&words.every(term=>(p.name+' '+p.id).toLowerCase().includes(term))).slice(0,6);
  $('#ks-options-'+i).innerHTML=words[0]?rows.map(p=>{
    const b=ksLocation(p.id);
    return button('ks-pick:'+i+'|'+p.id,`<span>${escapeText(p.name)}<small>${p.id} · ${b?cellLabel(b):'Intake'}</small></span>${icon('plus',16)}`,'pick');
  }).join('')||'<small>No other people found.</small>':'';
}
function ksAction(action,arg) {
  switch(action) {
    case 'ks-open':ksRecords(arg);break;
    case 'ks-list':ksRecords(arg,ksFilter.query);break;
    case 'ks-page':ksFilter.page=+arg;ksResults();dialog.scrollTop=0;break;
    case 'ks-back':{
      const {list,query,page}=ksFilter;
      ksRecords(list,query);ksFilter.page=page;ksResults();break;
    }
    case 'ks-record':ksRecord(...arg.split('|'));break;
    case 'ks-verify':ksRecord(arg);break;
    case 'ks-new':
      ksDraft={ids:['','']};ksNew();break;
    case 'ks-pick':{
      const [i,id]=arg.split('|');ksDraft.ids[i]=id;ksNew();break;
    }
    case 'ks-clear':ksDraft.ids[+arg]='';ksNew();break;
    case 'ks-save':{
      const [id,other]=ksDraft.ids;
      Demo.addSeparation(s,id,other);
      invalidate();render();
      ksFilter={list:'all',query:id,page:0};
      ksRecord(id,other);break;
    }
  }
}
