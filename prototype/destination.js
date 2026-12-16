/* Use the same module inspector for a current placement or a proposed destination.
   The current-placement view never projects a proposed move onto the board. */
function currentBedLink(b,source='review',showLabel=false) {
  const p=s.ids[s.occupancy[b.id]];
  const title=`${b.dorm?'Dorm':'Cell'} ${b.label} · Bed ${b.bed}`;
  const display=showLabel?`<span>${title}</span><em>Go to bed</em>`:'Go to bed';
  return button('destination:'+source+'|'+b.id,display+icon('next',14),'go-bed',
    `aria-label="Go to bed for ${escapeText(p.name)} · ${title}"`);
}
function openDestination(arg) {
  const [source,index]=arg.split('|');
  if(document.getElementById('destination')) return;
  const live=['review','checks','records'].includes(source);
  const alternative=source==='alternative'||source==='manual';
  const steps=alternative?comparison?.next.steps:result?.steps;
  const step=live?null:steps?.[+index];
  const target=s.locations[live?index:step?.to];
  const person=s.ids[live?s.occupancy[index]:step?.id];
  if(!target||!person) return;
  const replay=live?{ok:true,occupancy:s.occupancy}:Demo.replay(s,steps,alternative?
    {fixed:comparison.fixed,skipped:comparison.exclusions}:{fixed:locks,skipped});
  if(!replay.ok) { toast(replay.reason);return; }
  const targetLabel=live?'Current bed':source==='alternative'?'Alternative bed':'Suggested bed';
  const unit=s.units[target.unit];
  const roomByKey=new Map(unit.rooms.map(room=>[room.room,room]));
  const original=s.occupancy, proposed=replay.occupancy;
  const back={review:'Back to review',checks:'Back to checks',records:'Back to records',why:'Back to checks',current:'Back to comparison',alternative:'Back to comparison',
    preview:'Back to preview',manual:'Back to preview',approval:'Back to review'}[source]||'Back to plan';
  const overlay=document.createElement('dialog');
  overlay.id='destination';
  overlay.setAttribute('aria-labelledby','destination-title');
  const trigger=document.activeElement;
  let selected=target, after=false;
  const active=()=>after?proposed:original;
  const name=(bed,occ)=>s.ids[occ[bed.id]]?.name||availableStatus(bed,occ);
  const label=bed=>(bed.dorm?'Dorm ':'Cell ')+bed.label+' · Bed '+bed.bed;
  const diff=b=>original[b.id]!==proposed[b.id];
  const bedAction=b=>'look-bed:'+b.id;
  const findBed=b=>overlay.querySelector('.module-rooms [data-act="'+bedAction(b)+'"]');

  function bedTile(b,free) {
    const occupant=s.ids[active()[b.id]], open=vacancy(b,active())&&free>0;
    const isTarget=target.id===b.id, isSelected=selected.id===b.id;
    const hint=(isTarget?targetLabel+' · ':'')+label(b)+' · '+name(b,active());
    return button(bedAction(b),`<span>Bed ${b.bed}</span>
      <span class="bed-value">${icon(occupant?'user':open?'bed':'lock',15)}${escapeText(name(b,active()))}</span>
      ${isTarget?`<strong>${icon('pin',14)} ${live?'Current':'Suggested'}</strong>`:diff(b)?`<strong>${icon('plan',14)} Changing</strong>`:''}`,
      'bed-choice'+(isTarget?' target-bed':'')+(open?' open':occupant?'':' closed'),
      `aria-pressed="${isSelected}" aria-label="${escapeText(hint)}"`);
  }
  function mapRooms() {
    const info=Demo.capacity(unit,active());
    const rooms=unit.rooms.map(room=>`<section class="room ${room.dorm?'visit-dorm':''}">
      <h3>${room.dorm?'Dorm':'Cell'} ${room.label}
        ${room.beds.some(b=>b.id===target.id)?icon('pin',16):''}</h3>
      <div>${room.beds.map(b=>bedTile(b,info.free)).join('')}</div></section>`).join('');
    return `<section class="module-inspect" aria-label="Module beds">
      <div class="module-top"><h3>Module ${unit.code}</h3>
        <span>${info.used} occupied · ${info.free} open</span></div>
      <div class="module-rooms" tabindex="0" aria-label="All beds in module ${unit.code}">${rooms}</div></section>`;
  }
  function selectedRoom() {
    const b=selected, room=roomByKey.get(b.room), person=s.ids[active()[b.id]];
    const others=room.beds.filter(other=>other.id!==b.id);
    const status=diff(b)?`<div class="occupants" aria-label="Bed occupancy">
      <div class="${after?'':'chosen'}"><small>Current</small><b>${escapeText(name(b,original))}</b></div>
      ${icon('arrow',16)}
      <div class="${after?'chosen':''}"><small>After plan</small><b>${escapeText(name(b,proposed))}</b></div></div>`:
      `<p>${escapeText(name(b,active()))}</p>`;
    const othersList=others.length?`<section class="cell-peers"><h3>${room.dorm?'Other beds in dorm ':'Other beds in cell '}${b.label}</h3>
      <div>${others.map(t=>button(bedAction(t),`<span>Bed ${t.bed}</span><b>${escapeText(name(t,active()))}</b>${icon('next',14)}`,'peer-bed')).join('')}</div></section>`:
      '<p class="only-bed">This is the only bed in this cell.</p>';
    return `<section class="picked-room" aria-label="Selected bed" tabindex="-1">
      <div class="visit-label">${b===target?icon('pin',15)+targetLabel:button('target-bed',icon('back',15)+'Return to '+label(target),'textbutton')}</div>
      <div class="between wrap"><h2>${label(b)}</h2>
        ${button('in-module','Show in module'+icon('down',14),'textbutton in-module')}</div>${status}
      ${person?`<details class="inspect-profile"><summary>${icon('user',15)} View ${escapeText(person.name)}’s profile</summary>
        ${after?'<small>Enemy locations reflect the proposal. History shows recorded stays.</small>':''}
        ${profile(person,active())}</details>`:''}
      ${othersList}
      <section class="place-info"><h3>Bed tags</h3>
        <div class="tag-list">${Demo.locationTags(s,b).map(t=>factTag(t,true)).join('')}</div></section>
    </section>`;
  }
  function renderDestination() {
    overlay.innerHTML=`<header class="visit-heading">
      <div><h2 id="destination-title">${targetLabel} for ${escapeText(person.name)}</h2>
        <p>${escapeText(locationPath(target))}</p></div>
      ${button('leave-bed',icon('back',16)+back,'secondary','autofocus')}</header>
      ${live?`<div class="visit-toolbar"><span class="inline">${icon('bed',16)}Current housing</span>
        ${button('locate:'+target.id,icon('building',15)+'Open on board','textbutton')}</div>`:
        `<div class="visit-toolbar"><div class="inline">${moveOrigin(step)}<span>Move ${+index+1} of ${steps.length}</span></div>
        <div class="segmented" role="group" aria-label="Occupancy">
          ${segment('census:current','Current',!after)}${segment('census:after','After plan',after)}</div></div>`}
      <div class="visit-body">${selectedRoom()}${mapRooms()}</div>`;
  }
  function revealBed() {
    const tile=findBed(selected), scroller=overlay.querySelector('.module-rooms');
    const top=tile.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
    scroller.scrollTop+=top-(scroller.clientHeight-tile.offsetHeight)/2;
  }
  overlay.addEventListener('click',event=>{
    const hit=event.target.closest('button[data-act]');
    if(!hit||hit.dataset.act.startsWith('locate:')) return;
    event.stopPropagation();
    const [action,value]=hit.dataset.act.split(':');
    if(action==='leave-bed') {overlay.close();return;}
    if(action==='in-module') {
      const tile=findBed(selected);
      tile.focus({preventScroll:true});
      tile.scrollIntoView({block:'center'});
      return;
    }
    if(action==='census') {
      after=value==='after';
      renderDestination();revealBed();
      overlay.querySelector('[data-act="'+hit.dataset.act+'"]').focus({preventScroll:true});
      return;
    }
    if(action!=='look-bed'&&action!=='target-bed') return;
    const previous=selected;
    selected=action==='target-bed'?target:s.locations[value];
    findBed(previous).setAttribute('aria-pressed','false');
    findBed(selected).setAttribute('aria-pressed','true');
    const fromMap=hit.closest('.module-rooms');
    overlay.querySelector('.picked-room').outerHTML=selectedRoom();
    if(!fromMap) revealBed();
    if(!fromMap||matchMedia('(max-width:760px)').matches) {
      overlay.scrollTop=0;
      overlay.querySelector('.picked-room').focus({preventScroll:true});
    }
  });
  overlay.addEventListener('close',()=>{
    overlay.remove();
    if(trigger?.isConnected) trigger.focus({preventScroll:true});
  },{once:true});
  renderDestination();
  document.body.append(overlay);
  overlay.showModal();
  revealBed();
}
