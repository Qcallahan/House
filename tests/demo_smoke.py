"""Run with Python and Playwright Chromium. No web server or live data required."""
from pathlib import Path
from playwright.sync_api import sync_playwright

INDEX = Path(__file__).resolve().parents[1] / "Housing-Demo.html"


def navigation_tour(page):
    page.set_default_timeout(3500)
    page.goto(INDEX.as_uri())
    nav=page.get_by_role("navigation",name="Main")
    destinations=["page:board","page:plan","page:trends","page:rules","page:tag"]

    def check_nav(active=None):
        assert nav.locator("button").evaluate_all("links=>links.map(el=>el.dataset.act)")==destinations
        assert not page.locator('[data-act="tools"]').count()
        if active:
            assert nav.locator("[aria-current]").get_attribute("data-act")==active

    def click(*actions):
        for action in actions:
            page.locator(f'[data-act="{action}"]:visible').first.click()

    def sizes():
        for width in (1440,1105,1090,1024,930,900,802,768,600,514,450,390,320):
            page.set_viewport_size(dict(width=width,height=830))
            assert page.evaluate("""()=>{
              const root=document.documentElement;
              const controls=document.querySelectorAll('.topline,.topline button,.entry,.page-title button,.desk-footer');
              for(const size of [100,125,150,175,200]) {
                root.dataset.textSize=size;
                if(root.scrollWidth>innerWidth+1||[...controls].some(el=>el.clientWidth && el.scrollWidth>el.clientWidth+2))
                  return false;
              }
              root.dataset.textSize=100;
              return true;
            }"""),width

    check_nav()
    sizes()
    click("guide","close","reset","close","page:tag")
    check_nav("page:tag")
    assert page.locator("#title-search").is_visible()
    sizes()
    click("page:rules")
    check_nav("page:rules")
    assert page.locator("#rule-filter").is_visible()
    sizes()
    page.fill("#rule-filter","Tier jumper")
    click("page:tag")
    check_nav("page:tag")
    page.fill("#title-search","W/3/ROSE")
    assert page.locator(".title-row:visible").count()==1
    assert "tier jumper" in page.locator(".title-row:visible").inner_text()
    click("page:rules","page:tag")
    assert page.input_value("#title-search")=="W/3/ROSE"
    click("page:rules")
    check_nav("page:rules")
    assert page.input_value("#rule-filter")=="Tier jumper"
    assert page.locator(".match-row:visible").count()==1
    click("page:board","page:review")
    check_nav("page:board")
    click("page:plan","search")
    assert page.locator("#find").is_visible()
    page.keyboard.press("Escape")
    page.keyboard.press("Control+k")
    assert page.locator("#find").is_visible()
    page.keyboard.press("Escape")
    click("page:home")
    check_nav()
    print("Home, section navigation, shortcuts, guide and reset passed from 100% through 200%.")


def theme_tour(page):
    page.set_default_timeout(3500)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
    toggle=page.get_by_role("button",name="Night mode")

    def check(mode):
        page.wait_for_function("mode=>getComputedStyle(document.documentElement).colorScheme===mode",arg=mode)
        assert toggle.get_attribute("aria-pressed")==str(mode=="dark").lower()
        assert toggle.locator("svg:visible").count()==1
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    page.goto(INDEX.as_uri())
    check("dark")
    dark_bg=page.locator("body").evaluate("e=>getComputedStyle(e).backgroundColor")
    page.emulate_media(color_scheme="light")
    check("light")
    assert page.locator("body").evaluate("e=>getComputedStyle(e).backgroundColor")!=dark_bg
    page.locator('[data-act="page:rules"]').click()
    page.fill("#rule-filter","protective")
    toggle.press("Space")
    check("dark")
    assert page.input_value("#rule-filter")=="protective"
    assert page.evaluate("Object.keys(localStorage).join()==='housing-demo.theme'")
    page.reload()
    check("dark")
    page.locator('[data-act="page:plan"]').click()
    page.locator('[data-act="propose"]').click()
    plan=page.evaluate("result.steps")
    toggle.click()
    check("light")
    assert page.evaluate("result.steps")==plan
    page.emulate_media(color_scheme="dark")
    page.reload()
    check("light")
    page.set_viewport_size(dict(width=320,height=730))
    page.locator('[data-act="page:board"]').click()
    toggle.click()
    check("dark")
    assert page.evaluate("""()=>new Set(['.open','.closed',':not(.open,.closed,.needs-review)']
        .map(s=>getComputedStyle(document.querySelector('.bed-choice'+s)).backgroundColor)).size===3""")
    page.add_init_script("""Object.defineProperty(window,'localStorage',{
        get(){throw new DOMException('Storage disabled','SecurityError')}
    })""")
    page.reload()
    check("dark")
    toggle.click()
    check("light")
    assert not errors,errors
    print("Night mode, system preference, saved choice, keyboard, workflow state and blocked storage passed.")


