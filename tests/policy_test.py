"""Offline validator and artifact checks, no site configuration required."""
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0,str(ROOT))
import policy
import bed_import


def example():
    return policy.read_config(ROOT/"policy"/"example.json")


def large_policy():
    data = example()
    for i in range(1,131):
        code, name = f"ZZ{i:03}", f"Additional tag {i}"
        if i==128:
            name="LongName"*12
        if i==129:
            name="Évaluation & review"
        item = dict(code=code,name=name)
        data["personTags"].append(item)
        bed = f"Additional bed {i}"
        data["bedTags"].append(bed)
        data["grants"].append(dict(title="Shared cells",tag=bed,all=True))
        if i<=110:
            data["rules"].append(dict(person=code,action="require",bed=bed,fallback="stop",include=[],exclude=["Ad-sep"]))
        else:
            item["informationOnly"] = True
    data["cases"].append(dict(codes=["ZZ101"],sex="Female",bed="W/1/ASH/01/B",expect="pass",
                              reason="Additional bed 101",**{"class":2}))
    return data


class PolicyChecks(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        local=patch.object(policy,'DATA',Path(temp.name))
        local.start()
        self.addCleanup(local.stop)

    def test_integrity_and_non_destructive_build(self):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder)
            local = target/"local.json"
            preview = target/"preview.html"
            report = target/"report.json"
            def run(command):
                with patch.object(sys,"argv",["policy.py",command]):
                    policy.main()
            with patch.multiple(policy,LOCAL=local,PREVIEW=preview,REPORT=report,DATA=target):
                run("init")
                with self.assertRaisesRegex(ValueError,"keepSeparate.level"):
                    run("check")
                inventory = policy.read_config(target/"inventory.json")
                self.assertTrue(any(t["title"]=="Shared cells" for t in inventory["titles"]))
                template = policy.formatted(example())
                local.write_bytes(template)
                run("init")
                self.assertEqual(local.read_bytes(),template)
                run("build")
                run("verify")
                good = preview.read_bytes()
                self.assertIn(b"globalThis.HousingPolicy=",good)
                self.assertNotIn(b"globalThis.HousingPolicy=",policy.bundle().encode())
                before = report.read_bytes()
                data = example()
                data["rules"][0]["fallback"]="any"
                local.write_bytes(policy.formatted(data))
                with self.assertRaisesRegex(ValueError,r"cases\[1\]"):
                    run("build")
                self.assertEqual(preview.read_bytes(),good)
                self.assertEqual(report.read_bytes(),before)
                local.write_bytes(template)
                preview.write_bytes(good+b" ")
                with self.assertRaisesRegex(ValueError,"stale"):
                    run("verify")

    def test_spreadsheet_handoff(self):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder)
            local, mapping = target/"local.json", target/"bed-map.json"
            preview, coverage = target/"preview.html", target/"coverage.json"
            def run(action):
                with patch.object(sys, "argv", ["policy.py", action]):
                    policy.main()
            with patch.multiple(policy,LOCAL=local,PREVIEW=preview,REPORT=coverage,DATA=target):
                run("init")
                starter = policy.read_config(local)
                self.assertEqual(starter["bedSource"],"csv")
                sheets = ROOT/"policy"/"example-sheets"
                src = policy.read_config(sheets/"config.json")
                types, tags = target/bed_import.TYPES, target/bed_import.TAGS
                self.assertEqual(len(types.read_text().splitlines()),27)
                self.assertEqual(len(tags.read_text().splitlines()),1)
                for sheet in (types,tags):
                    shutil.copyfile(sheets/sheet.name,sheet)
                starter.update(bedTags=src["bedTags"])
                local.write_bytes(policy.formatted(starter))
                run("init")
                for sheet in (types,tags):
                    self.assertEqual(sheet.read_bytes(),(sheets/sheet.name).read_bytes())
                # The map can be reconciled before any policy or cases exist.
                run("beds")
                self.assertFalse(preview.exists() or coverage.exists())
                first = policy.read_config(mapping)
                self.assertEqual(first["coverage"]["cells"],329)
                self.assertEqual(len(first["byBed"]),817)
                by_bed = first["byBed"]
                self.assertEqual(by_bed["W/1/ASH/01/B"]["tags"],["Example bed tag"])
                self.assertEqual(by_bed["W/1/ASH/01/T"]["tags"],[])
                self.assertEqual(by_bed["W/1/ASH/02/T"]["tags"],["Example bed tag"])
                self.assertEqual(by_bed["W/1/ASH/03/B"]["title"],"Example remainder")
                self.assertEqual(by_bed["W/1/ELM/04/001"]["tags"],["Wheelchair accessible"])
                self.assertEqual(by_bed["W/1/ELM/05/001"]["tags"],[])
                for module in ("W/3/ROSE","S/2/PINE"):
                    for n in (9,10,16,17):
                        row = by_bed[f"{module}/{n:02}/B"]
                        self.assertEqual("Tier jumper safe" in row["tags"],10<=n<=16)
                self.assertEqual(first["grants"][2]["modules"],{"W/3/ROSE":14,"S/2/PINE":21})
                local.write_bytes(policy.formatted(src))
                run("beds")
                verified = mapping.read_bytes()
                run("check")
                run("build")
                run("verify")
                self.assertEqual(verified,mapping.read_bytes())
                self.assertIn("Lower bunk",policy.read_config(mapping)["byBed"]["W/1/ASH/01/B"]["tags"])
                good = [f.read_bytes() for f in (preview,coverage,mapping)]
                with tags.open("a",encoding="utf-8") as f:
                    f.write("Example clinic,Example bed tag,05,,\n")
                with self.assertRaisesRegex(ValueError,"stale"):
                    run("verify")
                with tags.open("a",encoding="utf-8") as f:
                    f.write("Example clinic,Example bed tag,05,,001\n")
                with self.assertRaisesRegex(ValueError,"bed-tags.csv line 10.+overlapping"):
                    run("build")
                self.assertEqual(good,[f.read_bytes() for f in (preview,coverage,mapping)])
                local.write_bytes(policy.formatted(example()))
                with self.assertRaisesRegex(ValueError,"uses JSON beds"):
                    run("check")

    def test_sheet_errors_and_ranges(self):
        inventory = policy.engine("inventory")
        sample = ROOT/"policy"/"example-sheets"
        src = policy.read_config(sample/"config.json")
        types = (sample/bed_import.TYPES).read_text(encoding="utf-8")
        tags = (sample/bed_import.TAGS).read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder)
            def read(t=types,g=tags):
                (target/bed_import.TYPES).write_bytes(t.encode("utf-8-sig"))
                (target/bed_import.TAGS).write_bytes(g.encode("utf-8-sig"))
                return bed_import.read_sheets(target,inventory,src["bedTags"],src["layoutTags"])
            for t,g,message in [
                (types.replace("POST","pos"),tags,"exact header"),
                (types.replace("W,1,ELM","W,1,XXX"),tags,"unknown module"),
                (types.replace("ASH,01","ASH,1"),tags,"unknown cell"),
                (types.replace("W,1,ASH,01,Example mixed\n",""),tags,"missing 1 cell"),
                (types+"W,1,ASH,,Example mixed\n",tags,"repeats"),
                (types.replace("Example clinic",""),tags,"missing TYPE"),
                (types,tags.replace("Example clinic","Example Clinic"),"unknown TYPE"),
                (types,tags.replace("accessible","aceessible"),"unknown TAG"),
                (types,tags.replace("04,,001","04,,1"),"unknown bed"),
                (types,tags.replace("04,,001",",,001"),"requires CELL"),
                (types,tags.replace("10,16","16,10"),"invalid cell range"),
                (types,tags.replace("10,16","9,16"),"unknown cell"),
                (types,tags.replace("10,16","10,9999999999999"),"invalid cell range"),
                (types,tags.replace("Example remainder,[none],,,\n",""),"missing 1 title"),
                (types,tags+"Example remainder,Ad-sep,,,\n","only row"),
                (types,tags+"Example clinic,Lower bunk,,,\n","layoutTags"),
                (types,tags+"Example separation,Ad-sep,01,,\n","overlapping"),
                (types,tags+"Example mixed,Example bed tag,01,,B\n","overlapping"),
                (types,tags+"Example mixed,Ad-sep,,,,\n","5 fields"),
                (types,tags+'Example clinic,"broken,,,\n',"invalid CSV"),
            ]:
                with self.subTest(message=message), self.assertRaisesRegex(ValueError,message):
                    read(t,g)
            _,grants=read(g=tags+"Example clinic,Example bed tag,08,10,\n")
            self.assertEqual(grants[-1]["cells"],["08","09","10"])
            with self.assertRaisesRegex(ValueError,"cannot be mixed"):
                policy.compile_beds(dict(src,grants=[]),target)
            read(g=tags.replace("10,16","18,19"))
            report=policy.engine("beds",dict(policy=policy.compile_beds(src,target)))
            self.assertEqual(report["grants"][2]["missing"],{"W/3/ROSE":["19"]})
            self.assertTrue(any("W/3/ROSE" in msg for msg in report["warnings"]))

    def test_invalid_definitions(self):
        with self.assertRaisesRegex(ValueError,"Duplicate JSON field"):
            json.loads('{"tag":1,"tag":2}',object_pairs_hook=policy.unique_fields)
        def invalid(change,why):
            data=example()
            change(data)
            with self.assertRaisesRegex(ValueError,why):
                policy.compile_policy(data)
        invalid(lambda d:d.update(rulse=[]),"unknown fields")
        invalid(lambda d:d["personTags"][1].update(code="jmp"),"duplicate")
        invalid(lambda d:d["personTags"][1].update(name="</script>"),"markup")
        invalid(lambda d:d["personTags"][0].update(code="X"),"K/S")
        invalid(lambda d:d["personTags"].append(dict(code="U",name="Unknown")),"Missing rule")
        invalid(lambda d:d["personTags"][1].update(informationOnly=True),"information-only")
        invalid(lambda d:d["personTags"][1].update(sampleKey="pc"),"duplicates key")
        invalid(lambda d:d["rules"][1].update(person="K/S"),"K/S")
        invalid(lambda d:d["rules"][1].update(person="unknown"),"unknown person")
        invalid(lambda d:d["rules"][1].update(action="other"),"action")
        invalid(lambda d:d["rules"][0].update(include=["Ad-sep"],exclude=["Ad-sep"]),"same tag")
        invalid(lambda d:d["rules"][0].update(exclude=["misspelled"]),"unknown tag")
        invalid(lambda d:d["rules"][0].update(fallback=["Wheelchair accessible"]),"distinct")
        invalid(lambda d:d["rules"][3].update(fallback="any"),"avoid")
        invalid(lambda d:d["rules"].append(dict(d["rules"][0],action="avoid")),"conflicts")
        invalid(lambda d:d["rules"][2].update(exclude=["Ad-sep"]),"only to backups")
        invalid(lambda d:d["grants"][0].update(cells=["04"]),"cannot be combined")
        invalid(lambda d:d["grants"][1].update(cells=[4]),"non-empty string")
        invalid(lambda d:d["grants"][1].update(beds=[["04","001"]]),"duplicates")
        invalid(lambda d:d.update(cases=[]),"at least one")

    def test_inventory_failures(self):
        for change,why in [
            (lambda d:d.update(moduleTypes=[dict(module="invalid",title="A")]),"unknown or empty module"),
            (lambda d:d.update(moduleTypes=[dict(module="W/1/ASH",title="A")]*2),"repeats"),
            (lambda d:d["grants"][1].update(title="Medical"),"unknown title"),
            (lambda d:d["grants"][1].update(cells=["4"]),"unknown cell"),
            (lambda d:d["grants"][-1].update(beds=[["01","X"]]),"unknown cell/bed"),
            (lambda d:d["grants"].pop(2),"No in-service bed"),
            (lambda d:d["cases"][0].update(bed="bad"),"unknown bed"),
            (lambda d:d["rules"][0].update(include=["Lower bunk"]),"no matching beds"),
            (lambda d:d["rules"][0].update(action="reserve") or
                d["grants"].append(dict(title="Protective custody",all=True,tag="Wheelchair accessible")),"Conflicting reservations")
        ]:
            data=example()
            change(data)
            with self.assertRaisesRegex(ValueError,why):
                policy.checked(data)

    def test_remapped_titles_use_only_listed_cells(self):
        data=example()
        data["moduleTypes"]=[dict(module="W/1/ASH",title="Red",cells=["01","02"])]
        data["grants"][-1]["title"]="Red"
        _,_,report=policy.checked(data)
        self.assertEqual(report["grants"][-1]["modules"],{"W/1/ASH":2})
        self.assertEqual(len(report["personTags"]),7)

    def test_large_catalog(self):
        data = large_policy()
        html,coverage,report=policy.checked(data)
        self.assertEqual(report["people"],137)
        self.assertEqual(report["rules"],116)
        self.assertIn(b"ZZ130",html)
        self.assertEqual(len(report["cases"]),9)
        self.assertEqual(sum(report["grants"][2]["modules"].values()),35)
        self.assertEqual(sum(report["grants"][4]["modules"].values()),2)
        self.assertEqual(json.loads(coverage),report)


if __name__=="__main__":
    unittest.main()
