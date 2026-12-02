"""Print what must be authored for one level: new radicals and the kanji.
Applies content/components.json (curated component override) like the build does.
Usage: python3 tools/worksheet.py LEVEL   -> JSON on stdout"""
import json, os, sys
lv = int(sys.argv[1])
src = {k["char"]: k for k in json.load(open("content/source/kanji.json"))}
plan = json.load(open("content/levels.json"))
over = json.load(open("content/components.json")) if os.path.exists("content/components.json") else {}
comps = lambda ch: over[ch] if ch in over else src[ch]["components"]

def mn(level):
    path = f"content/mnemonics/level-{level:02d}.json"
    return json.load(open(path)) if os.path.exists(path) else {}
mnem = {l: mn(l) for l in range(1, lv + 1)}
names = {}  # glyph -> first meaning, from earlier or same level files
for l in range(1, lv + 1):
    for key, a in mnem[l].items():
        if key.startswith("r:") and a.get("meanings"):
            names.setdefault(key[2:], a["meanings"][0])

cues = {c["kana"]: c for c in json.load(open("content/sound-cues.json"))} if os.path.exists("content/sound-cues.json") else {}
seen = set(); out = None
for p in plan:
    new = []
    for ch in p["kanji"]:
        for c in comps(ch):
            if c not in seen:
                seen.add(c); new.append(c)
    if p["level"] == lv:
        def kan(ch):
            cs = comps(ch)
            k = {"key": f"k:{ch}", "dictionary_meanings": src[ch]["meanings"][:4], "on": src[ch]["on"], "kun": src[ch]["kun"],
                 "radicals": cs, "radical_names": {c: names[c] for c in cs if c in names},
                 "default_asked": "on" if src[ch]["on"] else "kun"}
            cur = mnem[lv].get(f"k:{ch}", {})
            if "meanings" in cur: k["current_meanings"] = cur["meanings"]
            if "asked" in cur: k["current_asked"] = cur["asked"]
            asked = cur.get("asked") or k["default_asked"]
            if src[ch][asked]:
                k["asked_reading"] = src[ch][asked][0]
                if k["asked_reading"] in cues: k["cue"] = cues[k["asked_reading"]]
            return k
        out = {"level": lv,
               "radicals": [{"key": f"r:{c}", "also_a_kanji_meaning": src[c]["meanings"][:2] if c in src else None,
                             **({"radical_name": names[c]} if c in names else {})} for c in new],
               "kanji": [kan(ch) for ch in p["kanji"]]}
print(json.dumps(out, ensure_ascii=False, indent=1))
