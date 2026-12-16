/* Search names, source codes and familiar spellings without changing tag identities. */
function tagSearch(query,partial=false) {
  const words=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const terms=words(query);
  return value=>{
    if(!terms.length) return true;
    const keys=words(value);
    // A single letter in "Group A" must match a word of its own.
    return terms.every(term=>keys.some(key=>terms.length>1&&term.length===1?key===term:
      partial&&term.length>=3?key.includes(term):key.startsWith(term)));
  };
}
function tagTerms(label,key) {
  const code=key&&SampleHousing.hazardCodes[key]||'';
  const alias=label==='Protective custody'?'protected custody':key==='K/S'?'keep separate enemy list enemies':'';
  return [label,code,code.replace(/[^a-z0-9]/gi,''),alias].join(' ');
}
function tagAttributes(label,key) {
  const code=key&&SampleHousing.hazardCodes[key]||'';
  return `data-tag-terms="${escapeText(tagTerms(label,key))}" data-label="${escapeText(label.toLowerCase())}" data-code="${escapeText(code.toLowerCase())}"`;
}
function tagSearchField(id,target,hint,focus=false) {
  return `<div class="tag-filter"><label class="rule-search">${icon('search',17)}
    <input type="search" id="${id}" aria-label="${hint}" placeholder="${hint}" aria-controls="${target}"
      data-tag-search autocomplete="off" spellcheck="false" ${focus?'autofocus':''}></label>
    <small role="status"></small></div>`;
}
const promotedChoice=new WeakMap();
function filterTagChoices(input) {
  const list=document.getElementById(input.getAttribute('aria-controls'));
  const query=input.value.trim().toLowerCase(), matches=tagSearch(query,true);
  const previous=promotedChoice.get(list);
  if(previous&&previous.item.parentNode===list) list.insertBefore(previous.item,previous.next);
  promotedChoice.delete(list);
  let count=0,byCode,byName;
  for(const b of list.querySelectorAll('[data-tag-terms]')) {
    b.hidden=!matches(b.dataset.tagTerms);
    if(b.hidden) continue;
    count++;
    if(query&&query===b.dataset.code) byCode=b;
    if(query&&query===b.dataset.label) byName=b;
  }
  // An exact code must win over a longer code or a partial name when pressing Enter.
  const first=byCode||byName;
  if(first&&first!==list.firstElementChild) {
    promotedChoice.set(list,{item:first,next:first.nextSibling});
    list.prepend(first);
  }
  const status=input.closest('.tag-filter').querySelector('[role=status]');
  status.textContent=query?count+(count===1?' match':' matches'):count+(count===1?' tag':' tags');
  list.nextElementSibling.hidden=count>0;
  list.scrollTop=0;
}
function tagSearchKey(event) {
  const input=event.target;
  if(event.isComposing) return;
  if(event.key==='Escape'&&input.value) {
    event.preventDefault();
    input.value='';
    filterTagChoices(input);
    return;
  }
  if(event.key!=='Enter'&&event.key!=='ArrowDown') return;
  event.preventDefault();
  const list=document.getElementById(input.getAttribute('aria-controls'));
  const first=list.querySelector('[data-tag-terms]:not([hidden])');
  if(!first||first.disabled||event.repeat) return;
  if(event.key==='ArrowDown'||!input.value.trim()) first.focus();
  else {
    first.click();
    if(document.activeElement===input) input.select();
  }
}
function browseBedTags(title,items,action,current) {
  const choices=items.map(({t,i})=>button(action+':'+i,icon(t===current?'check':'tag',15)+escapeText(t),
    'tag-choice'+(t===current?' include':''),tagAttributes(t))).join('');
  modal(title,`${tagSearchField('bed-tag-search','bed-tag-options','Search bed tags',true)}
    <div class="tag-row assigned-list" id="bed-tag-options">${choices}</div>
    <small class="tag-empty" hidden>No matching tags.</small>`);
  filterTagChoices($('#bed-tag-search'));
}
