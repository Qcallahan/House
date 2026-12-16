"""Pull app changes without merging site edits. Run explicitly with py update.py."""
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
import policy

ROOT = Path(__file__).resolve().parent


def git(*args):
    return subprocess.run(["git",*args],cwd=ROOT,check=True,stdout=subprocess.PIPE,
                          encoding="utf-8",errors="replace").stdout.strip()


def require_clean():
    if git("status","--porcelain","--untracked-files=no"):
        raise ValueError("Tracked files have edits. Review git status first. No edits were discarded.")


def main():
    if not (ROOT/".git").exists():
        raise ValueError("This folder is a ZIP copy. Use a Git clone for updates. See ON_PREM.md.")
    require_clean()
    local = (policy.LOCAL,policy.DATA/"module-types.csv",policy.DATA/"bed-tags.csv",policy.DATA/"layout.csv")
    before = {path:path.read_bytes() for path in local if path.is_file()}
    policy.backup()
    git("fetch")
    target = git("rev-parse","--verify","@{upstream}^{commit}")
    # Stop on divergence, a local-only commit or an upstream file that would
    # replace an ignored local policy. No hard reset, stash or forced checkout.
    if subprocess.run(["git","merge-base","--is-ancestor","HEAD",target],cwd=ROOT).returncode:
        raise ValueError("Local commits differ from the upstream history. Review them before updating.")
    reserved={"housing-preview.html","policy/local.json","policy/layout.csv","policy/module-types.csv","policy/bed-tags.csv",
              "policy/inventory.json","policy/coverage.json","policy/bed-map.json"}
    for path in git("ls-tree","-r","-z","--name-only",target).casefold().split("\0"):
        if path in reserved or path.startswith(("policy/backups/","site/")):
            raise ValueError(f"Incoming commit tracks a local file ({path}). Update stopped before merging.")
    require_clean()
    print(git("merge","--ff-only","--no-overwrite-ignore",target))
    after = {path:path.read_bytes() for path in local if path.is_file()}
    if after!=before:
        raise ValueError("Site inputs changed during the update. Check them against the backup before building.")
    if policy.LOCAL not in before:
        print("App updated. No local configuration to rebuild.")
        return
    # Run the updated validator in a fresh interpreter. Invalid inputs leave
    # the previously built preview in place.
    actions = ["init"] if all(f in before for f in local[:3]) else []
    for action in actions+["build","verify"]:
        subprocess.run([sys.executable,str(ROOT/"policy.py"),action],cwd=ROOT,check=True)


if __name__=="__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        print("Update did not finish:",error,file=sys.stderr)
        sys.exit(1)
