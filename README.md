# House

An offline housing planner for exploring moves, checking capacity and testing placement rules with fictional people. The included layout uses five invented facilities. Open [Housing-Demo.html](Housing-Demo.html) from a local copy in a modern browser. No installation or server is needed to run the demo.

![Five sections of the housing planner](prototype/Home.png)

### Try a three-move plan

Open **Moves** and choose **Find placements**. Two people are in the starting batch. An extra move frees the accessible bed needed by Jordan Ellis. Review **Why this move?**, inspect the suggested bed, and compare an alternative. Approval is simulated and edits last until the tab reloads.

### Edit just one bed

Choose **Browse → Tags** to see the tags on each bed. Select a bed, search for a tag or use the × on an existing tag, then choose **Save changes**. You can also select **Edit tags** from the normal bed details. Try adding **Wheelchair accessible** to Willow, floor 1, ELM, cell 07, bed 001. Run **Find placements** again and the two staged people can move without moving Evan.

**Bed tags** sets shared defaults. A change in Browse applies only to that physical bed. **Restore defaults** reconnects it to the current shared settings. The preview updates placement checks, housing review and capacity trends. Class ranges and housing designations stay with the module. Reloading clears demo edits.

[See the Tags view](prototype/Browse-tags.png) · [See the single-bed editor](prototype/Edit-bed-tags.png)

### Find people and check capacity

In **Find**, type `MED, K/S` or use **Choose hazards** to select both from the catalog. Each result shows the matching hazard codes and names. **Match all** requires every term. **Match any** includes people who match at least one. These controls also work in **Moves → Add person**.

In **Trends**, search for **Tier jumper safe** and **Lower bunk**. Select both and switch between **Match all** and **Match any**. The same chart shows open spaces, occupancy or usable capacity for 4, 8 or 12 simulated weeks. Select a facility or security class to narrow the results. Each bed counts once, subject to its module limit.

[Presenter guide](Presenter-guide.pdf) · [Walkthrough](SCENARIOS.md) · [Layout format](LAYOUT.md)

### Keep site work separate

Use a trusted clone for updates and a separate folder for the site's layout, tags, rules and generated HTML. A site preview uses fictional occupants even when a local layout is supplied. It has no sign-in or live submission.

1. Follow [ON_PREM.md](ON_PREM.md) for the agent prompt and setup. Put the site layout in the site folder **before running init**.
2. Use `py policy.py layout` to confirm the source and counts. Run `py policy.py init` to create only missing input files.
3. Use `py update.py` in the clone when you want to bring in app changes. It backs up site inputs, checks for conflicting changes, fast-forwards the checkout, and rebuilds the site preview when configured.

Local files are excluded from ordinary Git staging. Keep site files, reports, screenshots of site data and backups off GitHub. The shared HTML and screenshots in this repository use the fictional demo.

### Development

Python 3.10+ and Node.js 18+ are needed for the build and policy checks. Use `python3` instead of `py` on systems without the Windows launcher.

```powershell
py prototype/build.py
py policy.py example
py tests/policy_test.py
py tests/update_test.py
node --test --test-reporter=dot tests/demo.test.js tests/layout.test.js
```

The [browser checks](ON_PREM.md#regression-checks) use Playwright and Chromium. For site work, keep the shared sample files unchanged.
