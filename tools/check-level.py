"""Check one authored level file against its worksheet.
Usage: python3 tools/check-level.py LEVEL [--strict]
--strict also enforces the writing standard (story length, radical names, sound cue)."""
import json, re, subprocess, sys
lv = int(sys.argv[1]); strict = "--strict" in sys.argv
ws = json.loads(subprocess.check_output([sys.executable, "tools/worksheet.py", str(lv)]))
try:
    a = json.load(open(f"content/mnemonics/level-{lv:02d}.json"))
except Exception as e:
    sys.exit(f"level {lv}: cannot read file: {e}")
errs = []
words = lambda s: len(re.findall(r"[A-Za-z']+", s))
has = lambda text, w: w.lower() in text.lower()
want = [r["key"] for r in ws["radicals"]] + [k["key"] for k in ws["kanji"]]
seen_text = {}
for k in want:
    e = a.get(k)
    if not e: errs.append(f"missing {k}"); continue
    ms = e.get("meanings")
    if not (isinstance(ms, list) and ms and all(isinstance(m, str) and m.strip() for m in ms)): errs.append(f"{k}: bad meanings"); continue
    story = str(e.get("meaning", "")).strip()
    if not story: errs.append(f"{k}: no meaning mnemonic")
    if k.startswith("r:"):
        if strict:
            if words(story) < 8: errs.append(f"{k}: picture sentence under 8 words")
            if not has(story, ms[0]): errs.append(f"{k}: picture does not contain the name '{ms[0]}'")
        continue
    w = next(x for x in ws["kanji"] if x["key"] == k)
    hook = str(e.get("reading", "")).strip()
    if e.get("asked") not in ("on", "kun"): errs.append(f"{k}: asked must be on or kun"); continue
    if not w[e["asked"]]: errs.append(f"{k}: asked={e['asked']} but kanji has no such reading"); continue
    if not hook: errs.append(f"{k}: no reading mnemonic")
    if strict:
        if w.get("current_meanings") and ms != w["current_meanings"]: pass
        if words(story) < 25: errs.append(f"{k}: meaning story under 25 words ({words(story)})")
        for g, name in w["radical_names"].items():
            if not has(story, name): errs.append(f"{k}: story does not name radical '{name}' ({g})")
        if not any(has(story, m) for m in ms): errs.append(f"{k}: story does not contain a meaning ({ms[0]})")
        if words(hook) < 15: errs.append(f"{k}: reading hook under 15 words ({words(hook)})")
        kana = w[e["asked"]][0]
        if kana not in hook: errs.append(f"{k}: hook does not contain the kana {kana}")
        if w.get("cue") and w.get("asked_reading") == kana and not has(hook, w["cue"]["name"]): errs.append(f"{k}: hook does not use the cue '{w['cue']['name']}' for {kana}")
        if not any(has(hook, m) for m in ms): errs.append(f"{k}: hook does not mention a meaning ({ms[0]})")
        for t in (story, hook):
            if t in seen_text: errs.append(f"{k}: text repeats {seen_text[t]}")
            seen_text[t] = k
for k in a:
    if k not in want: errs.append(f"unexpected key {k}")
print(f"level {lv}: " + ("OK" if not errs else "; ".join(errs)))
sys.exit(1 if errs else 0)
