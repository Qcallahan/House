# On-premises tag and rule handoff

**Give the agent this task**

> Read AGENTS.md, LAYOUT.md and ON_PREM.md. Confirm the private site folder. Back up current inputs. Install or verify policy/layout.csv before init. Use only approved sources for policy/local.json, policy/module-types.csv and policy/bed-tags.csv. Reconcile the bed map, including repeated titles, mixed modules and exceptions. Then load the rules and cases, check, build and verify. Return the layout source, version ID, counts, test results, file paths and discrepancies. Keep everything on premises. Leave the shared app untouched.

**The deliverable is Housing-Preview.html.** It uses the imported catalog and rules with fictional people, simulated occupancy and the selected layout. The demo's people and availability are unsuitable for live decisions. Do not put names, booking data, vital records, enemy lists, secrets or credentials into the policy file. Keep the folder and generated files on the internal system. The HTML contains readable policy data.

## 1. Prepare the copy

Use a Git clone for updates. An offline copy or extracted ZIP can run the same build. Open a terminal beside `policy.py`. Use Python 3.10+ and Node.js 18+ with their standard libraries. No server or network service is needed for the build. On systems without the Windows Python launcher use `python3` in place of `py`.

Keep the private folder beside the clone. The example below uses a sibling folder named `Internal-Site`. In each new PowerShell session set the same path before working. All site-relative paths below start there. The app prints the folder before every site command. Without this setting, the default paths are inside the checkout and ignored by Git.

Place the approved [layout CSV](LAYOUT.md) in the private folder's `policy` subfolder **before init**. Use `py policy.py backup` first when replacing existing files. A real layout must produce **local layout.csv** in the terminal. Stop if you see **fictional demo** for a site build.

```powershell
$env:HOUSING_SITE_DIR = (Resolve-Path -LiteralPath '..\Internal-Site').Path
py --version
node --version
py policy.py example
py policy.py layout
py policy.py init
```

The example should report **7 person tags, 7 bed tags, 6 rules including K/S and 8 passing cases**. It reads the fictional [config](policy/example-sheets/config.json), [module types](policy/example-sheets/module-types.csv) and [bed tags](policy/example-sheets/bed-tags.csv). It never publishes a preview.

`init` refreshes `policy/inventory.json` from the selected layout. It creates only missing configuration and assignment sheets. Leave the example files unchanged. The starter has a blank separation level and no cases so you can check the beds first.

| File | How to use it |
| --- | --- |
| `policy/layout.csv` | **Input** for facilities, posts, modules, cells, beds and their properties. Supply this separately. |
| `policy/local.json` | **Input** for the catalog, rules and cases. Save as UTF-8 JSON. |
| `policy/module-types.csv` | **Input** for exact titles. Starts with one row for each module with bed labels. |
| `policy/bed-tags.csv` | **Input** for tags on each title, cell or bed. Starts with a header only. |
| `policy/inventory.json` | Reference for module IDs, cell labels, bed suffixes and physical features. Use the approved title mapping. |
| `policy/bed-map.json` | Generated counts, missing selectors and the exact title and assigned tags for each bed. |
| `policy/coverage.json` | Generated report with code mappings, test coverage, bed counts, affected modules and warnings. |
| `Housing-Preview.html` | Standalone site preview. Reload restores the compiled policy. Changes made through the menus last only in that tab. |
| `Housing-Demo.html` | Original sample walkthrough. Building a preview never changes it. |

## 2. Import and check bed assignments

The imported assignments are the starting point for **Browse → Tags**. Staff can add or remove a tag on one exact FAC, POST, WARD, CELL and BED combination, including a tag inherited from multiple sources. A change on that bed takes precedence over later shared changes to the same tag. Other tags still follow the defaults. **Restore defaults** clears the individual settings for that bed. The preview keeps these edits in memory until reload and never rewrites the site files. Keep the approved source inventory and assignment sheets as the reference for validation.