def text_size_tour(page):
    page.set_default_timeout(3500)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
    page.goto(INDEX.as_uri())
    toggle=page.get_by_role("button",name="Text size",exact=True)
    menu=page.locator("#text-size")
    increase=menu.get_by_role("button",name="Increase text size")
    decrease=menu.get_by_role("button",name="Decrease text size")
    reset=menu.get_by_role("button",name="Reset to 100%")

    def click(act):
        page.locator(f'[data-act="{act}"]:visible').first.click()

    def fits():
        assert page.evaluate("""()=>{
          const root=document.querySelector('dialog[open]')||document.documentElement;
          return root.scrollWidth<=root.clientWidth+1 &&
            [...root.querySelectorAll('button,.match-grid,.move-route,.tag-fields,.size-stepper,.modal-body,.layer-options')]
              .every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+3)
        }""")

    click("page:rules")
    page.fill("#rule-filter","protective")
    toggle.press("Enter")
    assert decrease.is_disabled() and reset.is_disabled()
    for size in (125,150,175,200):
        increase.press("Enter")
        assert menu.locator("output").inner_text()==str(size)+"%"
        assert page.evaluate("getComputedStyle(document.body).fontSize")==f"{size*16//100}px"
        assert page.input_value("#rule-filter")=="protective"
        fits()
    assert increase.is_disabled()
    page.keyboard.press("Escape")
    assert not menu.is_visible()
    page.reload()
    assert page.locator("html").get_attribute("data-text-size")=="200"
    for width in (1366,768,390,320):
        page.set_viewport_size(dict(width=width,height=760))
        click("page:rules")
        fits()
        click("rule")
        fits()
        page.keyboard.press("Escape")
        click("page:trends")
        assert page.locator("[data-point]").count()==12
        assert page.evaluate("""()=>{
          const dates=[...document.querySelectorAll('.chart-point text')].map(t=>t.getBoundingClientRect());
          return dates.length>=2 && dates.every((d,i)=>!i||d.left>=dates[i-1].right);
        }""")
        fits()
    click("page:plan")
    click("propose")
    fits()
    plan=page.evaluate("result.steps")
    toggle.click()
    decrease.click()
    assert menu.locator("output").inner_text()=="175%"
    reset.click()
    assert menu.locator("output").inner_text()=="100%"
    assert page.evaluate("result.steps")==plan
    page.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('Disabled')}})")
    page.reload()
    toggle.click()
    increase.click()
    assert menu.locator("output").inner_text()=="125%"
    assert not errors,errors
    print("Text scaling, keyboard, storage, chart labels and responsive layouts passed.")


