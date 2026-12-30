"""Run offline Node 3D spatial/assembly/kinematic/badge auditor + counterexample self-tests under low_load.py."""
import hashlib, json, subprocess, sys
from pathlib import Path
from edition import A, H, app_scenes, read
from notebook import course_modules
from atlas_inputs import items, extras, seen, demo

def main():
    only = sys.argv[1:] if len(sys.argv) > 1 else None
    html_bytes = H.read_bytes()
    html_sha = hashlib.sha256(html_bytes).hexdigest()

    catalog = {}
    for i, x in items.items():
        title, url, note = extras[i][0]
        catalog[x["id"]] = dict(title=title, url=url, note=note, demo=demo.get(i), label="", videos=[], additional=[])
    added, _ = course_modules(catalog, items)

    core = [read(A / "src/core" / name) for name in ("cad3d.js", "diagram2d.js", "engine3d.js")]
    modules = app_scenes()
    Path("atlas-proof").mkdir(exist_ok=True)
    out_path = str(Path("atlas-proof/audit_3d_report.json").resolve())

    payload = json.dumps({
        "html_sha256": html_sha,
        "core": core,
        "modules": modules,
        "extend": added,
        "only": only,
        "outPath": out_path,
    }, ensure_ascii=False)

    proc = subprocess.run(
        ["node", "checks/spatial3d.cjs"],
        input=payload.encode("utf-8"),
    )
    if proc.returncode != 0:
        raise SystemExit(proc.returncode)

if __name__ == "__main__":
    main()
