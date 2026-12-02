"""Check one authored level file against its worksheet. Usage: python3 tools/check-level.py LEVEL"""
import json, subprocess, sys
lv = int(sys.argv[1])
ws = json.loads(subprocess.check_output([sys.executable, "tools/worksheet.py", str(lv)]))
try:
    a = json.load(open(f"content/mnemonics/level-{lv:02d}.json"))
except Exception as e:
    sys.exit(f"level {lv}: cannot read file: {e}")
errs = []
want = [r["key"] for r in ws["radicals"]] + [k["key"] for k in ws["kanji"]]
for k in want:
    e = a.get(k)
    if not e: errs.append(f"missing {k}"); continue
    ms = e.get("meanings")
    if not (isinstance(ms, list) and ms and all(isinstance(m, str) and m.strip() for m in ms)): errs.append(f"{k}: bad meanings")
    if not str(e.get("meaning", "")).strip(): errs.append(f"{k}: no meaning mnemonic")
    if k.startswith("k:"):
        w = next(x for x in ws["kanji"] if x["key"] == k)
        if e.get("asked") not in ("on", "kun"): errs.append(f"{k}: asked must be on or kun")
        elif not w[e["asked"]]: errs.append(f"{k}: asked={e['asked']} but kanji has no such reading")
        if not str(e.get("reading", "")).strip(): errs.append(f"{k}: no reading mnemonic")
for k in a:
    if k not in want: errs.append(f"unexpected key {k}")
print(f"level {lv}: " + ("OK" if not errs else "; ".join(errs)))
sys.exit(1 if errs else 0)
