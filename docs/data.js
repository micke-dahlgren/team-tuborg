/* Datalagret: inloggning, resultat och bilder i Supabase.
   Nyckeln nedan är publik och ska ligga här. Databasens regler släpper bara in gängets sex konton. */
const LAGER = (() => {
  const URL_ = window.TT_URL || "https://hwgsdnhdmytpghuboxol.supabase.co";
  const NYCKEL = "sb_publishable_ZMUUqSF4_-74fVbKXJapyA_rGcMk-sN";
  const SPAR = "team-tuborg-konto";
  const DYGN = 86400;

  localStorage.removeItem("team-tuborg-inloggning");  // från tiden med gemensam inloggning

  let lyssna = () => {}, utloggad = () => {}, tappad = () => {};
  let senast = "", nr = 0, jag = "";
  const adresser = {};            // bild-id -> { url, till }
  const lokala = {};              // bilder som valts men inte sparats än

  /* ---- inloggning ---- */
  const las = () => { try { return JSON.parse(localStorage.getItem(SPAR)); } catch (e) { return null; } };
  const spara = s => localStorage.setItem(SPAR, JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, till: Date.now() + s.expires_in * 1000 }));
  const glom = () => { localStorage.removeItem(SPAR); senast = ""; jag = ""; utloggad(); };
  const fel = (status, text) => Object.assign(new Error(text || "Fel " + status), { status });
  async function token(typ, data) {
    const r = await fetch(`${URL_}/auth/v1/token?grant_type=${typ}`, { method: "POST", headers: { apikey: NYCKEL, "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (!r.ok) throw fel(r.status);
    const s = await r.json(); spara(s); return s.access_token;
  }
  const las1 = f => navigator.locks ? navigator.locks.request(SPAR, f) : f();
  async function nyckel(tvinga) {
    let s = las(); if (!s) { glom(); throw fel(401); }
    if (!tvinga && s.till - Date.now() > 60000) return s.access_token;
    const gammal = s.access_token;
    return las1(async () => {      // en flik i taget förnyar
      s = las(); if (!s) { glom(); throw fel(401); }
      if (s.access_token !== gammal) return s.access_token;
      try { return await token("refresh_token", { refresh_token: s.refresh_token }); }
      catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) glom(); throw e; }
    });
  }
  async function anrop(vag, { method = "GET", body, headers = {} } = {}, igen) {
    const t = await nyckel(igen), bin = body instanceof Blob;
    const r = await fetch(URL_ + vag, { method, headers: { apikey: NYCKEL, Authorization: "Bearer " + t, ...(body && !bin ? { "Content-Type": "application/json" } : {}), ...headers }, body: body && !bin ? JSON.stringify(body) : body });
    if (r.status === 401 && !igen) return anrop(vag, { method, body, headers }, true);
    if (!r.ok) throw fel(r.status, await r.text());
    const text = await r.text(); return text ? JSON.parse(text) : null;
  }

  /* ---- rader ---- */
  const avSasong = r => ({ id: r.id, name: r.name, num: r.num, rule: r.rule });
  const ordning = r => Object.entries(r.scores).sort((a, b) => r.lagst_vinner ? a[1] - b[1] : b[1] - a[1]).map(x => x[0]);
  const avTillfalle = r => ({ id: r.id, seasonId: r.season_id, title: r.title, date: r.date, planner: r.planner, desc: r.descr, order: ordning(r), photos: r.photos, createdAt: Date.parse(r.created_at) });
  const tillRad = (d, photos) => ({ season_id: d.seasonId, title: d.title, date: d.date, planner: d.planner, descr: d.desc, scores: Object.fromEntries(d.order.map((n, i) => [n, 6 - i])), lagst_vinner: false, photos, updated_at: new Date().toISOString() });
  const avKommentar = r => ({ id: r.id, eventId: r.event_id, av: r.author, text: r.body, tid: r.created_at });
  const ett = async (vag, o) => {  // skrivningar måste träffa exakt en rad
    const rader = await anrop(vag, { ...o, headers: { Prefer: "return=representation" } });
    if (!rader || rader.length !== 1) throw fel(404, "Raden finns inte längre");
    return rader[0];
  };

  async function signera(ids) {
    const nu = Date.now(), behov = [...new Set(ids)].filter(id => !adresser[id] || adresser[id].till < nu);
    if (!behov.length) return;
    const svar = await anrop("/storage/v1/object/sign/bilder", { method: "POST", body: { expiresIn: DYGN, paths: behov } });
    svar.forEach(s => { if (s.signedURL) adresser[s.path] = { url: URL_ + "/storage/v1" + s.signedURL, till: nu + DYGN * 800 }; });
  }
  async function hamta(tyst) {
    const min = ++nr;
    if (!jag) {
      const [m] = await anrop("/rest/v1/medlemmar?select=namn");
      if (!m) { glom(); throw fel(403, "Inte med i gänget"); }
      jag = m.namn;
    }
    const [s, e, k] = await Promise.all([anrop("/rest/v1/seasons?select=*&order=num"), anrop("/rest/v1/events?select=*"), anrop("/rest/v1/comments?select=*&order=created_at.desc")]);
    const seasons = s.map(avSasong), events = e.map(avTillfalle), kommentarer = k.map(avKommentar).reverse();
    try { await signera(events.flatMap(x => x.photos.map(p => p.id))); } catch (err) { if (err.status === 401) throw err; }
    if (min !== nr || !las()) return;
    const nyckelrad = JSON.stringify([seasons, events, kommentarer]);
    if (tyst && nyckelrad === senast) return;
    senast = nyckelrad; lyssna(seasons, events, kommentarer);
  }
  const efter = async () => { try { await hamta(); } catch (e) { tappad(); } };  // sparat, men kunde inte läsa om

  async function laddaUpp(photos) {
    const ut = [];
    for (const p of photos) {
      const l = lokala[p.id];
      if (!l) { ut.push({ id: p.id }); continue; }
      if (!l.klar) {
        const typ = l.blob.type || "image/jpeg", id = crypto.randomUUID() + "." + typ.split("/")[1].replace("jpeg", "jpg");
        await anrop("/storage/v1/object/bilder/" + id, { method: "POST", body: l.blob, headers: { "Content-Type": typ, "Cache-Control": "max-age=31536000" } });
        l.klar = id;
      }
      ut.push({ id: l.klar });
    }
    return ut;
  }
  const slang = async ids => { if (ids.length) try { await anrop("/storage/v1/object/bilder", { method: "DELETE", body: { prefixes: ids } }); } catch (e) { /* bilden blir liggande, syns ingenstans */ } };

  /* ---- håll sidan färsk: när man kommer tillbaka och varje halvminut ---- */
  const farsk = () => { if (las() && senast && document.visibilityState === "visible" && !document.querySelector("dialog[open], textarea:focus")) hamta(true).then(() => tappad(false), e => { if (e.status !== 401) tappad(); }); };
  document.addEventListener("visibilitychange", farsk);
  setInterval(farsk, 30000);

  return {
    start(o) { ({ lyssna, utloggad, tappad } = o); if (las()) return hamta(); utloggad(); return Promise.resolve(); },
    hamta: () => hamta(),
    jag: () => jag,
    async loggaIn(epost, losen) { jag = ""; await token("password", { email: epost, password: losen }); await hamta(); },
    async skapaKonto(d) {        // d: namn, epost, losen, kod
      const r = await fetch(URL_ + "/functions/v1/ga-med", { method: "POST", headers: { apikey: NYCKEL, "Content-Type": "application/json" }, body: JSON.stringify(d) });
      if (!r.ok) throw Object.assign(fel(r.status), { orsak: (await r.json().catch(() => ({}))).fel });
    },
    async addComment(eventId, text) { await ett("/rest/v1/comments", { method: "POST", body: { event_id: eventId, body: text } }); await efter(); },
    async deleteComment(id) { await ett("/rest/v1/comments?id=eq." + id, { method: "DELETE" }); await efter(); },
    async loggaUt() { try { await anrop("/auth/v1/logout?scope=local", { method: "POST" }); } catch (e) { /* glöm ändå */ } glom(); },
    async addSeason(d) { const r = await ett("/rest/v1/seasons", { method: "POST", body: { name: d.name, num: d.num, rule: d.rule } }); await efter(); return r.id; },
    async updateSeason(id, d) { await ett("/rest/v1/seasons?id=eq." + id, { method: "PATCH", body: d }); await efter(); },
    async deleteSeason(id) { await ett("/rest/v1/seasons?id=eq." + id, { method: "DELETE" }); await efter(); },
    async addEvent(d) { await ett("/rest/v1/events", { method: "POST", body: tillRad(d, await laddaUpp(d.photos)) }); await efter(); },
    async setEvent(id, d, fore) {
      const photos = await laddaUpp(d.photos), kvar = new Set(photos.map(p => p.id));
      await ett("/rest/v1/events?id=eq." + id, { method: "PATCH", body: tillRad(d, photos) });
      await slang(fore.filter(p => !kvar.has(p.id)).map(p => p.id)); await efter();
    },
    async deleteEvent(id) { const r = await ett("/rest/v1/events?id=eq." + id, { method: "DELETE" }); await slang(r.photos.map(p => p.id)); await efter(); },
    valj(blob) { const id = "lokal-" + crypto.randomUUID(); lokala[id] = { blob, url: URL.createObjectURL(blob) }; return { id }; },
    bild: id => lokala[id] ? lokala[id].url : adresser[id] ? adresser[id].url : ""
  };
})();