The **Trends** picker reads the site's bed tag catalog, assignments, physical tags and class ranges. No chart configuration is needed. Confirm a known tag pair in **Match all** and **Match any**, including a bed that has both. Compare the results against the bed map and module limits. The preview applies today's bed tags, limits and status to simulated weekly occupancy. A production history requires dated source records.

To test **Find**, create a fictional arrival with two imported person tags. Search by both codes separated by a comma. Confirm the badges show the approved names and codes. Check **Choose hazards** for further tags, including those with no assigned people.

Keep `"bedSource":"csv"` in `policy/local.json`. Start by listing the exact approved bed tag names in `bedTags`. Include tags used by rule targets, alternatives, scope and exceptions. The editor shortcut recognizes `Ad-sep`. The app handles class and housing designation separately.

Keep `layoutTags` empty unless staff confirm a physical feature on **every** matching bed in this layout. To enable a confirmed feature such as `Lower bunk`, include its exact name from `inventory.json` in both `layoutTags` and `bedTags`. Each tag comes from one source. The CSV import disables all other sample floor and bunk tags.

### Map titles in module-types.csv

Use the approved workbook and alias crosswalk. Match FAC, POST and WARD together, then CELL where specified. Preserve the original TYPE wording, punctuation and case. Never derive tags from those words. Read and write CSV as UTF-8 with all fields treated as text. Use a CSV writer to preserve quoted commas and leading zeros like `04` and `001`.

Leave CELL blank for a single title across a whole module. For mixed modules, replace that module row with one row per cell. Every cell must appear exactly once. The following is an excerpt.

```csv
FAC,POST,WARD,CELL,TYPE
W,3,ROSE,,"Example shared, two modules"
S,2,PINE,,"Example shared, two modules"
W,1,ASH,01,Example mixed
W,1,ASH,02,Example mixed
W,1,ASH,03,Example remainder
```

### Assign tags in bed-tags.csv

Each assignment applies to **every cell with that exact TYPE** across all matching modules, limited by any selectors on its row. Repeat a title for additional tags or disjoint selections. Leave unused fields empty. Use `[none]` as the sole TAG row only when staff confirm the title grants no tags. Never use it for an unknown title.

```csv
TYPE,TAG,CELL,THROUGH,BED
Example separation,Ad-sep,,,
"Example shared, two modules",Tier jumper safe,10,16,
Example clinic,Wheelchair accessible,04,,001
Example mixed,Example bed tag,01,,B
Example mixed,Example bed tag,02,,T
Example remainder,[none],,,
```

| Desired coverage | CELL | THROUGH | BED |
| --- | --- | --- | --- |
| Every bed of this type | blank | blank | blank |
| All beds in cell 04 | 04 | blank | blank |
| Every bed in cells 10 through 16 inclusive | 10 | 16 | blank |
| Bed 001 in cell 04 | 04 | blank | 001 |
| Only bed B in each cell from 08 through 10 | 08 | 10 | B |

Use separate rows for nonnumeric or discontinuous cells. For a source listing individual beds, join each exact five-part key to its TYPE first. Compare the resulting assignments with **every** module sharing the title. If two locations with the same TYPE, CELL and BED need different assignments, flag the discrepancy for staff. Do not invent a title or silently widen the assignment.

### Verify before adding rules

```powershell
py policy.py beds
```

This runs independently of person tags, rules and test cases. It checks the sheets against the bundled layout and writes only `policy/bed-map.json` on success. A failed check may leave an older map. Fix the reported file and line, then rerun. Never replace an unknown label with a nearest match.

