"""Read the site's inventory as data. Each location component is an exact string."""
import re
from bed_import import records

COLUMNS = ("FAC","FACILITY","POST","WARD","MODULE","CELL","BED","CAPACITY",
           "MIN_CLASS","MAX_CLASS","HOUSING","LOWER_LEVEL","ROOM","STATUS")


def read(path):
    facilities, names, floors, modules, codes, rooms, identifiers = {}, {}, {}, {}, {}, {}, {}
    for where,row in records(path,COLUMNS):
        fac,facility,post,ward,code,cell,bed,limit,low,high,area,lower,kind,status = row
        def check(ok,message):
            if not ok:
                raise ValueError(f"{where} {message}")
        for column, value in zip(COLUMNS[:7],row[:7]):
            if column in ("CELL","BED") and status=="module":
                check(not value, "module-only rows require empty CELL and BED")
                continue
            pattern = r"[\w][\w .()-]{0,55}" if column=="FACILITY" else r"[A-Za-z0-9][A-Za-z0-9_.-]{0,39}"
            check(re.fullmatch(pattern,value) and value not in ("__proto__","constructor","prototype"),
                  f"invalid {column} {value!r}. Use plain names and exact location codes.")
            prefix = tuple(row[:COLUMNS.index(column)])
            check(identifiers.setdefault((prefix,value.upper()),value)==value,
                  f"inconsistent capitalization for {column} {value!r}")
        check(re.fullmatch(r"[0-9]{1,7}",limit),"CAPACITY needs a nonnegative integer")
        check(re.fullmatch("[1-6]",low) and re.fullmatch("[1-6]",high) and low<=high,
              "MIN_CLASS and MAX_CLASS must form a range within 1 through 6")
        check(area in ("men","women"),"HOUSING must be men or women")
        check(lower in ("yes","no"),"LOWER_LEVEL must be yes or no")
        check(status in ("open","closed","unverified","module"),"unknown STATUS")
        check(kind in ("cell","dorm") if status!="module" else kind=="","invalid ROOM")
        check(facilities.setdefault(fac,facility)==facility and names.setdefault(facility.casefold(),fac)==fac,
              "each FAC must map to one distinct FACILITY")
        check(floors.setdefault((fac,post),lower)==lower,"conflicting LOWER_LEVEL for this post")
        key=(fac,post,ward)
        check(codes.setdefault((fac,code.casefold()),key)==key,"MODULE display code repeats inside facility")
        meta=dict(fac=fac,facility=facility,floor=post,ward=ward,code=code,limit=int(limit),
                  low=int(low),high=int(high),area=area,lower=lower=="yes")
        if key in modules:
            existing=modules[key]
            check(status!="module" and existing["cells"],"duplicate or conflicting module-only row")
            check(all(existing[k]==v for k,v in meta.items()),"inconsistent module properties")
        else:
            modules[key]=dict(**meta,cells=[])
        if status=="module":
            continue
        room=(*key,cell)
        if room not in rooms:
            rooms[room]=dict(label=cell,dorm=kind=="dorm",beds=[],status=[])
            modules[key]["cells"].append(rooms[room])
        item=rooms[room]
        check(item["dorm"]==(kind=="dorm"),"conflicting ROOM types")
        check(bed not in item["beds"],"duplicate bed "+"/".join((*room,bed)))
        item["beds"].append(bed)
        item["status"].append(status)
    if not rooms:
        raise ValueError("layout.csv requires at least one bed. No demo layout was substituted.")
    return list(modules.values())
