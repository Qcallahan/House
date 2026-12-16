"""Translate two local CSV sheets into the same title assignments the editor uses."""
import csv
from collections import defaultdict
import unicodedata


TYPES = "module-types.csv"
TAGS = "bed-tags.csv"
TYPE_COLUMNS = ("FAC", "POST", "WARD", "CELL", "TYPE")
TAG_COLUMNS = ("TYPE", "TAG", "CELL", "THROUGH", "BED")
NO_TAGS = "[none]"


def locations(inventory):
    modules = defaultdict(dict)
    for item in inventory["titles"]:
        for module, cells in item["modules"].items():
            modules[module].update(cells)
    return dict(modules)


def prepare(folder, inventory):
    """Create blanks only. Never write illustrative titles into a site sheet."""
    for filename, columns in ((TYPES, TYPE_COLUMNS), (TAGS, TAG_COLUMNS)):
        path = folder / filename
        if path.exists():
            continue
        with path.open("x", encoding="utf-8", newline="") as f:
            writer = csv.writer(f)
            writer.writerow(columns)
            if filename == TYPES:
                for module in sorted(locations(inventory)):
                    writer.writerow([*module.split("/"), "", ""])


def records(path, columns):
    if not path.is_file():
        raise ValueError(f"Missing {path.name}. Run py policy.py init and fill the sheet.")
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f, strict=True)
        try:
            if next(reader, None) != list(columns):
                raise ValueError(f"{path.name} needs the exact header {','.join(columns)}")
            for row in reader:
                if not row:
                    continue
                where = f"{path.name} line {reader.line_num}"
                if len(row) != len(columns):
                    raise ValueError(f"{where} needs {len(columns)} fields. Quote titles containing commas.")
                for field, value in zip(columns, row):
                    if (value != value.strip() or len(value) > 160 or
                            any(c in '<>' or unicodedata.category(c) in ('Cc','Cs','Cf') for c in value)):
                        raise ValueError(f"{where} invalid {field}. Check spaces, length and control characters.")
                yield where, row
        except csv.Error as exc:
            raise ValueError(f"{path.name} line {reader.line_num} invalid CSV. {exc}") from exc


def selected_cells(where, start, end, available):
    if not end:
        return [start]
    if not all(s.isascii() and s.isdecimal() for s in (start, end)):
        raise ValueError(f"{where} THROUGH requires numeric CELL and THROUGH labels")
    width = len(start) if start.startswith("0") else 0
    if (int(end) < int(start) or str(int(end)).zfill(width) != end or
            int(end) - int(start) + 1 > len(available)):
        raise ValueError(f"{where} invalid cell range {start} through {end}. Check order, padding and labels.")
    return [str(i).zfill(width) for i in range(int(start), int(end)+1)]


def summary(values):
    return ", ".join(repr(x) for x in values[:6]) + (" …" if len(values) > 6 else "")


def read_sheets(folder, inventory, catalog, layout_tags):
    modules = locations(inventory)
    assigned, groups = {}, defaultdict(list)
    available = defaultdict(lambda: defaultdict(set))
    for where, (fac, post, ward, cell, title) in records(folder / TYPES, TYPE_COLUMNS):
        module = "/".join((fac, post, ward))
        if module not in modules or module.split("/") != [fac, post, ward]:
            raise ValueError(f"{where} unknown module {module!r}. Check inventory.json.")
        rooms = modules[module]
        if cell and cell not in rooms:
            raise ValueError(f"{where} unknown cell {module}/{cell}. Preserve leading zeros.")
        if not title:
            raise ValueError(f"{where} missing TYPE for {module}. Use the approved exact title.")
        for label in [cell] if cell else rooms:
            key = module + "/" + label
            if key in assigned:
                raise ValueError(f"{where} repeats {key} from {assigned[key]}. A blank CELL covers the module.")
            assigned[key] = where
            groups[module, title].append(label)
            available[title][label].update(rooms[label])
    missing = [m+"/"+c for m in modules for c in modules[m] if m+"/"+c not in assigned]
    if missing:
        raise ValueError(f"{TYPES} missing {len(missing)} cell mappings including {summary(missing)}")
    types = [dict(module=m, title=t, **({} if len(cells)==len(modules[m]) else {"cells":cells}))
             for (m,t), cells in groups.items()]

    grants, seen, empty = {}, {}, set()
    for where, (title, tag, cell, end, bed) in records(folder / TAGS, TAG_COLUMNS):
        if title not in available:
            raise ValueError(f"{where} unknown TYPE {title!r}. Match {TYPES} exactly.")
        if title in empty or (tag == NO_TAGS and (title in seen or cell or end or bed)):
            raise ValueError(f"{where} {NO_TAGS} must be the only row for {title!r}, with no selectors")
        seen[title] = where
        if tag == NO_TAGS:
            empty.add(title)
            continue
        if tag not in catalog:
            raise ValueError(f"{where} unknown TAG {tag!r}. Check bedTags in local.json.")
        if tag in layout_tags:
            raise ValueError(f"{where} {tag!r} already comes from layoutTags. Choose one source per tag.")
        grant = grants.setdefault((title,tag), dict(title=title,tag=tag))
        if "all" in grant or (not cell and ("cells" in grant or "beds" in grant)):
            raise ValueError(f"{where} duplicate or overlapping all-bed assignment for {title!r} / {tag!r}")
        if not cell:
            if end or bed:
                raise ValueError(f"{where} BED or THROUGH requires CELL")
            grant["all"] = True
            continue
        for label in selected_cells(where, cell, end, available[title]):
            if label not in available[title]:
                raise ValueError(f"{where} unknown cell {label!r} for {title!r}. Preserve leading zeros.")
            if bed and bed not in available[title][label]:
                raise ValueError(f"{where} unknown bed {label}/{bed} for {title!r}. Check inventory.json.")
            if (label in grant.get("cells", []) or
                    any(c == label and (not bed or b == bed) for c,b in grant.get("beds", []))):
                raise ValueError(f"{where} duplicate or overlapping assignment for {title!r} / {tag!r} at {label}/{bed}")
            if bed:
                grant.setdefault("beds", []).append([label, bed])
            else:
                grant.setdefault("cells", []).append(label)
    missing = sorted(available.keys() - seen.keys())
    if missing:
        raise ValueError(f"{TAGS} missing {len(missing)} title entries including {summary(missing)}. "
                         f"Use {NO_TAGS} only for confirmed untagged types.")
    return types, list(grants.values())