1. Confirm the terminal says **CSV beds**. Compare the module, cell and label counts with the source. The fictional example has 26 modules with labels, 329 cells and 817 bed labels. Record extra or missing physical locations for reconciliation. Only layout.csv defines the site's locations.
2. Check `grants[].modules` for each title and tag. Inspect `grants[].missing` when a selector exists in only some modules. In the example, cells 10–16 mark 14 beds in `W/3/ROSE` and 21 in `S/2/PINE`. Cells 09 and 17 stay outside that assignment.
3. Compare `byBed` to the source in both directions using `FAC/POST/WARD/CELL/BED`. For example `W/1/ASH/01/B` receives the individual example tag and `W/1/ASH/01/T` does not. Check untagged beds and each tag's full set of IDs. Counts alone can hide a misplaced tag. The `inService` flag requires open status and a positive module capacity.

**Existing JSON-only imports.** An existing configuration with `grants` and no `bedSource` retains the older [inline JSON format](policy/example.json). This format uses the layout's physical tags and retains sample titles on unmapped cells. To migrate, back up the existing files, reconcile all `moduleTypes` and `grants` into the two sheets, then remove those keys from the working JSON and set `bedSource` to `csv`. Confirm physical tags separately. The checker rejects mixed sources. Compare the maps before and after migration.

## 3. Enter the person catalog

Keep `version` equal to 1. Use ordinary JSON strings and arrays. Keep leading zeros, slash characters and capitalization exactly as provided. References use the exact code or name, even though the search boxes are more forgiving. Duplicate fields and unknown keys fail validation. Array indices in error messages start at zero.

- **personTags** has one row per person code. Give it a unique `code` and a unique display `name`. Retain the special code `K/S`. Use `informationOnly: true` only for an explicitly confirmed profile-only tag. Every other code needs its own rule or the shared K/S configuration. A rule for everyone does not establish the meaning of an individual tag.
- **sampleKey** is optional. Omit it for a new code. It attaches an approved code to an existing fictional example, so use it only for an exact match. Keys are `access` for wheelchair access, `tier` for tier jumper, `worker`, `lower` for lower level, `gen`, `pc`, `a`, `b`, `medical`, `cv` and `gas`. Unmapped sample hazards are removed, except K/S. Create fictional arrivals to exercise new codes. Historical counts in Trends remain illustrative.

## 4. Enter each approved rule once

A tag referenced by a rule must match at least one in-service bed in the preview. Investigate zero matches before adding a rule.

`keepSeparate` is one shared rule with `level` set to `cell` or `module`. Choose the scope explicitly with `include` and `exclude`. A pair remains restricted if either location is in scope. Named pairs belong in a separate source. K/S alone does not identify an enemy. The preview uses the existing fictional pairs.

Each row in `rules` requires these six fields.

| Field | Meaning |
| --- | --- |
| `person` | One exact person code, or `*` for everyone. |
| `action` | `require` requires the bed tag. `avoid` blocks beds carrying it. `reserve` requires the tag and restricts use of the bed to the owner or another explicitly permitted reservation backup. |
| `bed` | One name from `bedTags`. A person and target pair can occur only once. |
| `fallback` | `"stop"` blocks a mismatch. `"any"` allows another eligible bed with a warning. An array such as `["Group B","Group C"]` allows those alternatives with a warning. Avoid rules always use `"stop"`. |
| `include` | An empty array covers all beds. Otherwise a bed needs at least one listed tag. |
| `exclude` | Any listed tag excludes the bed from the rule. Use `["Ad-sep"]` where approved. An empty array means no exceptions. |

The planner checks for an open preferred bed across the allowed facilities before using a fallback. Other blocks still apply. For a reservation, include and exclude restrict **backup beds only**. For an absolute reservation use empty scope arrays. The engine supports one reservation per person and one owner per bed. Use separate require and avoid rules if staff need different scopes for each direction.

If an approved rule cannot be represented, log the exact source reference and missing behavior. Examples include multiple simultaneous reservations, a priority order between fallback tags or rules depending on combinations of hazards. Do not silently approximate an unsupported rule or mark it informational to get a passing build. Keep the preview designated incomplete until staff resolve gaps.

