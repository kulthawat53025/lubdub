// LubDub API — Cloudflare Pages Function + D1 (binding name: DB, the same database as the RAID214 site so accounts are shared)
// Separate from the RAID214 site: leaderboard table lb_lubdub, garden score g=garden_lb, game doc id game_lb, set ids lb_*.
// The hash/encryption salts below must stay identical to the RAID214 site, otherwise shared email recovery breaks.
// Routes: GET /api/docs?c=  · PUT /api/doc?c=&id=  · POST /api/pick · GET /api/stats · GET|POST /api/lb · GET|POST /api/name · POST /api/photo · POST /api/game/score · GET /api/game/top · GET /api/photo/me · GET /api/photo/<pid> · POST /api/email/link · POST /api/email/recover · GET /api/ping
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS docs (uid TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (uid, id))",
  "CREATE TABLE IF NOT EXISTS picks (s TEXT NOT NULL, q INTEGER NOT NULL, c TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (s, q, c))",
  "CREATE TABLE IF NOT EXISTS lb_lubdub (uid TEXT PRIMARY KEY, nick TEXT NOT NULL, xp INTEGER NOT NULL, lv INTEGER NOT NULL, done INTEGER NOT NULL, t INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS names (n TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, t INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS names_uid ON names (uid)",
  "CREATE TABLE IF NOT EXISTS emails (eh TEXT NOT NULL, uid TEXT NOT NULL, kenc TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (eh, uid))",
  "CREATE TABLE IF NOT EXISTS mlog (k TEXT NOT NULL, t INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS photos (uid TEXT PRIMARY KEY, pid TEXT NOT NULL, data TEXT NOT NULL, t INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS photos_pid ON photos (pid)",
  "CREATE INDEX IF NOT EXISTS lb_lubdub_xp ON lb_lubdub (xp, t)",
  "CREATE TABLE IF NOT EXISTS gscores (uid TEXT NOT NULL, g TEXT NOT NULL, best INTEGER NOT NULL, plays INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL, PRIMARY KEY (uid, g))"
];
let ready = false;
const STATS_TTL = 15 * 60e3, STATS_H = { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" };
let STATS_C = null, LB_C = null;
async function init(db) {
  if (ready) return;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  try { await db.prepare("ALTER TABLE lb_lubdub ADD COLUMN av INTEGER NOT NULL DEFAULT 1").run(); } catch (e) {}
  ready = true;
}
const J = (o, st = 200, h = {}) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h } });
async function uidOf(req) {
  const k = req.headers.get("x-key") || "";
  if (!/^[0-9a-f]{32}$/.test(k)) return null;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}
const SID = /^[A-Za-z0-9_]{1,40}$/;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async t => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));
const norm = s => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
const cleanName = s => String(s || "").normalize("NFC").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);

// one display name per account, unique across the site (case/space-insensitive)
async function claimName(db, uid, name) {
  const n = norm(name);
  if (!n) return "bad";
  const row = await db.prepare("SELECT uid, name FROM names WHERE n = ?").bind(n).first();
  if (row && row.uid !== uid) return "taken";
  if (row && row.name === name) return "ok"; // already ours, unchanged: no writes
  await db.batch([
    db.prepare("DELETE FROM names WHERE uid = ? AND n <> ?").bind(uid, n),
    db.prepare("INSERT INTO names (n, uid, name, t) VALUES (?, ?, ?, ?) ON CONFLICT(n) DO UPDATE SET name = excluded.name, t = excluded.t WHERE names.uid = excluded.uid").bind(n, uid, name, Date.now())
  ]);
  const chk = await db.prepare("SELECT uid FROM names WHERE n = ?").bind(n).first();
  return chk && chk.uid === uid ? "ok" : "taken";
}