def search_and_trends(page):
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.set_default_timeout(4000)
    page.goto(INDEX.as_uri())
    def click(*actions):
        for action in actions:
            page.locator(f'[data-act="{action}"]:visible').first.click()
    def type_tag(name):
        page.fill("#trend-search",name)
        page.press("#trend-search","Enter")
    click("find-catalog")
    for term in ("Medical","ks"):
        page.fill("#lookup-filter",term)
        page.press("#lookup-filter","Enter")
    assert page.input_value("#lookup")=="MED, K/S"
    assert page.locator(".find-total").inner_text()=="2 selected"
    page.locator("#lookup-panel [data-act=find-catalog]").click()
    results=page.locator("#lookup-results .pick")
    assert results.count()==page.evaluate("s.people.filter(p=>p.hazards.includes('medical')&&p.hazards.includes('K/S')).length")
    assert "Rowan Brooks" in results.first.inner_text()
    expected=["MED · Medical review","K/S · Keep separate"]
    assert results.first.locator(".find-evidence .pill").all_inner_texts()==expected
    click("find-scope:hazards","find-join:any")
    assert results.count()==30
    first=results.first.inner_text()
    click("find-page:1")
    assert first!=results.first.inner_text()
    click("find-page:0","find-join:all")
    page.fill("#lookup","MED, not-a-hazard")
    assert not results.count()
    page.fill("#lookup","")
    page.fill("#lookup","name:Rowan, hazard:KS, class:2")
    assert results.first.locator(".find-evidence").inner_text()==expected[1]
    page.fill("#lookup","site:Willow, location:ELM")
    click("find-scope:places")
    assert "Willow ELM" in results.first.inner_text()
    page.fill("#lookup","")
    click("page:plan","search")
    page.fill("#find","medical review, k/s")
    assert page.locator("#matches .pick").first.locator(".find-evidence .pill").all_inner_texts()==expected
    page.press("#find","ArrowDown")
    assert page.evaluate("document.activeElement.matches('#matches .pick')")
    click("close","add")
    page.fill("#find","MED, K/S")
    click("find-scope:hazards","multiple")
    assert page.input_value("#find")=="MED, K/S"
    rows=page.locator("#matches .pick")
    rows.first.click()
    page.fill("#find","K/S, WCH")
    click("find-join:any","review-batch","back-batch")
    assert page.input_value("#find")=="K/S, WCH"
    assert page.evaluate("batchChoice.size===1 && $('#matches').dataset.join==='any' && $('#matches').dataset.scope==='hazards'")
    page.locator('dialog [data-act="intake-new"]').click()
    click("intake-back")
    assert page.input_value("#find")=="K/S, WCH"
    click("close","page:trends")
    type_tag("Tier jumper safe")
    type_tag("Lower bunk")
    assert page.locator(".trend-selected button").count()==2
    both=page.evaluate("chartSeries.at(-1).usable")
    click("trend-mode:any","metric:usable","weeks:8")
    assert page.evaluate("chartSeries.at(-1).usable")>both>0
    assert page.locator(".chart-point").count()==8
    click("trend-mode:all")
    page.locator('.trend-unit button[data-act^="trend-board:"]').first.click()
    assert page.evaluate("focusNeed.key.tags.length===2 && focusNeed.key.mode==='all'")
    click("page:trends","drop-tag:0","clear-tags")
    assert page.evaluate("trend.key.tags.length===0")
    assert not errors,errors
    print("Find, hazard selection, pagination, batch filters and combined trends passed.")