## 5. Check expected behavior

Add at least one fictional entry to `cases`. Use staff-approved expected results. Aim for a matching example and a blocked example for every rule, both sides of each boundary, and a warning for each fallback. Include the expected `reason` substring to catch a test that blocks for the wrong reason.

```json
{"codes":["JMP"],"sex":"Male","class":2,"bed":"W/3/ROSE/09/B","expect":"block","reason":"Missing"}
```

Use `module/cell/bed` for the bed ID. The module ID itself already contains the facility, post and ward. The example uses module `W/3/ROSE`, cell `09`, bed `B`. Sex values are `Male`, `Female` or `Unconfirmed`. Class is an integer from 1 to 6. Results are `pass`, `block` or `warning`.

Cases run the actual bed checks on an empty occupancy map. A warning means the bed is a potential fallback. Use the browser with a fictional batch to verify availability, enemy pairs, backup priority, movement chains and final review. The demo search has a time limit. An incomplete search does not establish impossibility.

## 6. Validate, build and verify

Run these commands in order. Stop at the first nonzero exit, correct the reported entry and repeat. No output from a failed run counts as verified.

```powershell
py policy.py check
py policy.py build
py policy.py verify
```

- **check** validates the configuration and runs the planner cases without changing any outputs.
- **build** validates first and writes the preview, coverage report and bed map. A validation failure leaves previous outputs untouched. Close a locked output file if Windows reports a write error.
- **verify** rebuilds in memory and compares all three files byte for byte. Run it again after transfer or any change. A stale or missing file fails verification.

Open `Housing-Preview.html` in a new tab. Confirm the **Policy preview** ID on Home matches the terminal and report. Open **Bed tags** and search for a source ID such as `W/3/ROSE`. Verify the title and assigned beds. Switch to **Rules** and inspect the rule. The preview starts with an empty batch. Search intake by code and name, stage an example and inspect the matching bed. Check any K/S exception using a named fictional pair. Refresh and confirm the imported definitions remain.

Reconcile the report with the original sources. Compare distinct codes, information-only entries, rule targets, all exceptions, matching module IDs and per-module counts. The report counts matching bed labels separately from available places. A passing check cannot detect a source row omitted entirely from the input or a plausible but incorrect policy. Have staff review the mapping and expected results. Return the version ID, command outcomes, remaining gaps and file paths.

## Update the app while retaining site changes

Run `py update.py` in a trusted Git checkout with the same `HOUSING_SITE_DIR`. The command backs up existing inputs locally, fetches from the configured upstream, and fast-forwards without creating a merge commit. It stops on local code edits, diverging history, or an incoming commit that tracks a private input. It rebuilds and verifies an existing site's preview. A rule validation failure leaves the previous preview in place. The checkout may already have advanced. Read the error and reconcile the affected inputs before rebuilding.

If the installation is air-gapped, update from an approved internal mirror or unpack a new version into a separate app folder. Point the new version at the same private folder. Run the checks in section 6. Never copy the site files back to GitHub.

Use `py policy.py backup` before editing. Both `init` and validated builds also save the input files in `policy/backups` under the private folder. Identical revisions reuse their verified snapshot. To recover, back up current work, copy the desired revision's input files to a **new** site folder's `policy` subfolder, set the site path, and rebuild and verify there. The SHA-256 manifest is for comparison only. Avoid global Git clean commands that delete ignored files.

## Regression checks

Run the following from the folder root. They use test fixtures and leave local policy input untouched.

```powershell
py tests/policy_test.py
py tests/update_test.py
node --test --test-reporter=dot tests/demo.test.js tests/layout.test.js
```

The following checks additionally need Python Playwright and its Chromium browser preinstalled on the local machine. The catalog test generates its own large preview in a temporary directory. The other two use the original demo.

```powershell
py tests/catalog_smoke.py
py tests/demo_smoke.py
py tests/board_audit.py
```
