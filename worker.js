// ===================== SETTINGS =====================
// 1) COINS: exactly 32. The first 8 are the biggest ones: the draw puts them in different groups.
//    Change the list only BEFORE people start joining.
// 2) SEED: leave "" while you collect armies. Put any public text here to hold the draw
//    (for example a Bitcoin block hash you announced in advance). Same seed = same groups, so anyone can check it.
// 3) START: first match day, "YYYY-MM-DD". Battles open at 00:00 UTC.
//    After START never change COINS, SEED or START.
const SEED = "test-draw-1";
const START = "2026-12-19";
const TURNSTILE_SITEKEY = ""; // optional bot check, see the guide
const COINS = [
  // 1-8: strongest by holders + unique people posting (checked 18 Dec 2026). DOGE has its own chain, so it is seeded by social activity.
  ["DOGE", "🐕", "#ffd21f"], ["SHIB", "🐶", "#ff7a45"], ["PEPE", "🐸", "#7ed957"], ["BONK", "🔨", "#ffb02e"],
  ["PENGU", "🐧", "#9ad8ff"], ["FARTCOIN", "💨", "#b9e6c9"], ["BRETT", "🔵", "#7cc4ff"], ["TOSHI", "😼", "#8ec5ff"],
  // 9-32: all equal, the draw mixes them
  ["WIF", "🧢", "#f4a3c0"], ["SPX", "📈", "#c9a7ff"], ["FLOKI", "⚡", "#7cc4ff"], ["POPCAT", "🐱", "#ffc9a3"],
  ["CASHCAT", "💵", "#a5e6a0"], ["DEGEN", "🎩", "#c9a7ff"], ["MEW", "😺", "#f7c6d9"], ["PNUT", "🐿️", "#e8b07a"],
  ["DOG", "🦮", "#ffc56b"], ["NEIRO", "🐾", "#f3c98b"], ["CATE", "🐈", "#ffb3a7"], ["MOG", "🐹", "#ffd9a0"],
  ["NPC", "😐", "#cfd8dc"], ["JIMOTHY", "🦝", "#c3ccd4"], ["BOME", "📖", "#ffe08a"], ["GIGA", "🗿", "#cfcfcf"],
  ["USELESS", "🗑️", "#d5d5d5"], ["TURBO", "🐢", "#8fe3a0"], ["PONKE", "🐒", "#d9b38c"], ["WASTED", "💀", "#d6b8f0"],
  ["GOAT", "🐐", "#e4dccb"], ["SNEK", "🐍", "#a8e063"], ["BABYDOGE", "🍪", "#ffdf8f"],
  ["STNK", "👔", "#a9c8f5"]
];
const MAX_PER_NETWORK = 10; // votes per battle from one network
// ====================================================

const DAY = 864e5, IDS = COINS.map(c => c[0]), LAST_DAY = 11;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (m, s = 400) => json({ error: m }, s);
let CFG = { seed: SEED, start: START, sitekey: TURNSTILE_SITEKEY };
export const _test = c => { CFG = Object.assign({}, CFG, c); };

// ---------- draw ----------
function rng(str) {
  let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function draw() {
  if (!CFG.seed || IDS.length !== 32) return null;
  const r = rng(CFG.seed), mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const top = mix(IDS.slice(0, 8)), rest = mix(IDS.slice(8));
  return top.map((c, i) => [c, rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]]);
}