def edit_one_bed(page):
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(4200)
    page.goto(INDEX.as_uri())

    def click(*actions):
        for action in actions:
            page.locator(f'[data-act="{action}"]:visible').last.click()

    def choose(label):
        page.fill('#one-bed-search',label)
        page.press('#one-bed-search','Enter')

    def fits():
        assert page.evaluate("""()=>{
          const panel=document.querySelector('dialog[open]')||document.documentElement;
          return [panel,...panel.querySelectorAll('.one-bed button,.one-bed-location,.tag-bed-card,.board-mode,.modal-foot')].every(
            n=>!n.clientWidth||n.scrollWidth<=n.clientWidth+2)
        }""")

    click("page:plan","propose","page:board","floor:3","unit:W/3/ROSE","mode:tags")
    fits()
    assert page.locator(".tag-bed-card").count()==36
    target="W/3/ROSE/12/T"
    click("tag-bed:"+target)
    choose("WCH")
    assert "Wheelchair accessible" in page.locator("#one-bed-impact").inner_text()
    click("bed-cancel")
    assert page.evaluate("result.steps.length===3&&!s.bedOverrides.size")
    click("tag-bed:"+target)
    page.get_by_role("button",name="Remove Tier jumper safe",exact=True).click()
    assert "New flags" in page.locator('#one-bed-impact').inner_text()
    choose("wheel")
    assert page.evaluate("!s.bedOverrides.size&&result.steps.length===3")
    fits()
    click("bed-save")
    assert page.evaluate("result===null&&s.stage.length===2&&s.bedOverrides.size===1")
    assert "Wheelchair accessible" in page.locator(f'[data-act="tag-bed:{target}"]').inner_text()
    assert "Tier jumper safe" in page.locator('[data-act="tag-bed:W/3/ROSE/12/B"]').inner_text()
    click("facility:3","floor:2","unit:S/2/PINE")
    assert "Tier jumper safe" in page.locator('[data-act="tag-bed:S/2/PINE/12/T"]').inner_text()
    click("page:tag")
    page.locator('.bed-exceptions summary').click()
    assert "Removed Tier jumper safe" in page.locator('.bed-exceptions').inner_text()
    click("cell:"+target)
    assert "This bed only" in page.locator("dialog .tag-list").last.inner_text()
    click("bed-edit:"+target,"bed-inherit","bed-save")
    assert not page.evaluate("s.bedOverrides.size")
    assert "Tier jumper safe" in page.locator("dialog .tag-list").last.inner_text()
    click("close","browse-tags","mode:beds","facility:0","floor:1","unit:W/1/ELM")
    click("cell:W/1/ELM/07/001","bed-edit:W/1/ELM/07/001")
    page.fill("#one-bed-search","New <example>")
    click("bed-create")
    assert not page.locator("example").count()
    choose("wheel")
    click("bed-save","close","page:plan","propose")
    assert page.evaluate("result.steps.length===2 && allTags().includes('New <example>')")
    click("page:board","facility:1","floor:1","unit:H/1/BAY","mode:tags")
    page.locator("details.dorm summary").first.click()
    page.locator(".tag-bed-card:visible").first.click()
    choose("wheel")
    click("bed-save")
    assert page.locator("details.dorm[open] .tag-bed-card.edited").count()==1
    page.reload()
    assert page.evaluate("!s.bedOverrides.size")
    assert not errors,errors
    print("Single bed editing, shared defaults, dorms, review and replanning passed.")


def walkthrough(page):
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("request",lambda r: errors.append(r.url) if not r.url.startswith("file:") else None)
    page.goto(INDEX.as_uri())
    page.set_default_timeout(4000)
    def click(*actions):
        for action in actions:
            page.locator(f'[data-act="{action}"]:visible').last.click()
    click("page:board","page:review","destination:review|W/1/ELM/06/001")
    assert "Rowan Brooks" in page.locator("#destination").inner_text()
    page.keyboard.press("Escape")
    click("page:plan","propose")
    assert "Evan Cole" in page.locator(".extra-move").inner_text()
    assert page.evaluate("result.steps.length===3 && Demo.replay(s,result.steps).ok")
    click("why:1")
    assert "Wheelchair" in page.locator("#dialog").inner_text()
    click("close","page:rules","ks-open")
    page.fill("#ks-query","Rowan")
    assert "Leon Lane" in page.locator("#dialog").inner_text()
    click("close","page:tag","individual","bed-toggle:10|T","preview-tag")
    assert "Changes to 2 beds" in page.locator("#dialog").inner_text()
    click("close","discard","page:plan","edit-batch","intake-new")
    page.fill("#intake-name","Example Person")
    click("intake-rank:2","intake-sex:Male","intake-next")
    page.fill("#intake-tag-search","WCH")
    page.keyboard.press("Enter")
    click("intake-save:stage")
    assert "Example Person" in page.locator("main").inner_text()
    assert not errors,errors
    print("Offline walkthrough passed.")


if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch()
        try:
            navigation_tour(browser.new_page(reduced_motion="reduce"))
            theme_tour(browser.new_page(color_scheme="dark"))
            text_size_tour(browser.new_page())
            for width in (1366,390):
                edit_one_bed(browser.new_page(viewport=dict(width=width,height=850),
                                               color_scheme="dark" if width==390 else "light"))
                search_and_trends(browser.new_page(viewport=dict(width=width,height=900)))
                walkthrough(browser.new_page(viewport=dict(width=width,height=900)))
        finally:
            browser.close()
