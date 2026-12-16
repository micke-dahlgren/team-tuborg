/* Lokal låtsasserver: sidan plus ett minimalt Supabase i minnet. Gängets kod: "prova-lokalt".
   Starta med: node test/server.js  (http://localhost:4818) */
const http = require("http"), fs = require("fs"), path = require("path"), vm = require("vm"), { randomUUID } = require("crypto");
const DOCS = path.join(__dirname, "..", "docs");
const seasons = [], events = [], comments = [], medlemmar = [], konton = [{ id: "g", email: "ganget@example.com", password: "prova-lokalt" }], sessioner = {}, fornya = {}, filer = {}, logg = [];
let trasig = false;
/* funktionen ga-med körs som den är, mot den här servern */
let gaMed; globalThis.Deno = { serve: f => gaMed = f, env: { get: k => ({ SUPABASE_URL: "http://localhost:4818", SUPABASE_SERVICE_ROLE_KEY: "hemlig", SUPABASE_ANON_KEY: "publik" })[k] } };
vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", "databas", "ga-med", "index.ts"), "utf8"));

/* exempeldatan blir rader */
const ctx = { URLSearchParams, location: { search: "" }, URL };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "exempeldata.js"), "utf8") + ";LAGER.start((s,e)=>{ut={s,e}})", Object.assign(ctx, { ut: null }));
const ids = {};
ctx.ut.s.forEach(s => seasons.push({ id: ids[s.id] = randomUUID(), name: s.name, num: s.num, rule: s.rule, created_at: new Date().toISOString() }));
ctx.ut.e.forEach(e => events.push({ id: randomUUID(), season_id: ids[e.seasonId], title: e.title, date: e.date, planner: e.planner, descr: e.desc, scores: e.scores, lagst_vinner: !!e.lagst, photos: [], created_at: new Date().toISOString() }));

const TYP = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp" };
http.createServer(async (q, r) => {
  const u = new URL(q.url, "http://x"), p = u.pathname, delar = []; for await (const d of q) delar.push(d);
  const kropp = Buffer.concat(delar), json = () => JSON.parse(kropp.toString() || "{}");
  const ut = (s, d) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(d === undefined ? "" : JSON.stringify(d)); };
  if (/^\/(auth|rest|storage)\//.test(p)) logg.push(q.method + " " + p);
  if (p === "/_test") { if (u.searchParams.has("trasig")) trasig = u.searchParams.get("trasig") === "1"; if (u.searchParams.has("utgangen")) for (const t in sessioner) delete sessioner[t];
    if (u.searchParams.has("nils")) comments.push({ id: randomUUID(), event_id: events[events.length - 1].id, author: "Nils", body: u.searchParams.get("nils"), created_at: new Date().toISOString() }); if (u.searchParams.has("annan")) events[0].title = "Ändrad av Nils"; return ut(200, { logg: logg.splice(0), filer: Object.keys(filer), events: events.length, seasons: seasons.length }); }
  if (trasig && p.startsWith("/rest")) return ut(503, {});
  if (p === "/auth/v1/token") {
    const d = json(), k = u.searchParams.get("grant_type") === "password" ? konton.find(x => x.email === d.email.toLowerCase() && x.password === d.password) : fornya[d.refresh_token];
    if (!k) return ut(400, { error_code: "invalid_credentials" });
    const t = randomUUID(), f = randomUUID(); sessioner[t] = fornya[f] = k; return ut(200, { access_token: t, refresh_token: f, expires_in: 3600 });
  }
  if (p === "/functions/v1/ga-med") { const s = await gaMed(new Request("http://x", { method: q.method, body: q.method === "POST" ? kropp : undefined })); r.writeHead(s.status, Object.fromEntries(s.headers)); return r.end(await s.text()); }
  if (p.startsWith("/auth/v1/admin/users")) {
    if (q.headers.authorization !== "Bearer hemlig") return ut(403, {});
    const id = p.split("/")[5], d = q.method === "GET" ? {} : json();
    if (q.method === "POST") { if (konton.some(k => k.email === d.email)) return ut(422, { error_code: "email_exists" }); const k = { id: randomUUID(), ...d }; konton.push(k); return ut(200, k); }
    if (q.method === "PUT") return ut(200, Object.assign(konton.find(k => k.id === id), d));
    if (q.method === "DELETE") { konton.splice(konton.findIndex(k => k.id === id), 1); return ut(200, {}); }
    return ut(200, { users: konton });
  }
  if (p === "/rest/v1/medlemmar") {
    const admin = q.headers.authorization === "Bearer hemlig", jag = sessioner[(q.headers.authorization || "").slice(7)];
    if (!admin && !jag) return ut(401, {});
    if (q.method === "POST") { medlemmar.push(json()); return ut(201); }
    const n = (u.searchParams.get("namn") || "").slice(3), i = admin ? (u.searchParams.get("user_id") || "").slice(3) : jag.id;
    return ut(200, medlemmar.filter(m => (!n || m.namn === n) && (!i || m.user_id === i)));  }
  if (p.startsWith("/storage/v1/object/sign/bilder/")) { const f = filer[p.split("/").pop()]; if (!f) return ut(404, {}); r.writeHead(200, { "Content-Type": f.typ }); return r.end(f.data); }
  if (/^\/(auth|rest|storage)\//.test(p)) {
    const tok = (q.headers.authorization || "").slice(7), jag = sessioner[tok]; if (!jag) return ut(401, {});
    if (p === "/auth/v1/logout") { delete sessioner[tok]; return ut(204); }
    if (p === "/storage/v1/object/sign/bilder") return ut(200, json().paths.map(x => ({ path: x, signedURL: filer[x] ? "/object/sign/bilder/" + x + "?token=t" : null, error: null })));
    if (p === "/storage/v1/object/bilder") { json().prefixes.forEach(x => delete filer[x]); return ut(200, []); }
    if (p.startsWith("/storage/v1/object/bilder/")) { filer[p.split("/").pop()] = { typ: q.headers["content-type"], data: kropp }; return ut(200, {}); }
    const lista = p.endsWith("/seasons") ? seasons : p.endsWith("/comments") ? comments : events, id = (u.searchParams.get("id") || "").slice(3), i = lista.findIndex(x => x.id === id);
    if (q.method === "GET") return ut(200, lista === comments ? lista.slice().reverse() : lista);
    if (q.method === "POST") { const rad = { id: randomUUID(), created_at: new Date().toISOString(), ...(lista === comments ? { author: medlemmar.find(m => m.user_id === jag.id).namn } : {}), ...json() }; lista.push(rad); return ut(201, [rad]); }
    if (i < 0) return ut(200, []);
    if (q.method === "PATCH") return ut(200, [Object.assign(lista[i], json())]);
    if (q.method === "DELETE") return ut(200, lista.splice(i, 1));
  }
  const f = path.join(DOCS, p === "/" ? "index.html" : path.normalize(p));
  if (!f.startsWith(DOCS) || !fs.existsSync(f)) return ut(404, {});
  r.writeHead(200, { "Content-Type": TYP[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
  r.end(p === "/" ? fs.readFileSync(f, "utf8").replace('<script src="data.js', '<script>window.TT_URL=location.origin</script><script src="data.js') : fs.readFileSync(f));
}).listen(4818, "127.0.0.1", () => console.log("http://localhost:4818"));
