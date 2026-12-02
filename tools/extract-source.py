"""Regenerate content/source/*.json from open data (run rarely, by hand).

Usage: python3 tools/extract-source.py JAMDICT_DB KRADFILE_U_GZ KANJI_DATA_JSON OUT_DIR
  JAMDICT_DB      jamdict.db from the `jamdict-data` PyPI package (KANJIDIC2 + JMdict)
  KRADFILE_U_GZ   kradfile-u.gz from the `jamdict` PyPI package (KRADFILE)
  KANJI_DATA_JSON kanji.json from github.com/davidluzgouveia/kanji-data (only `jlpt_new` is read)
Keeps JLPT N5-N1 kanji and common JMdict words written only with those kanji.
"""
import gzip, json, re, sqlite3, sys, unicodedata

db_path, krad_path, kd_path, out = sys.argv[1:5]
kd = json.load(open(kd_path))
levels = {k: v["jlpt_new"] for k, v in kd.items() if v.get("jlpt_new") in (1, 2, 3, 4, 5)}
c = sqlite3.connect(db_path)
kata2hira = lambda s: "".join(chr(ord(ch) - 0x60) if "ァ" <= ch <= "ヶ" else ch for ch in s)

krad = {}
for line in gzip.open(krad_path, "rt", encoding="utf-8"):
    if line.startswith("#") or " : " not in line:
        continue
    k, comps = line.strip().split(" : ")
    # NFC: KRADFILE-u has the road radical as a compatibility codepoint (U+FA66) that NFC maps to 辶
    krad[k] = [unicodedata.normalize("NFC", c) for c in comps.split(" ")]

kanji = []
for lit, jlpt in sorted(levels.items()):
    row = c.execute("select ID from character where literal=?", (lit,)).fetchone()
    if not row:
        continue
    cid = row[0]
    gids = [g[0] for g in c.execute("select ID from rm_group where cid=?", (cid,))]
    ph = ",".join("?" * len(gids))
    meanings = [m[0] for m in c.execute(f"select value from meaning where gid in ({ph}) and m_lang='' order by rowid", gids)]
    on, kun = [], []
    for t, v in c.execute(f"select r_type, value from reading where gid in ({ph}) and r_type in ('ja_on','ja_kun') order by rowid", gids):
        if t == "ja_on":
            r = kata2hira(v).replace("-", "")
            if r not in on: on.append(r)
        else:
            r = v.replace("-", "").split(".")[0]
            if r and r not in kun: kun.append(r)
    kanji.append({"char": lit, "jlpt": jlpt, "strokes": kd[lit]["strokes"], "meanings": meanings,
                  "on": on, "kun": kun, "components": krad.get(lit, [])})
json.dump(kanji, open(f"{out}/kanji.json", "w"), ensure_ascii=False, indent=0)

allowed = set(levels)
CJK = re.compile(r"[一-鿿]")
BAD = ("rarely", "irregular", "out-dated", "ateji", "search-only")
SKIP_MISC = ("colloquialism", "slang", "idiomatic", "abbreviation", "derogatory", "archaism", "obsolete", "vulgar", "honorific", "humble")
COMMON = {"ichi1", "news1", "spec1", "gai1"}
vocab = {}
for kid, seq, text in c.execute("select ID, idseq, text from Kanji"):
    chars = CJK.findall(text)
    if not chars or any(ch not in allowed for ch in chars) or "々" in text:
        continue
    if any(any(b in i[0] for b in BAD) for i in c.execute("select text from KJI where kid=?", (kid,))):
        continue
    pri = [p[0] for p in c.execute("select text from KJP where kid=?", (kid,))]
    nf = min([int(p[2:]) for p in pri if p.startswith("nf")] or [99])
    if not (COMMON & set(pri)) and nf > 24:
        continue
    readings = []
    for kaid, kana in c.execute("select ID, text from Kana where idseq=? order by ID", (seq,)):
        restr = [r[0] for r in c.execute("select text from KNR where kid=?", (kaid,))]
        info = [i[0] for i in c.execute("select text from KNI where kid=?", (kaid,))]
        if restr and text not in restr: continue
        if any(any(b in i for b in BAD) for i in info): continue
        if re.search(r'[\u30a1-\u30f6]', kana): continue
        readings.append(kana)
    glosses = []
    for sid, in c.execute("select ID from Sense where idseq=? order by ID", (seq,)):
        sk = [s[0] for s in c.execute("select text from stagk where sid=?", (sid,))]
        if sk and text not in sk: continue
        misc = " ".join(m[0] for m in c.execute("select text from misc where sid=?", (sid,)))
        if any(b in misc for b in SKIP_MISC): continue
        for (g,) in c.execute("select text from SenseGloss where sid=? and lang in ('eng','en','') order by rowid", (sid,)):
            g = re.sub(r"\s*\([^)]*\)", "", g).strip()
            if g and len(g) <= 30 and not g.isdigit() and g not in glosses: glosses.append(g)
        if glosses: break  # first usable sense only
    if not readings or not glosses:
        continue
    entry = {"seq": seq, "word": text, "readings": readings, "meanings": glosses[:3], "nf": nf}
    if text not in vocab or nf < vocab[text]["nf"]:
        vocab[text] = entry
json.dump(sorted(vocab.values(), key=lambda v: (v["nf"], v["word"])), open(f"{out}/vocab.json", "w"), ensure_ascii=False, indent=0)
print(len(kanji), "kanji,", len(vocab), "vocab")
