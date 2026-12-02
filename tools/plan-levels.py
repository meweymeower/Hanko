"""Append levels for JLPT N3, N2, N1 to content/levels.json (existing levels are never changed).
Usage: python3 tools/plan-levels.py KANJI_DATA_JSON
Order inside each JLPT group: WaniKani level, then frequency. Groups are split into even chunks of <=10."""
import json, math, sys
kd = json.load(open(sys.argv[1]))
src = {k["char"] for k in json.load(open("content/source/kanji.json"))}
plan = json.load(open("content/levels.json"))
have = {c for p in plan for c in p["kanji"]}
for jl in (3, 2, 1):
    cs = [c for c in src if kd[c].get("jlpt_new") == jl and c not in have]
    cs.sort(key=lambda c: (kd[c].get("wk_level") or 99, kd[c].get("freq") or 9999, c))
    n = math.ceil(len(cs) / 10)
    size, extra = divmod(len(cs), n)
    i = 0
    for j in range(n):
        m = size + (1 if j < extra else 0)
        plan.append({"level": len(plan) + 1, "kanji": cs[i:i + m]})
        i += m
json.dump(plan, open("content/levels.json", "w"), ensure_ascii=False, indent=0)
print(len(plan), "levels")
