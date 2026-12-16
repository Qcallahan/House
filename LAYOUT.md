# Replace the training layout

Use one UTF-8 CSV, with one row per physical bed. The app reads the whole file as a replacement inventory. It never adds the training facilities to a supplied layout.

Start with [the example header and six fictional rows](policy/example-sheets/layout-template.csv). Save the real file as `policy/layout.csv` under the site's private folder. Keep columns in this order.

```csv
FAC,FACILITY,POST,WARD,MODULE,CELL,BED,CAPACITY,MIN_CLASS,MAX_CLASS,HOUSING,LOWER_LEVEL,ROOM,STATUS
ZX,Meadow,G,NORTH,North,01,B,3,1,3,men,yes,cell,open
ZX,Meadow,G,NORTH,North,01,T,3,1,3,men,yes,cell,unverified
ZX,Meadow,G,NORTH,North,02,001,3,1,3,men,yes,cell,open
```

| Column | Meaning |
| --- | --- |
| FAC, FACILITY | Stable facility code and distinct display name. Use one name per code. |
| POST, WARD | Floor or post and ward codes. FAC, POST and WARD together identify a module. |
| MODULE | Display code on the board. It must be unique inside the facility. |
| CELL, BED | Exact labels. Keep leading zeros and letters. A bed is identified by FAC, POST, WARD, CELL and BED together. |
| CAPACITY | Nonnegative module limit repeated on every row of the module. Keep it separate from the number of bed labels. |
| MIN_CLASS, MAX_CLASS | Inclusive module range, integers from 1 through 6. |
| HOUSING | `men` or `women` for the module. Report any unsupported designation for review. |
| LOWER_LEVEL | `yes` or `no`, consistent across the same FAC and POST. A rule can use this physical feature only after approval in `layoutTags`. |
| ROOM | `cell` or `dorm`. Use one value for every bed sharing the cell. |
| STATUS | `open`, `closed` or `unverified`. Open means in service. The demo adds simulated occupancy separately. |

For a module that has **no bed inventory**, use a single row with STATUS `module` and empty CELL, BED and ROOM fields. It displays in Browse and contributes zero available beds. Never manufacture beds from the capacity figure.

Codes must start with a letter or digit and may contain ASCII letters, digits, underscores, periods and hyphens. Use simple display names. Preserve case and text exactly. Never include residents or stays. Get any unknown ranges or designations resolved by staff.

### Install or change a layout

1. Confirm `HOUSING_SITE_DIR` points to the intended private folder. Run `py policy.py backup` before modifying existing inputs. Keep your ordinary approved backup as well.
2. Place the CSV in that folder's `policy` subfolder. Run `py policy.py layout` from the app. Check for **local layout.csv** and compare all counts with the approved inventory.
3. Run `py policy.py init`. This refreshes `policy/inventory.json` and creates missing templates. On first setup with a local layout, `requireLayout` is automatically true. Keep it true in `policy/local.json` so a missing file stops the build. Set it to true yourself when moving an existing demo configuration to a local layout.
4. If replacing an earlier inventory, reconcile the existing module types and test addresses against the new IDs. Existing assignments are preserved. To start from fresh templates, use a new private site directory and keep the original intact.
5. Follow [the bed and rule checks](ON_PREM.md#2-import-and-check-bed-assignments). Confirm that both the terminal and `policy/bed-map.json` show **local layout.csv**. Compare exact keys, statuses and assignments, including intentionally excluded modules.

If the file is absent on a fresh training setup, the tool prints **fictional demo**. A malformed file stops processing. Never accept a training build as a site preview.