// ---------- calendar: matches 0-47 groups, 48-55 last 16, 56-59 quarter-finals, 60-61 semi-finals, 62 final ----------
const ROUNDS = [[[0, 3], [1, 2]], [[0, 2], [3, 1]], [[0, 1], [2, 3]]];
const R16 = [[0, 1], [2, 3], [4, 5], [6, 7], [1, 0], [3, 2], [5, 4], [7, 6]]; // winner of group x vs runner-up of group y
function dayOf(m) { if (m < 48) { const md = Math.floor(m / 16), k = Math.floor((m % 16) / 2); return md * 2 + (k < 4 ? 1 : 2); } return m < 52 ? 7 : m < 56 ? 8 : m < 60 ? 9 : m < 62 ? 10 : 11; }
const stageOf = m => m < 48 ? "group" : m < 56 ? "r16" : m < 60 ? "qf" : m < 62 ? "sf" : "final";
function table(g, groups, res) {
  const s = {}; groups[g].forEach((c, i) => s[c] = { id: c, p: 0, w: 0, d: 0, l: 0, lead: 0, votes: 0, pts: 0, i });
  for (let md = 0; md < 3; md++) for (let k = 0; k < 2; k++) {
    const r = res[md * 16 + g * 2 + k]; if (!r) continue;
    const A = s[r.a], B = s[r.b], t = r.va + r.vb, d = t ? (r.va - r.vb) / t * 100 : 0;
    A.p++; B.p++; A.lead += d; B.lead -= d; A.votes += r.va; B.votes += r.vb;
    if (!r.w) { A.d++; B.d++; A.pts++; B.pts++; } else { const W = r.w === r.a ? A : B, L = W === A ? B : A; W.w++; W.pts += 3; L.l++; }
  }
  return Object.values(s).map(x => Object.assign(x, { lead: Math.round(x.lead * 10) / 10 })).sort((a, b) => b.pts - a.pts || b.lead - a.lead || b.votes - a.votes || a.i - b.i);
}
const groupDone = (g, res) => [0, 1, 2].every(md => res[md * 16 + g * 2] && res[md * 16 + g * 2 + 1]);
function season(groups, res) {
  const M = [], win = m => res[m] ? res[m].w : null;
  const tabs = groups.map((_, g) => table(g, groups, res)), place = (g, n) => groupDone(g, res) ? tabs[g][n].id : null;
  for (let m = 0; m < 63; m++) {
    let a = null, b = null, g;
    if (m < 48) { const md = Math.floor(m / 16); g = Math.floor((m % 16) / 2); const [x, y] = ROUNDS[md][m % 2]; a = groups[g][x]; b = groups[g][y]; }
    else if (m < 56) { const [x, y] = R16[m - 48]; a = place(x, 0); b = place(y, 1); }
    else if (m < 60) { a = win(48 + (m - 56) * 2); b = win(49 + (m - 56) * 2); }
    else if (m < 62) { a = win(56 + (m - 60) * 2); b = win(57 + (m - 60) * 2); }
    else { a = win(60); b = win(61); }
    M.push({ m, day: dayOf(m), stage: stageOf(m), g, a, b });
  }
  const out = [];
  groups.forEach((_, g) => { if (groupDone(g, res)) out.push(tabs[g][2].id, tabs[g][3].id); });
  for (let m = 48; m < 63; m++) if (res[m]) out.push(res[m].w === res[m].a ? res[m].b : res[m].a);
  return { M, tabs, out };
}
function clock() {
  const now = Date.now(), groups = draw(), start = CFG.start ? Date.parse(CFG.start + "T00:00:00Z") : NaN;
  if (!groups || Number.isNaN(start)) return { now, groups, start: Number.isNaN(start) ? null : start, day: 0, phase: groups ? "drawn" : "open" };
  const day = Math.floor((now - start) / DAY) + 1;
  return { now, groups, start, day: Math.max(0, day), phase: day < 1 ? "drawn" : day > LAST_DAY ? "done" : "live", live: true };
}

// ---------- results: the first visitor after 00:00 UTC closes finished days, no cron needed ----------
async function getResults(db) { const o = {}; for (const r of (await db.prepare("SELECT * FROM results").all()).results) o[r.m] = r; return o; }
async function settle(db, c) {
  const res = await getResults(db);
  if (!c.groups || !c.start) return res;
  for (let d = 1; d <= Math.min(c.day - 1, LAST_DAY); d++) {
    for (const x of season(c.groups, res).M.filter(x => x.day === d && !res[x.m])) {
      const t = {}; for (const r of (await db.prepare("SELECT v,n,noon,last FROM tally WHERE m=?").bind(x.m).all()).results) t[r.v] = r;
      const A = t[x.a] || { n: 0, noon: 0, last: 0 }, B = t[x.b] || { n: 0, noon: 0, last: 0 };
      let w = A.n > B.n ? x.a : B.n > A.n ? x.b : null;
      if (!w && x.m >= 48) w = A.last !== B.last ? (A.last < B.last ? x.a : x.b) : x.a;
      try {
        await db.batch([
          db.prepare("INSERT INTO results(m,a,b,va,vb,w,pts) VALUES(?,?,?,?,?,?,?)").bind(x.m, x.a, x.b, A.n, B.n, w, 0)
        ]);
      } catch (e) { /* another visitor closed this battle at the same moment */ }
      const row = await db.prepare("SELECT * FROM results WHERE m=?").bind(x.m).first();
      if (!row) throw new Error("settle failed");
      res[x.m] = row;
    }
  }
  return res;
}

