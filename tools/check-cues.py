#!/usr/bin/env python3
"""Validate content/sound-cues.json against /tmp/hanko-cues/required.json (if present)."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CUES = os.path.join(HERE, "..", "content", "sound-cues.json")
REQUIRED = "/tmp/hanko-cues/required.json"
FIELDS = ("kana", "say", "cue", "name")


def main():
    problems = []
    try:
        with open(CUES, encoding="utf-8") as f:
            cues = json.load(f)
    except Exception as e:
        print("cannot load %s: %s" % (CUES, e))
        return 1
    if not isinstance(cues, list):
        print("sound-cues.json must be a JSON array")
        return 1

    seen_kana, seen_name = {}, {}
    for i, c in enumerate(cues):
        if not isinstance(c, dict):
            problems.append("entry %d is not an object" % i)
            continue
        for k in FIELDS:
            v = c.get(k)
            if not isinstance(v, str) or not v.strip():
                problems.append("entry %d (%s): missing/empty %s" % (i, c.get("kana"), k))
        kana, name = c.get("kana"), c.get("name")
        if isinstance(kana, str):
            if kana in seen_kana:
                problems.append("duplicate kana %s (entries %d and %d)" % (kana, seen_kana[kana], i))
            seen_kana.setdefault(kana, i)
        if isinstance(name, str) and name.strip():
            key = name.strip().lower()
            if key in seen_name:
                problems.append("duplicate name '%s' (%s and %s)" % (name, cues[seen_name[key]].get("kana"), kana))
            seen_name.setdefault(key, i)

    if os.path.exists(REQUIRED):
        with open(REQUIRED, encoding="utf-8") as f:
            req = json.load(f)
        for r in req:
            if r["kana"] not in seen_kana:
                problems.append("required kana %s has no entry" % r["kana"])

    if problems:
        for p in problems:
            print(p)
        return 1
    print("cues OK: %d" % len(cues))
    return 0


if __name__ == "__main__":
    sys.exit(main())
