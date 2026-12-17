"""Exercise compiled previews with synthetic catalogs and sheets, without using policy/local.json."""
import json
from pathlib import Path
import sys
import tempfile
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
from policy_test import large_policy, policy


def check_sheet_preview(page, uri, mapping):
    page.set_default_timeout(4000)
    page.goto(uri)
    actual = page.evaluate("""()=>Object.fromEntries(s.beds.map(b=>[b.id,{
        title:b.title, tags:Demo.locationTags(s,b).slice(2).map(t=>t.key)
    }]))""")
    assert actual.keys()==mapping.keys()
    for key,item in actual.items():
        assert item["title"]==mapping[key]["title"] and item["tags"]==mapping[key]["tags"],key
    nav=page.get_by_role("navigation",name="Main")
    nav.locator('[data-act="page:tag"]').click()
    page.fill("#title-search","W/3/ROSE")
    page.locator(".title-row:visible").click()
    assert page.locator(".editor-panel h2").inner_text()=="Example shared, two modules"
    assert page.evaluate("editor.tag==='Tier jumper safe' && editor.cells.size===7")
    assert page.locator(".grant-row b").all_inner_texts()==["14 of 36 beds","21 of 66 beds"]
    nav.locator('[data-act="page:rules"]').click()
    assert page.locator("#rule-filter").is_visible()
    nav.locator('[data-act="page:tag"]').click()
    assert page.input_value("#title-search")=="W/3/ROSE"
    print("CSV preview matched every title and assigned tag across",len(actual),"beds.")