// ---------- moderation for nicknames ----------
const RESERVED = ["admin", "administrator", "moderator", "mod", "support", "official", "team", "system", "bagwars"];
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t" };
function badNick(n) {
  const f = n.toLowerCase().replace(/[013457]/g, c => LEET[c]).replace(/[^a-z]/g, "");
  return RESERVED.includes(n.toLowerCase()) || /(killyourself|kys|rapist|nigg|faggot|hitler|nazi|retard|cunt)/.test(f);
}
async function aiUnsafe(env, text) {
  if (!env.AI) return false;
  try { const r = await env.AI.run("@cf/meta/llama-guard-3-8b", { messages: [{ role: "user", content: text }], max_tokens: 24 }); const x = r && r.response; return typeof x === "string" ? /^\s*unsafe/i.test(x) : !!(x && x.safe === false); } catch (e) { return false; }
}

// ---------- helpers ----------
const okUid = u => typeof u === "string" && /^[\w-]{12,64}$/.test(u);
const me = (db, uid) => db.prepare("SELECT * FROM players WHERE uid=?").bind(uid).first();
const army = (db, id, col, n) => db.prepare(`INSERT INTO armies(id,${col}) VALUES(?,MAX(0,?)) ON CONFLICT(id) DO UPDATE SET ${col}=MAX(0,${col}+?)`).bind(id, n, n);
async function ipKey(request, scope) {
  const ip = request.headers.get("CF-Connecting-IP") || "x";
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + scope + "|bagwars"));
  return scope + ":" + [...new Uint8Array(b)].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
}
const ipCount = async (db, k) => ((await db.prepare("SELECT n FROM ips WHERE k=?").bind(k).first()) || { n: 0 }).n;
const ipAdd = (db, k) => db.prepare("INSERT INTO ips(k,n) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET n=n+1").bind(k);
async function human(env, token, request) {
  if (!CFG.sitekey || !env.TURNSTILE_SECRET) return true;
  const f = new FormData(); f.append("secret", env.TURNSTILE_SECRET); f.append("response", String(token || "")); f.append("remoteip", request.headers.get("CF-Connecting-IP") || "");
  try { return !!(await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: f })).json()).success; } catch (e) { return false; }
}
async function liveCounts(db, c, list) {
  const o = {}; if (!list.length) return o;
  const rows = (await db.prepare("SELECT m,v,n FROM tally WHERE m>=? AND m<=?").bind(list[0].m, list[list.length - 1].m).all()).results;
  for (const x of list) { const n = v => (rows.find(r => r.m === x.m && r.v === v) || { n: 0 }).n; const a = n(x.a), b = n(x.b); o[x.m] = c.live ? { va: a, vb: b, t: a + b } : { t: a + b }; }
  return o;
}