// ---- email (sent through a Google Apps Script web app; env.MAIL_URL = ".../exec?k=SECRET") ----
function mailSecret(env) { try { return new URL(env.MAIL_URL).searchParams.get("k") || ""; } catch (e) { return ""; } }
async function aesKey(env) { return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode("neurosob-enc:" + mailSecret(env))), "AES-GCM", false, ["encrypt", "decrypt"]); }
async function encKey(env, k) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(env), enc.encode(k)); return hex(iv) + ":" + hex(ct); }
async function decKey(env, v) { const [a, b] = v.split(":"); const u = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16))); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u(a) }, await aesKey(env), u(b))); }
const EMAIL = /^[^@\s<>"']{1,64}@[^@\s<>"']{1,190}\.[a-z]{2,24}$/i;
async function limited(db, key, max) {
  const since = Date.now() - 3600e3;
  const r = await db.prepare("SELECT COUNT(*) AS n FROM mlog WHERE k = ? AND t > ?").bind(key, since).first();
  if (r.n >= max) return true;
  await db.batch([db.prepare("INSERT INTO mlog (k, t) VALUES (?, ?)").bind(key, Date.now()), db.prepare("DELETE FROM mlog WHERE t < ?").bind(since - 86400e3)]);
  return false;
}
const fmtKey = k => k.match(/.{1,4}/g).join("-");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function mailHtml(items, recover) {
  const rows = items.map(x => `<tr><td style="padding:14px 16px;border:1px solid #D9DEEC;border-radius:12px;background:#F6F7FB">${x.name ? `<div style="font-size:15px;color:#55607E">ชื่อผู้ใช้: <b style="color:#0E1530">${esc(x.name)}</b></div>` : ""}<div style="font-family:Menlo,Consolas,monospace;font-size:20px;letter-spacing:1px;color:#b0304a;margin-top:6px"><b>${fmtKey(x.key)}</b></div></td></tr><tr><td style="height:10px"></td></tr>`).join("");
  return `<div style="font-family:'IBM Plex Sans Thai',Tahoma,sans-serif;max-width:520px;margin:auto;color:#0E1530">
<div style="background:#b0304a;color:#fff;padding:20px 22px;border-radius:16px 16px 0 0"><div style="font-size:13px;opacity:.85">RA61 · คลังข้อสอบเก่า CVS · Renal · Neuro II · Respi</div><div style="font-size:24px;font-weight:700">LubDub 🫀</div></div>
<div style="padding:20px 22px;border:1px solid #D9DEEC;border-top:0;border-radius:0 0 16px 16px">
<p style="margin:0 0 12px">${recover ? "มีคำขอกู้คืนรหัสผู้ใช้ที่ผูกกับอีเมลนี้" : "นี่คือรหัสผู้ใช้ของคุณ"} เก็บไว้ใช้เข้าสู่ระบบในเครื่องอื่น</p>
<table style="width:100%;border-collapse:separate">${rows}</table>
<p style="margin:12px 0">วิธีใช้: เปิด <a href="https://lubdub.pages.dev" style="color:#b0304a">lubdub.pages.dev</a> &gt; แท็บ <b>มีรหัสแล้ว</b> (หรือ รหัสผู้ใช้ของฉัน ใต้กระดานคะแนน) &gt; วางรหัส &gt; เข้าสู่ระบบ · รหัสเดียวกันใช้กับเว็บคลังข้อสอบ RAID214 ได้ด้วย</p>
<p style="margin:0;font-size:13px;color:#55607E">อย่าส่งรหัสนี้ให้คนอื่น ใครมีรหัสจะเข้าถึงความคืบหน้าของคุณได้ · ถ้าคุณไม่ได้ขอ ลบอีเมลนี้ได้เลย</p></div></div>`;
}
async function sendMail(env, to, subject, html) {
  const r = await fetch(env.MAIL_URL, { method: "POST", headers: { "content-type": "text/plain;charset=utf-8" }, body: JSON.stringify({ to, subject, html }), redirect: "follow" });
  let o = null; try { o = await r.json(); } catch (e) {}
  return !!(o && o.ok);
}

export async function onRequest(ctx) {
  const { request: req, env } = ctx;
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, "");
  if (!env.DB) return J({ error: "no_db" }, 503);
  const db = env.DB;
  try {
    return await handle(ctx, req, env, url, path, db);
  } catch (e) {
    if (!ready && /no such (table|column)/i.test(String(e && e.message || e))) {
      try { await init(db); return await handle(ctx, req, env, url, path, db); } catch (e2) { e = e2; }
    }
    return J({ error: "server", msg: String(e && e.message || e).slice(0, 200) }, 500);
  }
}
async function handle(ctx, req, env, url, path, db) {
  {
    if (path === "ping") return J({ ok: true, mail: !!env.MAIL_URL });

    // ---- arcade high scores ----
    if (path === "game/score" && req.method === "POST") {
      const uid = await uidOf(req);
      if (!uid) return J({ error: "no_key" }, 401);
      const b = await req.json();
      const g = String(b.g || ""), sc = Math.floor(Number(b.score));
      if (!/^[a-z0-9_]{1,24}$/.test(g) || !Number.isFinite(sc) || sc < 0 || sc > 1000000) return J({ error: "bad" }, 400);
      if (await limited(db, "g:" + uid, 120)) return J({ error: "rate" }, 429);
      await db.prepare("INSERT INTO gscores (uid, g, best, plays, t) VALUES (?, ?, ?, 1, ?) ON CONFLICT(uid, g) DO UPDATE SET best = max(best, excluded.best), plays = plays + 1, t = CASE WHEN excluded.best > best THEN excluded.t ELSE t END").bind(uid, g, sc, Date.now()).run();
      const r = await db.prepare("SELECT best FROM gscores WHERE uid = ? AND g = ?").bind(uid, g).first();
      return J({ ok: true, best: r.best });
    }
    if (path === "game/top" && req.method === "GET") {
      const g = String(url.searchParams.get("g") || "");
      if (!/^[a-z0-9_]{1,24}$/.test(g)) return J({ error: "bad" }, 400);
      const me = await uidOf(req);
      const r = await db.prepare("SELECT s.uid, s.best, n.name, l.av, p.pid, p.t AS pt FROM gscores s JOIN names n ON n.uid = s.uid LEFT JOIN lb_lubdub l ON l.uid = s.uid LEFT JOIN photos p ON p.uid = s.uid WHERE s.g = ? AND s.best > 0 ORDER BY s.best DESC, s.t ASC LIMIT 10").bind(g).all();
      const mine = me ? await db.prepare("SELECT best FROM gscores WHERE uid = ? AND g = ?").bind(me, g).first() : null;
      return J({ top: r.results.map(x => ({ nick: x.name, best: x.best, av: x.av || 101, ph: x.pid ? "/api/photo/" + x.pid + "?v=" + x.pt : null, me: x.uid === me })), mine: mine ? mine.best : 0 });
    }

    // ---- profile photos (small square image, visible to everyone via /api/photo/<pid>) ----
    if (path === "photo" && req.method === "POST") {
      const uid = await uidOf(req);
      if (!uid) return J({ error: "no_key" }, 401);
      const b = await req.json();
      if (b.off) { await db.prepare("DELETE FROM photos WHERE uid = ?").bind(uid).run(); return J({ ok: true }); }
      const d = String(b.data || "");
      if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(d)) return J({ error: "bad_image" }, 400);
      if (d.length > 70000) return J({ error: "too_big" }, 413);
      if (await limited(db, "p:" + uid, 20)) return J({ error: "rate" }, 429);
      const pid = (await sha("ph:" + uid)).slice(0, 16), t = Date.now();
      await db.prepare("INSERT INTO photos (uid, pid, data, t) VALUES (?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET data = excluded.data, t = excluded.t").bind(uid, pid, d, t).run();
      return J({ ok: true, url: "/api/photo/" + pid + "?v=" + t });
    }
    if (path === "photo/me" && req.method === "GET") {
      const uid = await uidOf(req);
      if (!uid) return J({ error: "no_key" }, 401);
      const r = await db.prepare("SELECT data FROM photos WHERE uid = ?").bind(uid).first();
      return J({ data: r ? r.data : null });
    }
    if (path.startsWith("photo/") && req.method === "GET") {
      const pid = path.slice(6);
      if (!/^[0-9a-f]{16}$/.test(pid)) return J({ error: "not_found" }, 404);
      const r = await db.prepare("SELECT data FROM photos WHERE pid = ?").bind(pid).first();
      if (!r) return J({ error: "not_found" }, 404);
      const m = r.data.match(/^data:(image\/[a-z]+);base64,(.*)$/);
      const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
      return new Response(bin, { headers: { "content-type": m[1], "cache-control": "public, max-age=604800, immutable", "x-content-type-options": "nosniff" } });
    }

    if (path === "name" && req.method === "POST") {
      const uid = await uidOf(req);
      if (!uid) return J({ error: "no_key" }, 401);
      const b = await req.json();
      const name = cleanName(b.name);
      if (!name) return J({ error: "bad" }, 400);
      const r = await claimName(db, uid, name);
      return r === "ok" ? J({ ok: true }) : J({ error: r }, r === "taken" ? 409 : 400);
    }
    if (path === "name" && req.method === "GET") {
      const uid = await uidOf(req);
      const row = await db.prepare("SELECT uid FROM names WHERE n = ?").bind(norm(url.searchParams.get("n"))).first();
      return J({ taken: !!(row && row.uid !== uid) });
    }

    if (path === "email/link" && req.method === "POST") {
      if (!env.MAIL_URL) return J({ error: "mail_off" }, 503);
      const k = req.headers.get("x-key") || "";
      const uid = await uidOf(req);
      if (!uid) return J({ error: "no_key" }, 401);
      const b = await req.json();
      const email = String(b.email || "").trim().toLowerCase();
      if (!EMAIL.test(email)) return J({ error: "bad_email" }, 400);
      const eh = await sha("neurosob:" + mailSecret(env) + ":" + email);
      if (await limited(db, "u:" + uid, 5) || await limited(db, "e:" + eh, 5)) return J({ error: "rate" }, 429);
      await db.prepare("INSERT INTO emails (eh, uid, kenc, t) VALUES (?, ?, ?, ?) ON CONFLICT(eh, uid) DO UPDATE SET kenc = excluded.kenc, t = excluded.t").bind(eh, uid, await encKey(env, k), Date.now()).run();
      const nm = await db.prepare("SELECT name FROM names WHERE uid = ?").bind(uid).first();
      const ok = await sendMail(env, email, "รหัสผู้ใช้ LubDub ของคุณ", mailHtml([{ name: nm && nm.name, key: k }], false));
      return ok ? J({ ok: true }) : J({ error: "send_fail" }, 502);
    }
    if (path === "email/recover" && req.method === "POST") {
      if (!env.MAIL_URL) return J({ error: "mail_off" }, 503);
      const b = await req.json();
      const email = String(b.email || "").trim().toLowerCase();
      if (!EMAIL.test(email)) return J({ error: "bad_email" }, 400);
      const eh = await sha("neurosob:" + mailSecret(env) + ":" + email);
      const ip = await sha("ip:" + (req.headers.get("cf-connecting-ip") || ""));
      if (await limited(db, "r:" + eh, 3) || await limited(db, "i:" + ip, 10)) return J({ error: "rate" }, 429);
      const r = await db.prepare("SELECT e.kenc, n.name FROM emails e LEFT JOIN names n ON n.uid = e.uid WHERE e.eh = ? ORDER BY e.t DESC LIMIT 5").bind(eh).all();
      if (r.results.length) {
        const items = [];
        for (const x of r.results) { try { items.push({ name: x.name, key: await decKey(env, x.kenc) }); } catch (e) {} }
        if (items.length) await sendMail(env, email, "กู้คืนรหัสผู้ใช้ LubDub", mailHtml(items, true));
      }
      return J({ ok: true });
    }

    if (path === "docs" || path === "doc") {
      const uid = await uidOf(req);
      if (!uid) return J({ error: "no_key" }, 401);
      if (url.searchParams.get("c") !== "data/users/" + uid) return J({ error: "forbidden" }, 403);
      if (path === "docs" && req.method === "GET") {
        const r = await db.prepare("SELECT id, data FROM docs WHERE uid = ?").bind(uid).all();
        return J({ docs: r.results.map(x => ({ id: x.id, data: JSON.parse(x.data) })) });
      }
      if (path === "doc" && req.method === "PUT") {
        const id = url.searchParams.get("id") || "";
        if (!/^[A-Za-z0-9_]{1,48}$/.test(id)) return J({ error: "bad_id" }, 400);
        const body = await req.text();
        if (body.length > 400000) return J({ error: "too_big" }, 413);
        JSON.parse(body);
        await db.prepare("INSERT INTO docs (uid, id, data, t) VALUES (?, ?, ?, ?) ON CONFLICT(uid, id) DO UPDATE SET data = excluded.data, t = excluded.t").bind(uid, id, body, Date.now()).run();
        return J({ ok: true });
      }
      if (path === "doc" && req.method === "GET") {
        const id = url.searchParams.get("id") || "";
        const r = await db.prepare("SELECT data FROM docs WHERE uid = ? AND id = ?").bind(uid, id).first();
        return J({ data: r ? JSON.parse(r.data) : null });
      }
      return J({ error: "method" }, 405);
    }

    if (path === "pick" && req.method === "POST") {
      const b = await req.json();
      const list = Array.isArray(b) ? b.slice(0, 50) : [b];
      const st = [];
      for (const x of list) {
        if (!x || !SID.test(String(x.s)) || !Number.isInteger(x.q) || x.q < 0 || x.q > 5000 || !/^[A-J]$/.test(String(x.c))) continue;
        st.push(db.prepare("INSERT INTO picks (s, q, c, n) VALUES (?, ?, ?, 1) ON CONFLICT(s, q, c) DO UPDATE SET n = n + 1").bind(x.s, x.q, x.c));
      }
      if (st.length) await db.batch(st);
      return J({ ok: true, n: st.length });
    }

    if (path === "stats" && req.method === "GET") {
      // whole-table read: cache it (isolate memory + edge cache) so each visitor doesn't re-scan picks
      const now = Date.now();
      if (STATS_C && now - STATS_C.t < STATS_TTL) return new Response(STATS_C.body, { headers: STATS_H });
      const ck = new Request(url.origin + "/api/stats");
      try { const hit = await caches.default.match(ck); if (hit) { const body = await hit.text(); STATS_C = { t: now, body }; return new Response(body, { headers: STATS_H }); } } catch (e) {}
      let body;
      try {
        const r = await db.prepare("SELECT s, q, c, n FROM picks WHERE s >= 'lb_' AND s < 'lb`'").all(); // LubDub sets only (picks is shared with the RAID214 site)
        const out = {};
        for (const x of r.results) ((out[x.s] ||= {})[x.q] ||= {})[x.c] = x.n;
        body = JSON.stringify(out);
      } catch (e) { if (STATS_C) return new Response(STATS_C.body, { headers: STATS_H }); throw e; }
      STATS_C = { t: now, body };
      try { ctx.waitUntil(caches.default.put(ck, new Response(body, { headers: { ...STATS_H, "cache-control": "public, max-age=" + STATS_TTL / 1000 } }))); } catch (e) {}
      return new Response(body, { headers: STATS_H });
    }

    if (path === "lb") {
      if (req.method === "GET") {
        if (!LB_C || Date.now() - LB_C.t > 60e3) {
          const r = await db.prepare("SELECT lb_lubdub.uid, nick, xp, lv, done, av, p.pid, p.t AS pt FROM lb_lubdub LEFT JOIN photos p ON p.uid = lb_lubdub.uid ORDER BY xp DESC, lb_lubdub.t ASC LIMIT 30").all();
          LB_C = { t: Date.now(), rows: r.results, total: (await db.prepare("SELECT COUNT(*) AS n FROM lb_lubdub").first()).n };
        }
        const ph = x => x.pid ? "/api/photo/" + x.pid + "?v=" + x.pt : null;
        const me = await uidOf(req);
        const out = { top: LB_C.rows.map(x => ({ nick: x.nick, xp: x.xp, lv: x.lv, done: x.done, av: x.av, ph: ph(x), me: x.uid === me })), mine: null };
        out.total = LB_C.total;
        if (me) {
          const m = await db.prepare("SELECT nick, xp, lv, done, av, lb_lubdub.t AS t, p.pid, p.t AS pt FROM lb_lubdub LEFT JOIN photos p ON p.uid = lb_lubdub.uid WHERE lb_lubdub.uid = ?").bind(me).first();
          if (m) {
            const [a, b2] = await db.batch([db.prepare("SELECT COUNT(*) AS n FROM lb_lubdub WHERE xp > ?").bind(m.xp), db.prepare("SELECT COUNT(*) AS n FROM lb_lubdub WHERE xp = ? AND t < ?").bind(m.xp, m.t)]);
            out.mine = { nick: m.nick, xp: m.xp, lv: m.lv, done: m.done, av: m.av, ph: ph(m), rank: a.results[0].n + b2.results[0].n + 1 };
          }
        }
        return J(out);
      }
      if (req.method === "POST") {
        const uid = await uidOf(req);
        if (!uid) return J({ error: "no_key" }, 401);
        const b = await req.json();
        if (b.off) { LB_C = null; await db.prepare("DELETE FROM lb_lubdub WHERE uid = ?").bind(uid).run(); return J({ ok: true }); }
        const nick = cleanName(b.nick);
        if (!nick) return J({ error: "nick" }, 400);
        if (await claimName(db, uid, nick) !== "ok") return J({ error: "taken" }, 409);
        const n = v => Math.max(0, Math.min(1e7, Math.floor(Number(v) || 0)));
        LB_C = null;
        await db.prepare("INSERT INTO lb_lubdub (uid, nick, xp, lv, done, av, t) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET nick = excluded.nick, xp = excluded.xp, lv = excluded.lv, done = excluded.done, av = excluded.av, t = excluded.t WHERE lb.nick <> excluded.nick OR lb.xp <> excluded.xp OR lb.lv <> excluded.lv OR lb.done <> excluded.done OR lb.av <> excluded.av").bind(uid, nick, n(b.xp), n(b.lv), n(b.done), Math.min(n(b.av), 999), Date.now()).run();
        return J({ ok: true });
      }
    }
    return J({ error: "not_found" }, 404);
  }
}
