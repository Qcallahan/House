# Housing workspace

For a site import, read [ON_PREM.md](ON_PREM.md) and [LAYOUT.md](LAYOUT.md) first. Confirm the intended private site folder in `HOUSING_SITE_DIR`. Run `py policy.py backup` before editing. Preserve existing entries unless the source changes them.

Keep site work in the private site folder. Leave tracked app files, demo files and examples unchanged. Do not commit, push or force-add site material. Use these four inputs.

1. `policy/layout.csv` contains the site inventory. Install it first. Run `py policy.py layout` and confirm **local layout.csv** and the source counts, then `py policy.py init`. Never use the fallback training layout for site work.
2. `policy/local.json` holds approved tag names, rules and test cases. Keep `requireLayout` true and `bedSource` set to `csv`. Start with `layoutTags` empty.
3. `policy/module-types.csv` maps each module or individual cell to its exact spreadsheet title.
4. `policy/bed-tags.csv` assigns tags by title to all beds, cell ranges or specific beds. Use `[none]` only when staff confirm a type gets no assigned tags.

Run `py policy.py beds` before building rules. Reconcile `policy/bed-map.json` with approved records by FAC, POST, WARD, CELL and BED. Check both sides of ranges and every module sharing a title. Report unmapped labels and conflicts. Existing JSON-only imports have separate instructions in ON_PREM.md.

Use the supplied approved definitions as the source of truth. Record unresolved cases for staff. Never infer a restriction from history, a name, a sample tag or another agent's recommendation. Keep site material on premises. This is an offline preview with fictional people. It has no live submission or sign-in.

For a full preview run `py policy.py check`, `py policy.py build` and `py policy.py verify`. Check exit codes. A previous output can remain after a failed run. Report the verified version ID, counts, test outcomes, file paths and unresolved items. Use `Housing-Preview.html` for site work and leave `Housing-Demo.html` as the fictional walkthrough.

For app development, keep all public examples fictional. Edit source under `prototype`, rebuild with `py prototype/build.py`, and run the regression checks in [ON_PREM.md](ON_PREM.md). For an authorized app update run `py update.py` with the same site folder. Avoid resets, forced pulls, cleaning ignored files and replacing the repository with a ZIP.
