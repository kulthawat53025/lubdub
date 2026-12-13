# LubDub — คลังข้อสอบเก่า CVS · Renal · Neuro II · Respi (RA61)

Live URL: https://lubdub.pages.dev (Cloudflare Pages project `lubdub`, build output dir `site`, no build command; auto-deploys on push to `main`). Framework = fork of kulthawat53025/neurosob (the RAID214 site). Accounts are shared: the Pages project binds the same D1 `neurosob-db` as `DB` and uses the same `MAIL_URL` env var.

## How to change the site
1. Data: `tools/build_cvs.py` (CVS) writes `src/data/cvs.json` + `site/img/lb_cvs_*.js`. Later blocks: `src/data/{renal,neuro2,respi}.json` (`merge.py` picks up whatever exists).
2. UI: `src/qz/body.html`, `src/qz/head2.html`; web layer `web/` (`shim.js`, `web.js`, `web.css`, `buildweb.py`); API `worker/api.js`.
3. Run `./build.sh` (build_cvs.py -> merge.py -> `src/qz/LubDub.html` -> `web/buildweb.py` -> `site/`), commit, push `main`.

## Data format (same as neurosob)
- Set: `{id, name, short, blk: cvs|renal|neuro2|respi, co, typ: past|mock|form|tbl|ex|lab|saq, k: mcq|lab, qs}`; merge.py adds `g` (chip group) and `img` (image file exists).
- MCQ row `[n, stem, opts, key, keytext, exp, topic, shared, hasimg, q9, unconfirmed]`; lab/SAQ card `[n, [prompts], [answers], unconfirmed]`.
- `unconfirmed`=1 shows the tag "เฉลยโดยผู้ทำเว็บ ยังไม่ยืนยัน" (key written by the site maker, or senior files disagree).

## Rules
- Set ids start with `lb_` and are never renamed (progress is keyed by them).
- Separation from the RAID214 site inside the shared D1: leaderboard table `lb_lubdub` (the garden page and the credits page were removed on 13 Dec; the API still namespaces garden data as `garden_lb` / `game_lb` if it ever comes back). Email hash / AES salts in `worker/api.js` must stay identical to neurosob (shared email recovery).
- No "sob" anywhere on the served site. localStorage keys use `lubdub-` (web layer keeps `ns_` keys; different origin so no clash).
- Block selector (`BLOCKS` in body.html: key, name, course, exam date) drives the countdown (`lb-blk` event -> web.js) and which sets show. A block without data is shown disabled.
- Removed: lecture predictions, Lab stats, Clinical HY, clock messages, garden, credits page. Top-right shows the face + nickname badge (`#mebadge`); without a profile a "ตั้งโปรไฟล์ / ใส่รหัส" chip (`#ns-mechip`) opens onboarding (a RAID214 user code works).

## Sources (CVS)
See `data-src/INVENTORY.md`. Tools: `tools/qp.py` (generic parser), `tools/secs.py` (RA59 KEY bank sections), `tools/mock.py` (RA60 MOCK; keys at end of file matched by section + order; L4 key from the handwritten image), `tools/cvs2021.py` (CVS 2021 = same exam as RA56; red keys from `data-src/pdf/cvs/key2021_rearranged.pdf`, merged into lb_cvs_ra56 as extra explanations; 7 disagreements in `DISPUTE`), `tools/cvs_ra60_exam.py` (RA60 recalled exam, choices completed and keyed by the site maker), `tools/guyton.py` (Guyton & Hall Physiology Review 3e, Unit III/IV PDF `data-src/pdf/cvs/guyton_review_cvs_3ed.pdf`: two-column vector PDF, figures cropped from drawing clusters, arrow-table choices A–H), `tools/build_cvs.py` (overrides `OV`, dedupe across files; same-stem vignettes count as duplicates only if their choices mostly match).

## Status (13 Dec 2026)
- CVS done: 14 sets, 996 items (incl. Textbook: Guyton Heart 78, Circulation 143). Next: Renal (exam 5 Mar 2027), Neuro II (30 Apr), Respi (5 May).