// ---------- endpoints ----------
async function state(url, db) {
  const c = clock(), uid = url.searchParams.get("uid") || "", res = await settle(db, c);
  const S = c.groups ? season(c.groups, res) : { M: [], tabs: [], out: [] }, today = c.phase === "live" ? S.M.filter(x => x.day === c.day) : [];
  const p = okUid(uid) ? await me(db, uid) : null, votes = {};
  if (p) {
    for (const r of (await db.prepare("SELECT m,v FROM votes WHERE uid=?").bind(uid).all()).results) votes[r.m] = r.v;
  }
  return json({
    now: c.now, phase: c.phase, day: c.day, start: c.start, live: !!c.live, seed: CFG.seed, sitekey: CFG.sitekey, coins: COINS, groups: c.groups, tabs: S.tabs, out: S.out,
    matches: S.M.map(x => { const r = res[x.m]; return r ? Object.assign(x, { done: 1, va: r.va, vb: r.vb, w: r.w }) : x; }),
    counts: await liveCounts(db, c, today), champion: res[62] ? res[62].w : null, votes,
    armies: (await db.prepare("SELECT * FROM armies").all()).results,
    me: p && { n: p.n, nick: p.nick, army: p.army, now: p.now_army, allies: [p.ally1, p.ally2].filter(Boolean), year: p.year, points: p.points, votes: p.votes, gmToday: p.gm_day === Math.floor(c.now / DAY), gm: p.gm_day >= Math.floor(c.now / DAY) - 1 ? p.gm_streak : 0 }
  });
}
async function join(b, request, env, db) {
  const c = clock(), A = b.army, al = Array.isArray(b.allies) ? [...new Set(b.allies)] : [], y = b.year;
  if (A !== "NONE" && !IDS.includes(A)) return bad("Pick an army from the list");
  if (al.length > 2 || al.some(x => !IDS.includes(x) || x === A)) return bad("Pick up to two allies");
  if (!Number.isInteger(y) || y < 2009 || y > new Date(c.now).getUTCFullYear()) return bad("Pick the year you joined crypto");
  const old = await me(db, b.uid);
  if (old) {
    if (c.day >= 1) return bad("The season has started. Armies are locked.", 409);
    const q = [db.prepare("UPDATE players SET army=?,now_army=?,ally1=?,ally2=?,year=? WHERE uid=?").bind(A, A, al[0] || null, al[1] || null, y, b.uid)];
    if (old.army !== A) q.push(army(db, old.army, "members", -1), army(db, A, "members", 1));
    await db.batch(q); return json({ ok: true });
  }
  if (!(await human(env, b.token, request))) return bad("Bot check failed. Refresh the page and try again.", 403);
  const k = await ipKey(request, "j" + Math.floor(c.now / DAY));
  if (await ipCount(db, k) >= MAX_PER_NETWORK) return bad("Too many new players from this network today", 429);
  await db.batch([db.prepare("INSERT INTO players(uid,army,now_army,ally1,ally2,year,created) VALUES(?,?,?,?,?,?,?)").bind(b.uid, A, A, al[0] || null, al[1] || null, y, c.now), army(db, A, "members", 1), ipAdd(db, k)]);
  return json({ ok: true });
}
async function battle(b, db) { // returns {c, x, p} or {err}
  const c = clock(); if (c.phase !== "live") return { err: bad("Battles are not open right now", 409) };
  const p = await me(db, b.uid); if (!p) return { err: bad("Join an army first", 403) };
  const x = season(c.groups, await settle(db, c)).M[b.m];
  if (!x || x.day !== c.day) return { err: bad("That battle is not on today. Refresh the page.", 409) };
  return { c, x, p };
}
async function vote(b, request, db) {
  const r = await battle(b, db); if (r.err) return r.err; const { c, x, p } = r;
  if (b.v !== x.a && b.v !== x.b) return bad("Pick one of the two coins");
  const k = await ipKey(request, "v" + x.m);
  if (await ipCount(db, k) >= MAX_PER_NETWORK) return bad("Too many votes from this network in this battle", 429);
  try {
    await db.batch([
      db.prepare("INSERT INTO votes(uid,m,v,t) VALUES(?,?,?,?)").bind(b.uid, x.m, b.v, c.now),
      db.prepare("INSERT INTO tally(m,v,n,noon,last) VALUES(?,?,1,?,?) ON CONFLICT(m,v) DO UPDATE SET n=n+1,noon=noon+excluded.noon,last=excluded.last").bind(x.m, b.v, 0, c.now),
      db.prepare("UPDATE players SET votes=votes+1,points=points+1 WHERE uid=?").bind(b.uid), army(db, p.now_army, "votes", 1), ipAdd(db, k)
    ]);
  } catch (e) { if (await db.prepare("SELECT 1 AS x FROM votes WHERE uid=? AND m=?").bind(b.uid, x.m).first()) return bad("You already voted in this battle", 409); throw e; }
  return json({ ok: true });
}
async function gm(b, db) {
  const p = await me(db, b.uid), d = Math.floor(Date.now() / DAY); if (!p) return bad("Join an army first", 403);
  const r = await db.prepare("UPDATE players SET gm_streak=CASE WHEN gm_day=? THEN gm_streak+1 ELSE 1 END,points=points+1,gm_day=? WHERE uid=? AND gm_day<?").bind(d - 1, d, b.uid, d).run();
  if (!r.meta.changes) return bad("You already said gm today", 409);
  await army(db, p.now_army, "gms", 1).run(); return json({ ok: true });
}
async function nick(b, env, db) {
  const n = String(b.nick || "").trim(), p = await me(db, b.uid); if (!p) return bad("Join an army first", 403);
  if (p.nick) return bad("You already have a nickname", 409);
  if (!/^[\p{L}\p{N}_-]{3,16}$/u.test(n)) return bad("Nickname: 3-16 letters, numbers, _ or -");
  if (badNick(n) || await aiUnsafe(env, n)) return bad("Please pick another nickname");
  try { await db.prepare("UPDATE players SET nick=? WHERE uid=? AND nick IS NULL").bind(n, b.uid).run(); } catch (e) { return bad("That nickname is taken", 409); }
  return json({ ok: true });
}
async function apply(b, request, db) { // coin applications, read them in the D1 console
  const t = String(b.ticker || "").trim().replace(/^\$/, "").toUpperCase(), ca = String(b.ca || "").trim(), x = String(b.x || "").trim().replace(/^@/, "");
  if (!/^[\p{L}\p{N}]{2,15}$/u.test(t)) return bad("Ticker: 2-15 letters or numbers");
  if (IDS.includes(t)) return bad(t + " is already in the cup");
  if (ca && !/^[\w:.-]{20,120}$/.test(ca)) return bad("That contract address doesn't look right");
  if (x && !/^\w{1,15}$/.test(x)) return bad("X account: just the name, like @yourcoin");
  await db.prepare("CREATE TABLE IF NOT EXISTS requests (uid TEXT PRIMARY KEY, ticker TEXT NOT NULL, ca TEXT, x TEXT, created INTEGER NOT NULL)").run();
  const k = await ipKey(request, "r" + Math.floor(Date.now() / DAY));
  if (await ipCount(db, k) >= MAX_PER_NETWORK) return bad("Too many applications from this network today", 429);
  await db.batch([db.prepare("INSERT INTO requests(uid,ticker,ca,x,created) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET ticker=excluded.ticker,ca=excluded.ca,x=excluded.x,created=excluded.created").bind(b.uid, t, ca || null, x || null, Date.now()), ipAdd(db, k)]);
  return json({ ok: true });
}
async function adopt(b, db) {
  const c = clock(), p = await me(db, b.uid); if (!p) return bad("Join an army first", 403);
  if (c.phase !== "live") return bad("Not available right now", 409);
  const S = season(c.groups, await settle(db, c));
  if (p.now_army !== "NONE" && !S.out.includes(p.now_army)) return bad("Your army is still in the cup", 409);
  if (!IDS.includes(b.army) || S.out.includes(b.army)) return bad("Pick an army that is still in the cup");
  await db.prepare("UPDATE players SET now_army=? WHERE uid=?").bind(b.army, b.uid).run(); return json({ ok: true });
}
async function board(db) {
  const row = await db.prepare("SELECT v,t FROM cache WHERE k='board'").first(), now = Date.now();
  if (row && now - row.t < 120000) return JSON.parse(row.v);
  const v = (await db.prepare("SELECT nick,army,points,votes FROM players WHERE nick IS NOT NULL ORDER BY points DESC,n ASC LIMIT 20").all()).results;
  await db.prepare("INSERT INTO cache(k,v,t) VALUES('board',?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,t=excluded.t").bind(JSON.stringify(v), now).run();
  return v;
}
async function page(request, env, url) { // fills in the link preview, also for army links like /a/DOGE
  const r = await env.ASSETS.fetch(new Request(url.origin + "/", { method: "GET" })), id = decodeURIComponent(url.pathname.slice(3)).toUpperCase();
  const coin = url.pathname.startsWith("/a/") && IDS.includes(id) ? id : "";
  const html = (await r.text()).replaceAll("__ORIGIN__", url.origin).replaceAll("__TITLE__", coin ? `I'm fighting for $${coin} ⚔️ Bag Wars` : "Bag Wars ⚔️ Which memecoin has the strongest community?");
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname, db = env.DB;
    if (p === "/" || p.startsWith("/a/")) return page(request, env, url);
    if (!p.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!db) return bad("Database binding DB is missing", 500);
    try {
      if (request.method === "GET") {
        if (p === "/api/state") return await state(url, db);
        if (p === "/api/board") return json(await board(db));
        if (p === "/api/live") { const c = clock(); if (c.phase !== "live") return json({}); return json({ day: c.day, live: c.live, counts: await liveCounts(db, c, season(c.groups, await getResults(db)).M.filter(x => x.day === c.day)) }); }
      } else if (request.method === "POST") {
        let b; try { b = await request.json(); } catch (e) { return bad("Bad request"); }
        if (!b || !okUid(b.uid)) return bad("Bad request");
        if (p === "/api/join") return await join(b, request, env, db);
        if (p === "/api/vote") return await vote(b, request, db);
        if (p === "/api/gm") return await gm(b, db);
        if (p === "/api/apply") return await apply(b, request, db);
        if (p === "/api/nick") return await nick(b, env, db);
        if (p === "/api/adopt") return await adopt(b, db);
      }
    } catch (e) { console.error(e); return bad("Server error", 500); }
    return bad("Not found", 404);
  }
};
