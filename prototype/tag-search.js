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

// A comma joins independent filters. Each hazard match carries the actual
// record's label and code so the result can explain why it was returned.
const findText=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
function searchParts(value) {
  const parts=[];
  let quoted=false,part='';
  for(let i=0;i<value.length;i++) {
    const char=value[i];
    if(char==='"') {
      if(quoted&&value[i+1]==='"') {part+='"';i++;}
      else quoted=!quoted;
    } else if(char===','&&!quoted) {parts.push(part);part='';}
    else part+=char;
  }
  return [...parts,part].map(p=>p.trim()).filter(Boolean);
}
function searchTerms(value) {
  return [...new Set(searchParts(value).map(findText))].map(raw=>{
    const field=/^(hazard|name|id|class|site|location|status):\s*(.+)$/.exec(raw);
    const text=field?field[2]:raw;
    return {field:field?.[1],text,words:text.split(' ')};
  });
}
function findCatalog(state) {
  const hazards=new Map(),exact=new Map();
  const codes=new Map();
  for(const [key,label] of Object.entries({...Demo.hazards,...state.extraHazards})) {
    const code=SampleHousing.hazardCodes[key]||'';
    const name=key==='K/S'&&label==='K/S'?'Keep separate':label;
    const compact=code.replace(/[^a-z0-9]/gi,'');
    const display=code&&name!==code?code+' · '+name:name;
    const info={key,name,display,code,search:findText(tagTerms(name,key))};
    hazards.set(key,info);
    if(code) codes.set(findText(code),new Set([key]));
    for(const value of [label,name,compact]) if(value) {
      const id=findText(value);
      if(!exact.has(id)) exact.set(id,new Set());
      exact.get(id).add(key);
    }
  }
  // A real code takes precedence over a punctuation-free alias.
  for(const [code,keys] of codes) exact.set(code,keys);
  return {hazards,exact};
}
function compileFind(state,terms,scope,mode) {
  const {hazards,exact}=findCatalog(state);
  const combine=mode==='any'?'some':'every';
  function person(p,where,facility,status) {
    if(!terms.length) return [];
    const fields={id:findText(p.id),name:findText(p.name),class:String(p.rank),
      location:findText(where),site:findText(facility),status:findText(status+' '+(p.reason||''))};
    const fieldsText=fields.id+' '+fields.name+' class '+fields.class+' '+fields.location+' '+fields.status;
    const own=p.hazards.map(h=>hazards.get(h)).filter(Boolean);
    const evidence=new Set();
    let matched=0;
    for(const {text,words,field} of terms) {
      const only=field==='hazard'||(!field&&scope==='hazards');
      const specific=field&&field!=='hazard';
      const codes=!specific&&exact.get(text);
      const found=specific?[]:own.filter(t=>codes?codes.has(t.key):words.every(w=>t.search.includes(w)));
      let ok;
      if(specific) ok=field==='class'?fields.class===text:words.every(w=>fields[field].includes(w));
      else if(only||codes) ok=!!found.length;
      else {
        ok=words.every(w=>fieldsText.includes(w)||own.some(t=>t.search.includes(w)));
        if(ok&&!found.length) {
          // A free-text query can combine a name with a hazard without a comma.
          for(const t of own) if(words.some(w=>!fieldsText.includes(w)&&t.search.includes(w))) found.push(t);
        }
      }
      if(ok) {
        matched++;
        for(const t of found) evidence.add(t.display);
        if(!found.length&&(!field||field==='status')&&words.every(w=>findText(p.reason).includes(w))) evidence.add(p.reason);
      } else if(mode==='all') return null;
    }
    return matched?[...evidence]:null;
  }
  function place(text,site) {
    const location=findText(text);
    return terms[combine](({field,words})=>{
      if(field&&field!=='site'&&field!=='location') return false;
      const hay=field==='site'?findText(site):location;
      return words.every(w=>hay.includes(w));
    });
  }
  return {person,place};
}

function findHelp(id) {
  const hint=SampleHousing.policy?'Use commas to combine names, hazards or locations.':
    'Combine terms with commas, like <b>Medical review, K/S</b>';
  return `<div class="find-tools">
    <small id="${id}-hint" class="find-hint">${hint}</small>
    ${button('find-catalog',icon('tag',15)+'Choose hazards','textbutton','aria-expanded="false" aria-controls="'+id+'-panel"')}
    </div><div id="${id}-panel" class="find-panel" hidden></div>`;
}
function findHazards(action,btn) {
  const field=dialog.open?$('#find'):$('#lookup');
  const panel=$('#'+field.id+'-panel');
  const toggle=panel.previousElementSibling.querySelector('button');
  if(action==='find-catalog') {
    panel.hidden=!panel.hidden;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden) {
      panel.replaceChildren();
      field.focus();
      return;
    }
    const listId=field.id+'-hazards';
    const tags=[...findCatalog(s).hazards.values()].sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}));
    panel.innerHTML=`${tagSearchField(field.id+'-filter',listId,'Hazard name or code')}
      <div id="${listId}" role="group" aria-label="Hazards">${tags.map(({key,name,display,code})=>
        button('find-tag',`<span class="tag-check"></span><span>${escapeText(display)}</span>`,'intake-option',
          tagAttributes(name,key)+' data-key="'+escapeText(key)+'" data-term="'+escapeText(code||name)+'"')).join('')}</div>
      <small class="tag-empty" hidden>No matching hazards.</small>
      <div class="between wrap"><small role="status" class="find-total"></small>${button('find-catalog','Done','textbutton')}</div>`;
    const input=panel.querySelector('input');
    filterTagChoices(input);
    input.focus();
  } else {
    const parts=searchParts(field.value),{exact}=findCatalog(s);
    const kept=parts.filter(p=>!exact.get(findText(p).replace(/^hazard:\s*/,''))?.has(btn.dataset.key));
    if(kept.length===parts.length) kept.push(btn.dataset.term);
    field.value=kept.map(p=>/[",]/.test(p)?'"'+p.replaceAll('"','""')+'"':p).join(', ');
    const target=dialog.open?$('#matches'):$('#lookup-results');
    if(target.dataset.scope==='places') target.dataset.scope='all';
    matches(field.value);
    panel.querySelector('input').select();
  }
  syncFindHazards(field);
}
function syncFindHazards(field) {
  const panel=$('#'+field.id+'-panel');
  if(!panel||panel.hidden) return;
  const {exact}=findCatalog(s);
  const chosen=new Set(searchTerms(field.value).filter(t=>!t.field||t.field==='hazard')
    .flatMap(t=>[...(exact.get(t.text)||[])]));
  for(const btn of panel.querySelectorAll('[data-key]')) {
    const on=chosen.has(btn.dataset.key);
    btn.setAttribute('aria-pressed',String(on));
    btn.querySelector('.tag-check').innerHTML=on?icon('check',15):'';
  }
  panel.querySelector('.find-total').textContent=chosen.size+' selected';
}
