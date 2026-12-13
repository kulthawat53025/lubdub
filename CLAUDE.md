# LubDub — คลังข้อสอบเก่า CVS · Renal · Neuro II · Respi (RA61)

Planned live URL: https://lubdub.pages.dev (Cloudflare Pages, not yet created). Framework = fork of kulthawat53025/neurosob (accounts shared: bind the same D1 `neurosob-db` as `DB`; use a separate leaderboard table; set ids prefixed `lb_`).

## Status (13 Dec 2026)
- `data-src/raw/lubdub_raw1.json`: 18 Google Docs extracted from seniors' Drive (stream of p/li elements with span flags H=highlight C=colour B=bold U=underline, images as webp data URLs). See `data-src/INVENTORY.md` for Drive IDs and decisions.
- `data-src/parse.py` turns a doc into questions (`python3 data-src/parse.py "CVS RA59 KEY bank"` prints a summary). Answer marks differ per doc (highlight / bold / "Correct Answer:" text / separate key section in RA60 MOCK).
- Next: build sets per block (CVS first: exam 1 Mar 2027), adapt neurosob UI (ERA toggle -> 4-block selector), build, push, then connect Cloudflare Pages.
- Questions without an official key: answer them and label "เฉลยโดยผู้ทำเว็บ ยังไม่ยืนยัน".
