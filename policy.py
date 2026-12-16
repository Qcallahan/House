"""Offline policy preview. Run py policy.py layout, init, backup, beds, check, build or verify."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unicodedata

sys.dont_write_bytecode = True
import bed_import
import layout_import
from prototype.build import bundle

ROOT = Path(__file__).resolve().parent
SHARED = ROOT / "policy"
CHECKER = SHARED / "verify.js"
SITE = Path(os.environ.get("HOUSING_SITE_DIR") or ROOT).expanduser().resolve()
DATA = SITE / "policy"
LOCAL = DATA / "local.json"
PREVIEW = SITE / "Housing-Preview.html"
REPORT = DATA / "coverage.json"
SAMPLE_KEYS = {"access","tier","worker","lower","gen","pc","a","b","medical","cv","gas"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def unique_fields(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"Duplicate JSON field {key!r}. Keep each field only once.")
        result[key] = value
    return result


def read_config(path):
    return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=unique_fields)


def fields(obj, path, required, optional=""):
    require(isinstance(obj, dict), f"{path} must be a JSON object")
    missing = set(required.split()) - obj.keys()
    extra = obj.keys() - set((required+" "+optional).split())
    require(not missing, f"{path} missing fields {sorted(missing)}")
    require(not extra, f"{path} unknown fields {sorted(extra)}")


def name(value, path):
    require(isinstance(value, str) and 0 < len(value) <= 160 and value == value.strip(),
            f"{path} needs a non-empty string without surrounding spaces, maximum 160 characters")
    require(not any(c in '<>' or unicodedata.category(c) in ('Cc','Cs','Cf') for c in value),
            f"{path} contains markup or control characters")
    return value


def rows(values, path):
    require(isinstance(values, list), f"{path} must be an array")
    return enumerate(values)


def unique(values, path, allowed=None):
    seen = set()
    for i, item in rows(values,path):
        value = name(item, f"{path}[{i}]")
        folded = unicodedata.normalize("NFKC",value).casefold()
        require(folded not in seen, f"{path}[{i}] duplicate {value!r}")
        seen.add(folded)
        require(allowed is None or value in allowed, f"{path}[{i}] unknown tag {value!r}")
    return values


def compile_people(source):
    fields(source, "root", "version personTags bedTags keepSeparate rules cases","moduleTypes grants bedSource layoutTags requireLayout")
    require(type(source["version"]) is int and source["version"] == 1, "version must be 1")
    labels, codes, lookup, informational = {}, {}, {}, set()
    for i, item in rows(source["personTags"],"personTags"):
        path = f"personTags[{i}]"
        fields(item, path, "code name", "sampleKey informationOnly")
        code = name(item["code"], path+".code")
        require(code != "*", f"{path}.code '*' is reserved for everyone")
        key = item.get("sampleKey")
        if "sampleKey" in item:
            require(name(key,path+".sampleKey") in SAMPLE_KEYS and code != "K/S",
                    f"{path}.sampleKey must be one of {sorted(SAMPLE_KEYS)} and cannot override K/S")
        else:
            key = "K/S" if code == "K/S" else "catalog"+str(i)
        require(key not in labels, f"{path} duplicates key {key!r}")
        labels[key] = name(item["name"], path+".name")
        require(labels[key].casefold() != "everyone", f"{path}.name 'Everyone' is reserved")
        codes[key] = code
        lookup[code] = key
        flag = item.get("informationOnly",False)
        require(type(flag) is bool, f"{path}.informationOnly must be true or false")
        if flag:
            informational.add(code)
    unique(list(codes.values()),"personTags.code")
    unique(list(labels.values()),"personTags.name")
    require("K/S" in codes and "K/S" not in informational, "Include K/S once as a person code for the shared enemy list")
    return dict(hazards=labels,codes=codes), lookup, informational


def read_layout(folder, source):
    required = source.get("requireLayout",False)
    require(type(required) is bool,"requireLayout must be true or false")
    path=folder/"layout.csv"
    if path.exists():
        return layout_import.read(path)
    require(not required, "Missing required policy/layout.csv. Restore the site layout before continuing.")
    return None


def get_inventory(layout):
    return engine("inventory",{"policy":{"layout":layout}} if layout else None)


def compile_beds(source, folder=None):
    layout=read_layout(folder or DATA,source)
    require("bedTags" in source, "Missing bedTags in local.json")
    bed_tags = unique(source["bedTags"],"bedTags")
    known = set(bed_tags)
    for tag in bed_tags:
        require(not tag.startswith("Class ") and tag not in ("Men’s housing","Women’s housing"),
                f"bedTags {tag!r} is generated by profile checks")
    mode = source.get("bedSource", "json")
    require(mode in ("json","csv"), "bedSource must be csv or json")
    if mode == "csv":
        require("moduleTypes" not in source and "grants" not in source,
                "CSV bed assignments cannot be mixed with moduleTypes or grants. Reconcile them first.")
        require(bed_import.NO_TAGS not in known, f"{bed_import.NO_TAGS} is reserved for titles with no assigned tags")
        inventory = get_inventory(layout)
        layout_tags = unique(source.get("layoutTags",[]),"layoutTags",known)
        for tag in layout_tags:
            require(tag in inventory["physicalTags"], f"layoutTags unknown physical tag {tag!r}. Check inventory.json.")
        mappings, assignments = bed_import.read_sheets(folder or DATA,inventory,known,layout_tags)
    else:
        require(layout is None,"A site layout requires CSV bed assignments.")
        require("grants" in source, "JSON bed assignments need grants. Set bedSource to csv for spreadsheets.")
        require("layoutTags" not in source, "layoutTags requires bedSource csv")
        layout_tags = None
        mappings, assignments = source.get("moduleTypes",[]), source["grants"]
    for i, item in rows(mappings,"moduleTypes"):
        path = f"moduleTypes[{i}]"
        fields(item,path,"module title","cells")
        name(item["module"],path+".module")
        name(item["title"],path+".title")
        if "cells" in item:
            require(unique(item["cells"],path+".cells"),f"{path}.cells cannot be empty")
    grants, pairs = [], set()
    for i, item in rows(assignments,"grants"):
        path = f"grants[{i}]"
        fields(item,path,"title tag","all cells beds")
        title, tag = name(item["title"],path+".title"), name(item["tag"],path+".tag")
        require(tag in known, f"{path}.tag unknown bed tag {tag!r}")
        require((title,tag) not in pairs, f"{path} duplicates a title/tag grant. Combine the cell and bed lists.")
        pairs.add((title,tag))
        if "all" in item:
            require(item["all"] is True and "cells" not in item and "beds" not in item,
                    f"{path}.all must be true and cannot be combined with cells or beds")
            grants.append(item)
            continue
        cells = unique(item.get("cells",[]),path+".cells")
        by_cell = {}
        for j, pair in rows(item.get("beds",[]), path+".beds"):
            loc = f"{path}.beds[{j}]"
            require(isinstance(pair,list) and len(pair)==2, f'{loc} needs ["cell","bed"]')
            cell, bed = name(pair[0],loc+" cell"), name(pair[1],loc+" bed")
            require(cell not in cells and bed not in by_cell.setdefault(cell,[]), f"{loc} duplicates a granted bed")
            by_cell[cell].append(bed)
        require(cells or by_cell, f"{path} requires all, cells or beds")
        grants.append(dict(title=title,tag=tag,cells=cells,beds=list(by_cell.items())))
    return dict(bedTags=bed_tags,moduleTypes=mappings,grants=grants,layoutTags=layout_tags,bedSource=mode,layout=layout)


def compile_rules(source,lookup,informational):
    known = set(unique(source["bedTags"],"bedTags"))
    def scope(item,path):
        inc = unique(item["include"],path+".include",known)
        exc = unique(item["exclude"],path+".exclude",known)
        require(not set(inc).intersection(exc), f"{path} includes and excludes the same tag")
        return dict(include=inc, exclude=exc)

    apart = source["keepSeparate"]
    fields(apart,"keepSeparate","level include exclude")
    require(apart["level"] in ("cell","module"), "keepSeparate.level must be cell or module")
    policies = [dict(kind="apart",level=apart["level"],effect="Block",**scope(apart,"keepSeparate"))]
    used, pairs, owners, reserved = set(), set(), set(), set()
    for i, item in rows(source["rules"],"rules"):
        path = f"rules[{i}]"
        fields(item,path,"person action bed fallback include exclude")
        person = name(item["person"],path+".person")
        tag = name(item["bed"],path+".bed")
        require(person=="*" or person in lookup, f"{path}.person unknown person code {person!r}")
        require(person!="K/S" and person not in informational, f"{path}.person cannot use K/S or an information-only code")
        require(tag in known, f"{path}.bed unknown bed tag {tag!r}")
        require((person,tag) not in pairs, f"{path} duplicates or conflicts with a rule for {person!r} and {tag!r}")
        pairs.add((person,tag))
        used.add(person)
        action, fallback = item["action"], item["fallback"]
        require(action in ("require","avoid","reserve"), f"{path}.action must be require, avoid or reserve")
        limits = scope(item,path)
        backups = []
        if isinstance(fallback,list):
            backups = unique(fallback,path+".fallback",known)
            require(backups and tag not in backups and not set(backups).intersection(limits["exclude"]),
                    f"{path}.fallback must contain distinct alternatives outside the exclusions")
        else:
            require(fallback in ("stop","any"), f"{path}.fallback must be stop, any or an array of bed tags")
        if action=="reserve":
            require(person!="*" and person not in owners and tag not in reserved, f"{path} requires one unique owner and reserved bed tag")
            require(fallback!="stop" or not any(limits.values()), f"{path} reservation limits apply only to backups")
            owners.add(person)
            reserved.add(tag)
        else:
            require(tag not in limits["exclude"], f"{path} excludes its own target")
        require(action!="avoid" or fallback=="stop", f"{path} avoid cannot have a fallback")
        policies.append(dict(kind="tag",who="all" if person=="*" else lookup[person],tag=tag,
                             avoid=action=="avoid",reserved=action=="reserve",backups=backups,
                             effect="Warning" if fallback=="any" else "Block",**limits))
    missing = lookup.keys() - used - informational - {"K/S"}
    require(not missing, f"Missing rule or explicit informationOnly designation for {sorted(missing)}")
    cases = source["cases"]
    for i, case in rows(cases,"cases"):
        path = f"cases[{i}]"
        fields(case,path,"codes sex class bed expect","reason")
        unique(case["codes"],path+".codes",lookup)
        require("K/S" not in case["codes"], f"{path} needs a paired scenario for K/S. Use the separate K/S tests.")
        require(case["sex"] in ("Male","Female","Unconfirmed"), f"{path}.sex invalid")
        require(type(case["class"]) is int and case["class"] in range(1,7), f"{path}.class must be 1 to 6")
        name(case["bed"],path+".bed")
        require(case["expect"] in ("pass","block","warning"), f"{path}.expect must be pass, block or warning")
        if "reason" in case:
            name(case["reason"],path+".reason")
    require(cases, "cases requires at least one expected result from a fictional example")
    return policies


def compile_policy(source, folder=None):
    people, lookup, informational = compile_people(source)
    policies = compile_rules(source,lookup,informational)
    return dict(**people,**compile_beds(source,folder),policies=policies)


def engine(mode, payload=None):
    proc = subprocess.run(["node",str(CHECKER),mode], cwd=ROOT,
                          input=json.dumps(payload),encoding="utf-8",capture_output=True)
    require(proc.returncode==0, proc.stderr.strip() or "Node check failed")
    return json.loads(proc.stdout)


def formatted(obj):
    return (json.dumps(obj,ensure_ascii=False,indent=2)+"\n").encode("utf-8")


def bed_map(report):
    return formatted({key:report[key] for key in ("layoutSource","bedSource","layoutTags","coverage","beds","grants","byBed")})


def artifacts(source, folder=None):
    policy = compile_policy(source,folder)
    policy["versionId"] = hashlib.sha256(formatted(source)+formatted(policy)+bundle().encode("utf-8")).hexdigest()[:16]
    report = engine("check",dict(policy=policy,cases=source["cases"]))
    mapping = bed_map(report)
    del report["byBed"]
    report["bedMapSha256"] = hashlib.sha256(mapping).hexdigest()
    preview = bundle(policy).encode("utf-8")
    report["htmlSha256"] = hashlib.sha256(preview).hexdigest()
    return preview, formatted(report), report, mapping


def checked(source):
    return artifacts(source)[:3]


def print_coverage(report):
    c = report["coverage"]
    print(f"{report['layoutSource']} | {report['bedSource'].upper()} beds | {c['titles']} titles | {c['modules']} modules | "
          f"{c['cells']} cells | {c['tagged']} of {c['labels']} labels tagged | {c['labels']-c['tagged']} untagged")
    for warning in report["warnings"]:
        print("Review:",warning)


def replace(path,data):
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
        temp_path = Path(tmp.name)
        tmp.write(data)
    try:
        os.replace(temp_path,path)
    finally:
        temp_path.unlink(missing_ok=True)


def backup():
    """Snapshot the exact input bytes once per revision, including incomplete work."""
    paths = (LOCAL, DATA/"layout.csv", DATA/bed_import.TYPES, DATA/bed_import.TAGS)
    inputs = {p.name:p.read_bytes() for p in paths if p.is_file()}
    if not inputs:
        print("No local policy inputs to back up.")
        return
    hashes = {filename:hashlib.sha256(contents).hexdigest() for filename,contents in inputs.items()}
    key = hashlib.sha256(formatted(hashes)).hexdigest()[:16]
    base = DATA/"backups"
    base.mkdir(exist_ok=True)
    for folder in sorted(base.glob("*-"+key),reverse=True):
        if (folder/"sha256.json").is_file() and (folder/"sha256.json").read_bytes()==formatted(hashes) and all(
                (folder/file).is_file() and (folder/file).read_bytes()==raw for file,raw in inputs.items()):
            print("Local backup already verified:",folder)
            return folder
    folder = base/(datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ-")+key)
    folder.mkdir()
    for file,raw in inputs.items():
        (folder/file).write_bytes(raw)
        require((folder/file).read_bytes()==raw, f"Backup verification failed for {file}")
    (folder/"sha256.json").write_bytes(formatted(hashes))
    print("Verified local backup:",folder)
    return folder


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command",choices=["layout","init","example","backup","beds","check","build","verify"])
    action = parser.parse_args().command
    if action!="example":
        print("Site folder:",DATA.parent)
    if action=="backup":
        backup()
        return
    if action in ("init","layout"):
        config=read_config(LOCAL) if LOCAL.is_file() else {}
        require(isinstance(config,dict), "local.json must be a JSON object")
        layout=read_layout(DATA,config)
        inventory = get_inventory(layout)
        modules=bed_import.locations(inventory)
        print("Layout:", "local layout.csv" if layout else "fictional demo",
              "|",len(modules),"modules with beds |",sum(len(c) for c in modules.values()),"cells |",
              sum(len(b) for c in modules.values() for b in c.values()),"bed labels")
        if action=="layout":
            return
        DATA.mkdir(parents=True,exist_ok=True)
        backup()
        replace(DATA/"inventory.json",formatted(inventory))
        bed_import.prepare(DATA,inventory)
        if not LOCAL.exists():
            template = dict(version=1,requireLayout=bool(layout),personTags=[dict(code="K/S",name="K/S")],bedSource="csv",bedTags=[],layoutTags=[],
                            keepSeparate=dict(level="",include=[],exclude=[]),rules=[],cases=[])
            with LOCAL.open("xb") as target:
                target.write(formatted(template))
            print("Created policy/local.json. Fill it from approved sources before checking.")
        else:
            print("Kept existing policy/local.json unchanged.")
        print("Refreshed policy/inventory.json. Created only missing module-types.csv and bed-tags.csv sheets.")
        print("Read ON_PREM.md. Run py policy.py beds to check bed assignments separately.")
        return
    path = SHARED/"example-sheets"/"config.json" if action=="example" else LOCAL
    require(path.is_file(), "Run py policy.py init first. Read ON_PREM.md.")
    source = read_config(path)
    if isinstance(source,dict) and source.get("bedSource","json")=="json":
        for filename, columns in ((bed_import.TYPES,bed_import.TYPE_COLUMNS),(bed_import.TAGS,bed_import.TAG_COLUMNS)):
            sheet = path.parent/filename
            if sheet.is_file() and any(filename==bed_import.TAGS or row[-1] for _,row in bed_import.records(sheet,columns)):
                raise ValueError(f"{filename} has assignments but local.json uses JSON beds. "
                                 "Reconcile the sources and set bedSource to csv. See ON_PREM.md.")
    map_path = DATA/"bed-map.json"
    if action=="beds":
        fields(source,"root","version bedTags","personTags keepSeparate rules cases moduleTypes grants bedSource layoutTags requireLayout")
        require(type(source["version"]) is int and source["version"]==1,"version must be 1")
        report = engine("beds",dict(policy=compile_beds(source)))
        replace(map_path,bed_map(report))
        print_coverage(report)
        print("Wrote policy/bed-map.json. Bed assignments only. Rules and preview still need a full check.")
        return
    preview, coverage, report, mapping = artifacts(source,path.parent)
    if action=="build":
        backup()
        replace(map_path,mapping)
        replace(REPORT,coverage)
        replace(PREVIEW,preview)
    if action in ("build","verify"):
        for output, expected in ((PREVIEW,preview),(REPORT,coverage),(map_path,mapping)):
            require(output.is_file() and output.read_bytes()==expected,
                    f"{output.name} is missing or stale. Rebuild with py policy.py build.")
        print("Verified Housing-Preview.html, policy/coverage.json and policy/bed-map.json.")
    print(f"{path.name} {report['versionId']} | {report['people']} person tags | {len(report['beds'])} bed tags | "
          f"{report['rules']} rules including K/S | {len(report['cases'])} checks passed")
    print_coverage(report)


if __name__=="__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        print("FAILED:",error,file=sys.stderr)
        sys.exit(1)
