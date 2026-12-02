# Hanko

Kanji SRS for my own JLPT study (N5, then N4). Vite + TypeScript, Vitest, IndexedDB, PWA.
Status: complete through N4 (27 levels, 245 kanji). Deploys to GitHub Pages via .github/workflows/deploy.yml.

    npm install
    npm test          # unit tests (SRS, unlock, romaji, answer checker, data validation)
    npm run data      # build + validate content -> public/data/*.json (fails loudly)
    npm run dev       # local dev server
    npm run build     # data + typecheck + production build (set BASE_PATH=/repo/ for Pages)

## Content
- `content/levels.json`: which kanji are in which level (edit to reorder).
- `content/mnemonics/level-NN.json`: radical names/synonyms, kanji meanings, asked reading type, mnemonics. Plain text, safe to edit.
- `content/vocab-exclude.json`: words never to pick.
- `content/source/*.json`: snapshot of open data (JLPT N5+N4 kanji, common words made of those kanji). Regenerate with `tools/extract-source.py` (see its header).

## Attribution (also shown on the About screen)
This app uses the KANJIDIC2, JMdict and KRADFILE files, which are the property of the
Electronic Dictionary Research and Development Group, and are used in conformance with the
Group's licence (https://www.edrdg.org/edrdg/licence.html). The snapshot was taken from the
`jamdict-data` 1.5 (KANJIDIC2/JMdict, April 2021) and `jamdict` 0.1a11 (KRADFILE) PyPI packages.
JLPT levels come from the `jlpt_new` field of https://github.com/davidluzgouveia/kanji-data.
Mnemonics and radical names are original.
