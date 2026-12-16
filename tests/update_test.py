"""Exercise local-only updates in two disposable Git checkouts. No site files or network."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
INPUTS = ("local.json", "module-types.csv", "bed-tags.csv")


class UpdateTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="Housing update ")
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        self.app = self.base/"app"
        self.work = self.base/"on prem"
        self.env = os.environ.copy()
        self.env.pop("HOUSING_SITE_DIR",None)
        self.app.mkdir()
        self.git("init","-b","main")
        self.git("config","user.name","Housing test")
        self.git("config","user.email","housing@example.invalid")
        self.git("config","commit.gpgsign","false")
        for name in (".gitignore",".gitattributes","policy.py","bed_import.py","layout_import.py","update.py"):
            shutil.copyfile(ROOT/name,self.app/name)
        for folder in ("prototype","policy"):
            (self.app/folder).mkdir()
        for file in (ROOT/"prototype").iterdir():
            if file.suffix in (".html",".js",".css",".py"):
                shutil.copyfile(file,self.app/"prototype"/file.name)
        shutil.copyfile(ROOT/"policy/verify.js",self.app/"policy/verify.js")
        shutil.copytree(ROOT/"policy/example-sheets",self.app/"policy/example-sheets")
        self.commit("App")
        self.git("clone","--no-local",str(self.app),str(self.work))

    def git(self,*args,cwd=None):
        return subprocess.run(["git",*args],cwd=cwd or self.app,env=self.env,check=True,
                              capture_output=True,text=True).stdout.strip()

    def commit(self,message):
        self.git("add","-A")
        self.git("commit","-m",message)

    def call(self,*args,fail=False):
        result = subprocess.run([sys.executable,*args],cwd=self.work,env=self.env,
                                capture_output=True,text=True)
        self.assertEqual(result.returncode!=0,fail,result.stdout+result.stderr)
        return result.stdout+result.stderr

    def site(self,base):
        self.call("policy.py","init")
        data=base/"policy"
        for name in INPUTS:
            source="config.json" if name=="local.json" else name
            shutil.copyfile(self.work/"policy"/"example-sheets"/source,data/name)
        self.call("policy.py","build")
        self.call("policy.py","verify")
        return data

    def test_local_changes_and_pull(self):
        data=self.site(self.work)
        preview=self.work/"Housing-Preview.html"
        initial=preview.read_bytes()
        name=data/"local.json"
        old=name.read_bytes()
        policy=json.loads(old)
        policy["personTags"][-1]["name"]="Local label"
        name.write_text(json.dumps(policy),encoding="utf-8")
        for filename in INPUTS[1:]:
            file=data/filename
            file.write_bytes(file.read_bytes().replace(b"Example mixed",b"Local mixed"))
        expected={file:(data/file).read_bytes() for file in INPUTS}
        self.git("add","-A",cwd=self.work)
        self.assertEqual(self.git("status","--porcelain",cwd=self.work),"")
        with (self.app/"prototype/styles.css").open("a",encoding="utf-8") as f:
            f.write("\n/* Incoming change */\n")
        self.commit("Update the application")
        self.call("update.py")
        self.assertEqual(self.git("rev-parse","HEAD"),self.git("rev-parse","HEAD",cwd=self.work))
        self.assertEqual(expected,{file:(data/file).read_bytes() for file in INPUTS})
        self.assertNotEqual(initial,preview.read_bytes())
        for marker in (b"Local mixed",b"Local label",b"Incoming change"):
            self.assertIn(marker,preview.read_bytes())
        self.assertEqual({old,expected["local.json"]},{p.read_bytes() for p in data.glob("backups/*/local.json")})
        self.assertEqual(self.git("status","--porcelain",cwd=self.work),"")
        self.call("policy.py","verify")
        # Simulate an erroneous upstream attempt to track a formerly private file.
        (self.app/"policy/local.json").write_text("{}",encoding="utf-8")
        self.git("add","-f","policy/local.json")
        self.commit("Simulated input collision")
        self.assertIn("tracks a local file",self.call("update.py",fail=True))
        self.assertEqual(name.read_bytes(),expected["local.json"])

    def test_external_site_and_edited_app(self):
        site=self.base/"site files"
        self.env["HOUSING_SITE_DIR"]=str(site)
        self.call("policy.py","example")
        self.assertFalse(site.exists())
        data=self.site(site)
        original=(site/"Housing-Preview.html").read_bytes()
        self.assertFalse((self.work/"Housing-Preview.html").exists())
        self.assertFalse((self.work/"policy/local.json").exists())
        (self.work/"prototype/styles.css").write_text("local code edit",encoding="utf-8")
        self.assertIn("Tracked files have edits",self.call("update.py",fail=True))
        self.assertEqual((self.work/"prototype/styles.css").read_text(),"local code edit")
        self.assertEqual((site/"Housing-Preview.html").read_bytes(),original)
        self.assertTrue((data/"coverage.json").is_file())

    def test_replace_layout_and_pull(self):
        site=self.base/"private"
        self.env["HOUSING_SITE_DIR"]=str(site)
        data=site/"policy"
        data.mkdir(parents=True)
        layout=data/"layout.csv"
        template=(self.work/"policy/example-sheets/layout-template.csv").read_bytes()
        layout.write_bytes(template)
        self.assertIn("5 bed labels",self.call("policy.py","layout"))
        self.call("policy.py","init")
        local=data/"local.json"
        config=json.loads(local.read_bytes())
        self.assertTrue(config["requireLayout"])
        self.assertNotIn("W,1,ELM",(data/"module-types.csv").read_text())
        config["bedTags"]=["Example"]
        config["keepSeparate"]["level"]="module"
        config["cases"]=[{"sex":"Male","class":2,"bed":"ZX/G/NORTH/01/B","codes":[],"expect":"pass"}]
        local.write_text(json.dumps(config),encoding="utf-8")
        (data/"module-types.csv").write_text("FAC,POST,WARD,CELL,TYPE\nZX,G,NORTH,,West\nZX,2,SOUTH,,East\n")
        (data/"bed-tags.csv").write_text("TYPE,TAG,CELL,THROUGH,BED\nWest,Example,01,,B\nEast,[none],,,\n")
        self.call("policy.py","build")
        with (self.app/"prototype/styles.css").open("a") as f:
            f.write("\n/* Version two */\n")
        self.commit("Update while site uses a replacement layout")
        self.call("update.py")
        self.assertEqual(layout.read_bytes(),template)
        mapping=json.loads((data/"bed-map.json").read_bytes())
        self.assertEqual(mapping["layoutSource"],"local layout.csv")
        self.assertEqual(len(mapping["byBed"]),5)
        self.assertFalse(mapping["byBed"]["ZX/G/NORTH/01/T"]["inService"])
        self.assertEqual(mapping["byBed"]["ZX/G/NORTH/01/B"]["tags"],["Example"])
        self.assertEqual(self.git("status","--porcelain",cwd=self.work),"")
        before=(site/"Housing-Preview.html").read_bytes()
        for raw, error in (
            (template+template.splitlines()[1]+b"\n","duplicate bed"),
            (template.replace(b"02,001,3",b"02,001,4"),"inconsistent module"),
            (template.replace(b"unverified",b"unknown"),"unknown STATUS"),
            (template.replace(b"Meadow",b"<bad>"),"invalid FACILITY"),
            (template.splitlines()[0]+b"\n","at least one bed")):
            layout.write_bytes(raw)
            self.assertIn(error,self.call("policy.py","build",fail=True))
        layout.rename(data/"layout.saved.csv")
        self.assertIn("Missing required",self.call("policy.py","build",fail=True))
        self.assertEqual(before,(site/"Housing-Preview.html").read_bytes())


if __name__=="__main__":
    unittest.main()
