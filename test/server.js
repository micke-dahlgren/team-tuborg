/* Lokal låtsasserver: sidan plus ett minimalt Supabase i minnet. Kod: "prova-lokalt".
   Starta med: node test/server.js  (http://localhost:4818) */
const http = require("http"), fs = require("fs"), path = require("path"), vm = require("vm"), { randomUUID } = require("crypto");
const DOCS = path.join(__dirname, "..", "docs");
const seasons = [], events = [], filer = {}, logg = [];
let token = null, refresh = null, trasig = false;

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
  if (p === "/_test") { if (u.searchParams.has("trasig")) trasig = u.searchParams.get("trasig") === "1"; if (u.searchParams.has("utgangen")) token = "bytt"; if (u.searchParams.has("annan")) events[0].title = "Ändrad av Nils"; return ut(200, { logg: logg.splice(0), filer: Object.keys(filer), events: events.length, seasons: seasons.length }); }
  if (trasig && p.startsWith("/rest")) return ut(503, {});
  if (p === "/auth/v1/token") {
    const d = json(), ok = u.searchParams.get("grant_type") === "password" ? d.password === "prova-lokalt" && d.email === "ganget@example.com" : d.refresh_token === refresh;
    if (!ok) return ut(400, { error_code: "invalid_credentials" });
    token = randomUUID(); refresh = randomUUID(); return ut(200, { access_token: token, refresh_token: refresh, expires_in: 3600 });
  }
  if (p.startsWith("/storage/v1/object/sign/bilder/")) { const f = filer[p.split("/").pop()]; if (!f) return ut(404, {}); r.writeHead(200, { "Content-Type": f.typ }); return r.end(f.data); }
  if (/^\/(auth|rest|storage)\//.test(p)) {
    if (q.headers.authorization !== "Bearer " + token) return ut(401, {});
    if (p === "/auth/v1/logout") { token = null; return ut(204); }
    if (p === "/storage/v1/object/sign/bilder") return ut(200, json().paths.map(x => ({ path: x, signedURL: filer[x] ? "/object/sign/bilder/" + x + "?token=t" : null, error: null })));
    if (p === "/storage/v1/object/bilder") { json().prefixes.forEach(x => delete filer[x]); return ut(200, []); }
    if (p.startsWith("/storage/v1/object/bilder/")) { filer[p.split("/").pop()] = { typ: q.headers["content-type"], data: kropp }; return ut(200, {}); }
    const lista = p.endsWith("/seasons") ? seasons : events, id = (u.searchParams.get("id") || "").slice(3), i = lista.findIndex(x => x.id === id);
    if (q.method === "GET") return ut(200, lista);
    if (q.method === "POST") { const rad = { id: randomUUID(), created_at: new Date().toISOString(), ...json() }; lista.push(rad); return ut(201, [rad]); }
    if (i < 0) return ut(200, []);
    if (q.method === "PATCH") return ut(200, [Object.assign(lista[i], json())]);
    if (q.method === "DELETE") return ut(200, lista.splice(i, 1));
  }
  const f = path.join(DOCS, p === "/" ? "index.html" : path.normalize(p));
  if (!f.startsWith(DOCS) || !fs.existsSync(f)) return ut(404, {});
  r.writeHead(200, { "Content-Type": TYP[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
  r.end(p === "/" ? fs.readFileSync(f, "utf8").replace('<script src="data.js', '<script>window.TT_URL=location.origin</script><script src="data.js') : fs.readFileSync(f));
}).listen(4818, "127.0.0.1", () => console.log("http://localhost:4818"));
