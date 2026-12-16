"""Walk all demo modules and compare the DOM with the data at desktop and phone widths."""
from pathlib import Path
from playwright.sync_api import sync_playwright

INDEX = Path(__file__).resolve().parents[1] / "Housing-Demo.html"

CHECK = """
() => {
  const problems = [];
  const all = selector => [...document.querySelectorAll(selector)];
  const hit = key => {
    const button=document.querySelector('[data-act="'+key+'"]');
    if(!button) throw Error('Missing button '+key);
    button.click();
  };
  const fits = key => {
    if(document.documentElement.scrollWidth>innerWidth) problems.push(key+' page scrolls sideways');
    const overflow=all('main button,.room, .bed-value, .unit-counts, .layer-options,.chart-point').filter(el=>
       el.clientWidth && el.scrollWidth>el.clientWidth+2 && el.getBoundingClientRect().width
    );
    if (overflow.length) problems.push(key+' overflowing '+overflow[0].className+' '+overflow[0].textContent);
  };
  hit('page:board');
  let modules=0, beds=0, cells=0;
  for(const [i,facility] of Demo.facilities.entries()) {
    hit('facility:'+i);
    for(const f of s.floors.filter(f=>f.site===i)) {
      hit('floor:'+f.number);
      for(const uid of f.modules) {
        hit('unit:'+uid);
        const m=s.units[uid];
        const rendered=all('.bed-choice').map(b=>b.dataset.act.slice(5));
        const active=all('.board-path [aria-pressed=true]').map(b=>b.dataset.act);
        if(active.join()!==['facility:'+i,'floor:'+f.number,'unit:'+uid].join()) problems.push(uid+' incorrect path');
        if(rendered.join()!==m.beds.map(b=>b.id).join()) problems.push(uid+' incorrect beds');
        if(all('.room').length!==m.rooms.length) problems.push(uid+' incorrect cells');
        for(const d of all('details.dorm')) d.open=true;
        modules++;beds+=rendered.length;cells+=m.rooms.length;
        fits(uid);
        if(!m.rooms.length) continue;
        hit('mode:cells');
        if(all('.cell-tile').length!==m.size || all('.bed-marks i').length!==m.beds.length) problems.push(uid+' map mismatch');
        fits(uid+' map');
        hit('mode:beds');
        document.querySelector('#open-only').click();
        const openLabels=all('.bed-choice').map(b=>b.dataset.act.slice(5));
        const vacant=Demo.capacity(m,s.occupancy).free?
          m.beds.filter(b=>!b.closed&&!b.unverified&&!s.occupancy[b.id]).map(b=>b.id):[];
        if(openLabels.join()!==vacant.join()) problems.push(uid+' incorrect opening filter');
        document.querySelector('#open-only').click();
      }
    }
  }
  hit('page:trends');
  const choices=[[],['high'],['tag/Tier jumper safe'],['tag/Wheelchair accessible'],
    ['tag/Lower bunk','tag/Tier jumper safe']];
  for(const tags of choices) for(const mode of tags.length>1?['all','any']:['all']) {
    if(trend.key.tags.length) hit('clear-tags');
    for(const t of tags) hit('trend-tag:'+trendChoices.indexOf(t));
    if(tags.length>1) hit('trend-mode:'+mode);
    const key=Trends.selection(tags,mode);
    for(let rank=0;rank<=6;rank++) {
      hit('trend-class:'+rank);
      fits(Trends.label(key)+' class '+rank);
      const selected=all('#trend-options button[aria-pressed=true]').map(b=>trendChoices[+b.dataset.act.split(':')[1]]);
      if(selected.sort().join()!==[...tags].sort().join()||trend.key.mode!==mode||
        !document.querySelector('[data-act="trend-class:'+rank+'"][aria-pressed=true]')) problems.push('lost filter '+selected);
      for(const button of all('.trend-unit button[data-act^="trend-board:"]:last-child')) {
        const uid=button.dataset.act.split(':')[1];
        const open=button.parentNode.querySelector(':scope > b').textContent;
        const expected=open==='Full'?0:parseInt(open);
        const beds=s.units[uid].beds.filter(b=>Trends.includes(s,b,key,rank));
        if(Demo.capacity(s.units[uid],s.occupancy,beds).free!==expected) problems.push(uid+' trend mismatch');
      }
    }
  }
  return {problems,modules,beds,cells};
}
"""

if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            for width, size in [(1366,100), (360,100), (1366,150), (320,200)]:
                page = browser.new_page(viewport={"width": width, "height": 820})
                errors = []
                page.on("pageerror", lambda err: errors.append(str(err)))
                if size!=100:
                    page.add_init_script(f"localStorage.setItem('housing-demo.text-size','{size}')")
                page.goto(INDEX.as_uri())
                assert page.locator("html").get_attribute("data-text-size")==str(size)
                results = page.evaluate(CHECK)
                assert not errors, errors
                assert not results["problems"], results["problems"][:12]
                assert (results["modules"],results["beds"],results["cells"]) == (27,817,329)
                print(width, f"{size}%", results)
                page.close()
        finally:
            browser.close()