def exercise(page,uri,version):
    page.set_default_timeout(4500)
    errors = []
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda req:errors.append(req.url) if not req.url.startswith("file:") else None)
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    page.goto(uri)
    assert version in page.locator(".desk-footer").inner_text()
    assert page.evaluate("s.stage.length===0 && s.policies.length===116 && Object.keys(Demo.hazards).length===137")

    def click(*names):
        for name in names:
            page.locator(f'[data-act="{name}"]:visible').last.click()

    def search(term):
        box = page.locator("dialog[open] [data-tag-search]")
        box.fill(term)
        return box

    def fits():
        assert page.evaluate("""()=>{
          const root=document.querySelector('dialog[open]')||document.documentElement;
          return root.scrollWidth<=root.clientWidth+1 &&
            [...root.querySelectorAll('.tag-filter,.intake-option,.tag-options,.choice,.tag-row')].every(
              el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+2);
        }""")

    click("page:plan","intake-new")
    page.fill("#intake-name","Jordan Test")
    click("intake-sex:Female","intake-rank:1","intake-next")
    assert page.locator("#intake-tags button").count()==137
    assert page.locator("#intake-tags").evaluate("e=>e.scrollHeight>e.clientHeight*3")
    assert page.locator("#intake-tag-search").evaluate("el=>el===document.activeElement")
    results = page.locator("#intake-tags button:visible")
    for term,text in [("WCH","Wheelchair access"),("chair","Wheelchair"),("p/c","Protective custody"),
                      ("PC","Protective custody"),("ks","Enemy list"),("jmp","Tier jumper"),
                      ("evaluation","Évaluation"),("tag 130","Additional tag 130")]:
        search(term)
        assert results.count()==1 and text in results.first.inner_text(),(term,results.all_inner_texts())
    search("ZZ101").press("Enter")
    assert "Additional tag 101" in page.locator("#intake-picked").inner_text()
    q=search("no such option")
    assert page.locator(".tag-empty").is_visible()
    assert "Additional tag 101" in page.locator("#intake-picked").inner_text()
    q.press("Escape")
    assert not q.input_value() and results.count()==137
    search("ZZ130").press("ArrowDown")
    page.keyboard.press("Enter")
    assert page.locator("#intake-total").inner_text()=="2 selected"
    search("ZZ128").press("Enter")
    for width,percent in [(1366,100),(760,125),(390,150),(320,200)]:
        page.set_viewport_size(dict(width=width,height=800))
        page.evaluate("n=>document.documentElement.dataset.textSize=n",str(percent))
        fits()
    page.evaluate("document.documentElement.dataset.textSize=100")
    page.set_viewport_size(dict(width=1366,height=900))
    page.locator("#intake-picked button").filter(has_text="LongName").click()
    search("tag 130")
    click("intake-details","intake-next")
    assert page.input_value("#intake-tag-search")=="tag 130"
    assert page.locator("#intake-total").inner_text()=="2 selected"
    click("intake-save:stage")
    assert page.evaluate("s.people.at(-1).hazardRows.map(r=>r.HAZARD_TYPE)")==["ZZ101","ZZ130"]
    click("search")
    page.fill("#find","zz101, Additional tag 130")
    assert page.locator("#matches .pick").count()==1
    assert page.locator("#matches .find-evidence .pill").all_inner_texts()==[
        "ZZ101 · Additional tag 101","ZZ130 · Additional tag 130"]
    click("find-catalog")
    assert page.locator("#find-hazards [aria-pressed=true]").count()==2
    assert page.locator("#find-hazards button").count()==137
    page.fill("#find-filter","ZZ101")
    page.press("#find-filter","Enter")
    assert page.input_value("#find")=="Additional tag 130"
    page.press("#find-filter","Enter")
    assert page.input_value("#find")=="Additional tag 130, ZZ101"
    for width,percent in [(1366,100),(320,200)]:
        page.set_viewport_size(dict(width=width,height=800))
        page.evaluate("n=>document.documentElement.dataset.textSize=n",str(percent))
        fits()
    page.evaluate("document.documentElement.dataset.textSize=100")
    page.set_viewport_size(dict(width=1366,height=900))
    click("close")
    click("propose")
    assert page.evaluate("result.steps?.length===1 && Demo.replay(s,result.steps).ok")
    click("page:rules")
    page.fill("#rule-filter","ZZ130")
    click("unused-hazards")
    assert page.input_value("#unused-search")=="ZZ130"
    assert page.locator("#unused-list .pick:visible").count()==1
    search("zz129").press("Enter")
    assert "Évaluation" in page.locator("dialog").inner_text()
    search("bed 130").press("Enter")
    assert "Additional bed 130" in page.locator("dialog").inner_text()
    click("close","rule")
    search("ZZ129").press("Enter")
    search("bed 122").press("Enter")
    click("wizard-fallback:tags")
    for tag in (127,129):
        search("bed "+str(tag)).press("Enter")
    assert "2" in page.locator('[data-act="wizard-done"]').inner_text()
    click("wizard-done")
    assert "Additional bed 127" in page.locator("dialog").inner_text()
    click("close","page:trends")
    page.fill("#trend-search","bed 130")
    page.press("#trend-search","Enter")
    assert "Additional bed 130" in page.locator(".trend-focus").inner_text()
    page.fill("#trend-search","bed 129")
    page.press("#trend-search","Enter")
    assert page.locator(".trend-selected button").count()==2
    assert page.evaluate("trend.key.mode==='all'")
    click("trend-mode:any","metric:usable","weeks:4")
    assert page.evaluate("trend.key.mode==='any' && trend.metric==='usable' && chartSeries.length===4")
    fits()
    click("page:tag")
    page.fill("#title-search","Shared cells")
    page.locator(".title-row:visible").first.click()
    click("assigned-tags")
    search("bed 121").press("Enter")
    assert page.evaluate("editor.tag")=="Additional bed 121"
    click("browse-tags")
    fits()
    card=page.locator(".tag-bed-card").first
    card.click()
    assert page.locator("#one-bed-options button").count()>=130
    page.fill("#one-bed-search","bed 130")
    page.press("#one-bed-search","Enter")
    assert "Remove" in page.locator("#one-bed-impact").inner_text()
    page.set_viewport_size(dict(width=320,height=800))
    page.evaluate("document.documentElement.dataset.textSize=200")
    fits()
    click("bed-save")
    fits()
    assert page.locator(".tag-bed-card.edited").count()==1
    page.evaluate("document.documentElement.dataset.textSize=100")
    page.set_viewport_size(dict(width=1366,height=900))
    click("page:rules")
    assert page.locator("#rule-filter").is_visible()
    click("page:home","reset","restore")
    assert page.evaluate("s.stage.length===0 && s.policies.length===116 && !s.ids[s.examples[0]].hazards.includes('lower')")
    assert not errors,errors


if __name__=="__main__":
    html,_,report,_=policy.artifacts(large_policy(),policy.SHARED/"example-sheets")
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
        preview=Path(folder)/"Catalog.html"
        preview.write_bytes(html)
        browser=p.chromium.launch()
        try:
            for mode in ("light","dark"):
                page=browser.new_page(color_scheme=mode,viewport=dict(width=1366,height=900))
                exercise(page,preview.as_uri(),report["versionId"])
                page.close()
                print("Large policy preview passed in",mode,"mode.")
            sheets=policy.SHARED/"example-sheets"
            html,_,_,mapping=policy.artifacts(policy.read_config(sheets/"config.json"),sheets)
            preview.write_bytes(html)
            page=browser.new_page()
            check_sheet_preview(page,preview.as_uri(),json.loads(mapping)["byBed"])
            page.close()
        finally:
            browser.close()
