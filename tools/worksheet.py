"""Print what must be authored for one level: new radicals and the kanji.
Usage: python3 tools/worksheet.py LEVEL   -> JSON on stdout"""
import json, sys
lv = int(sys.argv[1])
src = {k["char"]: k for k in json.load(open("content/source/kanji.json"))}
plan = json.load(open("content/levels.json"))
seen = set(); out = None
for p in plan:
    new = []
    for ch in p["kanji"]:
        for c in src[ch]["components"]:
            if c not in seen:
                seen.add(c); new.append(c)
    if p["level"] == lv:
        out = {"level": lv,
               "radicals": [{"key": f"r:{c}", "also_a_kanji_meaning": src[c]["meanings"][:2] if c in src else None} for c in new],
               "kanji": [{"key": f"k:{ch}", "dictionary_meanings": src[ch]["meanings"][:4], "on": src[ch]["on"], "kun": src[ch]["kun"],
                          "radicals": src[ch]["components"], "default_asked": "on" if src[ch]["on"] else "kun"} for ch in p["kanji"]]}
print(json.dumps(out, ensure_ascii=False, indent=1))
