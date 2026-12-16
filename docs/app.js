(() => {
const P = ["Micke", "Petter", "Arvid", "David", "Nils", "Johannes"];
const REQ = P.slice(0, 5);
const PTS = [10, 7, 5, 3, 2, 1];
const RULES = {
  placering: ["Placeringspoäng", "10, 7, 5, 3, 2 och 1 poäng efter placering i varje tillfälle. Delad placering delar på poängen."],
  poang: ["Totalpoäng", "Bäst får 10 och sämst 1 i varje tillfälle, övriga däremellan efter resultat. Allt läggs ihop."],
  vinster: ["Flest vinster", "Flest vunna tillfällen. Vid lika avgör placeringspoängen."]
};
let seasons = [], events = [], cur = null, editing = null, fPhotos = [], busy = 0;

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = v => (Math.round(v * 100) / 100).toLocaleString("sv-SE");
const fmt1 = v => (Math.round(v * 10) / 10).toLocaleString("sv-SE");
const pad = n => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dparts = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); if (!m) return null; const d = new Date(+m[1], m[2] - 1, +m[3]); return { day: d.getDate(), mon: d.toLocaleDateString("sv-SE", { month: "long" }), year: m[1] }; };
const och = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " och " + a[a.length - 1];
const fil = n => P.includes(n) ? n.toLowerCase() : "";
const gubbe = n => fil(n) ? `<span class="gubbe" style="--g:url(img/${fil(n)}-mask.webp)" aria-hidden="true"></span>` : "";
const besked = t => { $("#besked").textContent = t || ""; };

/* ---- uträkningar ---- */
/* norm: resultatet omräknat till 1–10 så att alla tillfällen väger lika, oavsett skala */
function rank(ev) {
  const e = Object.entries(ev.scores || {}).filter(([n, v]) => P.includes(n) && typeof v === "number" && isFinite(v)).sort((a, b) => ev.lagst ? a[1] - b[1] : b[1] - a[1]);
  const bast = e.length && e[0][1], spann = e.length && e[e.length - 1][1] - bast;
  const norm = v => spann ? Math.round(1000 - 900 * (v - bast) / spann) / 100 : 10;
  const out = {}; let i = 0;
  while (i < e.length) {
    let j = i; while (j + 1 < e.length && e[j + 1][1] === e[i][1]) j++;
    let s = 0; for (let k = i; k <= j; k++) s += PTS[k] || 0;
    const pp = s / (j - i + 1);
    for (let k = i; k <= j; k++) out[e[k][0]] = { score: e[k][1], norm: norm(e[k][1]), place: i + 1, pp };
    i = j + 1;
  }
  return out;
}
const season = id => seasons.find(s => s.id === id);
const evsOf = id => events.filter(e => e.seasonId === id).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
function standings(id) {
  const rule = (season(id) || {}).rule || "placering";
  const st = Object.fromEntries(P.map(n => [n, { n, w: 0, pts: 0, pp: 0, ev: 0 }]));
  evsOf(id).forEach(ev => { const r = rank(ev); for (const n in r) { const x = st[n]; x.ev++; x.pts += r[n].norm; x.pp += r[n].pp; if (r[n].place === 1) x.w++; } });
  for (const x of Object.values(st)) { x.pts = Math.round(x.pts * 100) / 100; x.pp = Math.round(x.pp * 1e6) / 1e6; }  // lika ska vara exakt lika
  const key = { placering: "pp", poang: "pts", vinster: "w" }[rule] || "pp", sec = key === "w" ? "pp" : "w";
  return { rule, key, list: Object.values(st).sort((a, b) => b[key] - a[key] || b[sec] - a[sec] || b.pts - a.pts) };
}
const planned = id => new Set(evsOf(id).map(e => e.planner));
const done = id => { const p = planned(id); return REQ.every(n => p.has(n)); };
const leaders = id => { const { key, list } = standings(id); if (!list[0] || list[0].ev === 0) return []; return list.filter(x => x[key] === list[0][key] && x.w === list[0].w && x.pp === list[0].pp).map(x => x.n); };

/* ---- affischen ---- */
/* Fötternas plats på kullen, sist till först, i procent av affischen */
const STIG = [[80, 1294], [203, 1254], [326, 1202], [449, 1145], [572, 1080], [695, 1015]].map(([x, y]) => [x / 12, y / 16.8]);
$("#led").innerHTML = P.map(n => `<li data-n="${n}"><img src="img/${fil(n)}.webp" alt=""><span>${n}</span></li>`).join("");
function renderAffisch() {
  const s = season(cur), list = s ? standings(cur).list : P.map(n => ({ n, ev: 0 })), L = s ? leaders(cur) : [];
  const led = $("#led");
  list.forEach((x, i) => {
    const li = led.querySelector(`[data-n="${x.n}"]`), [l, t] = STIG[5 - i];
    li.style.left = l + "%"; li.style.top = t + "%"; li.classList.toggle("etta", L.includes(x.n)); li.classList.toggle("sist", i === 5);
  });
  const namn = s ? s.name || "Säsong" : "";
  $("#affSasong").textContent = namn; $("#affSasong").classList.toggle("lang", namn.length > 11);

  /* Glaset: en femtedel öl per planerare, Johannes är skummet */
  const p = s ? planned(cur) : new Set();
  const inne = []; evsOf(cur).reverse().forEach(e => { if (REQ.includes(e.planner) && !inne.includes(e.planner)) inne.push(e.planner); });
  const kvar = REQ.filter(n => !p.has(n)), c = inne.length, bonus = p.has("Johannes");
  const yta = 528 - 95 * c, skum = c ? (bonus ? 100 : 66) : 0, g = $("#glas");
  g.toggleAttribute("data-tom", !c);
  g.style.setProperty("--niva", yta / 6 + "%"); g.style.setProperty("--skumh", skum / 6 + "%");
  g.style.setProperty("--bredd", (328 - 68 * (yta - 14) / 574) / 316);
  const tak = 24, golv = yta - skum * .78, steg = (golv - tak) / Math.max(1, kvar.length);
  const rad = (n, y, kl, txt) => `<li class="${kl}" style="top:${y / 6}%" aria-label="${n}: ${txt}"><span>${n}</span></li>`;
  $("#glasnamn").innerHTML =
    inne.map((n, i) => rad(n, 528 - 95 * (i + .5) + 8, "", "har planerat")).join("") +
    (bonus ? rad("Johannes", yta - skum * .3, "", "har planerat, bonus") : "") +
    kvar.map((n, i) => rad(n, golv - steg * (i + .5), "kvar", "har inte planerat än")).join("");
}

/* ---- sidan ---- */
function renderFlikar() {
  $("#flikar").innerHTML = seasons.slice().reverse().map(s => `<button data-s="${esc(s.id)}" aria-current="${s.id === cur}">${esc(s.name || "Säsong")}${done(s.id) ? ' <span role="img" aria-label="klar">✓</span>' : ""}</button>`).join("");
  $("#nytt").hidden = !evsOf(cur).length;
}
function laget(s) {
  const L = leaders(cur), p = planned(cur), kvar = REQ.filter(n => !p.has(n)), fler = L.length > 1;
  const namn = esc(L.join(" & ")), sn = esc(s.name);
  const rub = !L.length ? `${sn} väntar på första tillfället` : done(cur) ? (fler ? `${namn} delar segern i ${sn}` : `${namn} vann ${sn}`) : fler ? `${namn} delar ledningen` : `${namn} leder ${sn}`;
  const txt = kvar.length ? `${och(kvar)} har kvar att planera. Sen är säsongen klar.` : p.has("Johannes") ? "Alla fem har planerat, och Johannes bjöd på en bonus." : "Alla fem har planerat.";
  return `<section class="laget"><h2>${rub}</h2><p>${txt}</p>${L.length ? "" : `<p><button class="knapp fylld" data-act="add">Lägg in första tillfället</button></p>`}</section>`;
}
function tabell() {
  const { rule, key, list } = standings(cur), k = c => c === key ? " avgor" : "";
  const rader = list.map((x, i) => `<tr class="${i === 0 && x.ev ? "etta" : ""}"><td class="plats">${x.ev ? i + 1 : "–"}</td><td><span class="namn">${gubbe(x.n)}${x.n}</span></td><td class="n x">${x.ev}</td><td class="n${k("w")}">${x.w}</td><td class="n${k("pts")}">${fmt1(x.pts)}</td><td class="n${k("pp")}">${fmt1(x.pp)}</td></tr>`).join("");
  return (!list[0].ev ? "" : `<table aria-label="Tabellen"><thead><tr><th><span aria-label="Plats">#</span></th><th>Namn</th><th class="n x">Deltog</th><th class="n${k("w")}">Vinster</th><th class="n${k("pts")}">Poäng</th><th class="n${k("pp")}">Plac.p</th></tr></thead><tbody>${rader}</tbody></table>`) +
  `<div class="under"><span>${RULES[rule][0]} avgör säsongen</span><div><button class="lank" data-act="installningar">Säsongsinställningar</button><button class="lank" data-act="newSeason">Ny säsong</button></div></div>`;
}
function tillfalle(ev) {
  const r = rank(ev), ord = Object.keys(r).sort((a, b) => r[a].place - r[b].place || a.localeCompare(b, "sv")), out = P.filter(n => !r[n]);
  const ph = (ev.photos || []).filter(p => p && p.id), d = dparts(ev.date);
  return `<article class="ev">
    <div class="datum">${d ? `${d.day}<small>${esc(d.mon)}<br>${d.year}</small>` : ""}</div>
    <div><h3>${esc(ev.title || "Namnlöst tillfälle")}</h3>${ev.planner ? `<p class="av">Planerat av ${esc(ev.planner)}</p>` : ""}${ev.desc ? `<p class="txt">${esc(ev.desc)}</p>` : ""}
      <button class="lank" data-act="edit" data-e="${esc(ev.id)}" aria-label="Redigera ${esc(ev.title)}">Redigera</button></div>
    <div class="res"><p class="huvud"><span>${ev.lagst ? "Lägst vinner" : ""}</span><span>Resultat</span><span>Poäng</span></p><ol aria-label="Placering, resultat och poäng">${ord.map(n => `<li class="${r[n].place === 1 ? "vann" : ""}"><span>${r[n].place}</span><span>${n}</span><span class="ra">${fmt(r[n].score)}</span><span>${fmt(r[n].norm)}</span></li>`).join("")}${out.length ? `<li class="ej">Ej med: ${out.join(", ")}</li>` : ""}</ol></div>
    ${ph.length ? `<div class="remsa" tabindex="0" role="group" aria-label="Bilder från ${esc(ev.title)}">${ph.map((p, i) => `<button data-act="bild" data-e="${esc(ev.id)}" data-i="${i}" aria-label="Visa bild ${i + 1} av ${ph.length}"><img loading="lazy" src="${esc(LAGER.bild(p.id))}" alt=""></button>`).join("")}</div>` : ""}
  </article>`;
}
function renderInnehall() {
  const s = season(cur), el = $("#innehall");
  if (!s) { el.innerHTML = `<section class="laget"><h2>Första ölen väntar</h2><p>Starta en säsong och lägg in det första tillfället.</p><p><button class="knapp fylld" data-act="newSeason">Starta säsong 1</button></p></section>`; return; }
  const list = evsOf(cur);
  el.innerHTML = laget(s) + tabell() + (list.length ? `<h2 class="rub">Tillfällen</h2>` + list.map(tillfalle).join("") : "");
}
const streck = n => { /* som på krogen: fyra streck och ett tvärs över */
  if (!n) return "";
  let d = "", x = 4;
  for (let i = 1; i <= n; i++) { if (i % 5) { d += `M${x} ${4 + i % 3}L${x - 1 + i % 2 * 2} 24`; x += 7; } else { d += `M${x - 32} 20L${x} 8`; x += 8; } }
  return `<svg class="streck" viewBox="0 0 ${x} 28" aria-hidden="true"><path d="${d}"/></svg>`;
};
function renderAlltid() {
  const act = seasons.filter(s => events.some(e => e.seasonId === s.id)).reverse();
  const w = Object.fromEntries(P.map(n => [n, 0]));
  events.forEach(ev => { const r = rank(ev); for (const n in r) if (r[n].place === 1) w[n]++; });
  $("#alltid").innerHTML = !act.length ? "" :
    `<div><h2 class="rub">Hall of fame</h2><ol>${act.map(s => { const L = leaders(s.id); return `<li>${gubbe(L[0])}<div><b>${esc(L.join(" & ") || "–")}</b><span>${esc(s.name)}${done(s.id) ? "" : ", leder just nu"}</span></div></li>`; }).join("")}</ol></div>
     <div class="vinster"><h2 class="rub">Flest vinster</h2><ol>${P.slice().sort((a, b) => w[b] - w[a]).map(n => `<li>${gubbe(n)}<b>${n}</b>${streck(w[n])}<i>${w[n]}</i></li>`).join("")}</ol></div>`;
}
function render() {
  if (!season(cur)) cur = seasons.length ? seasons[seasons.length - 1].id : null;
  renderFlikar(); renderAffisch(); renderInnehall(); renderAlltid();
}

/* ---- formulär ---- */
function photosUI() {
  $("#fPhotos").innerHTML = fPhotos.map((p, i) => `<div><img src="${esc(LAGER.bild(p.id))}" alt="Bild ${i + 1}"><button type="button" data-rm="${i}" aria-label="Ta bort bild ${i + 1}">✕</button></div>`).join("") +
    `<label class="ladda">${busy ? "Förbereder…" : "Lägg till bilder"}<input type="file" accept="image/*" multiple id="fFile"></label>`;
}
function openForm(ev) {
  editing = ev || null; fPhotos = (ev && ev.photos || []).filter(p => p && p.id).map(p => ({ id: p.id }));
  $("#evRub").textContent = ev ? "Redigera tillfälle" : "Nytt tillfälle";
  $("#fTitle").value = ev ? ev.title || "" : ""; $("#fDate").value = ev && ev.date || today();
  const taken = planned(cur), plan = ev && ev.planner || P.find(n => !taken.has(n)) || P[0];
  $("#fPlan").innerHTML = P.map(n => `<label><input type="radio" name="plan" value="${n}" ${n === plan ? "checked" : ""}>${n}</label>`).join("");
  $("#fDesc").value = ev ? ev.desc || "" : "";
  $(`#form [name=lagst][value="${ev && ev.lagst ? 1 : 0}"]`).checked = true;
  $("#fScores").innerHTML = P.map(n => { const v = ev && ev.scores && typeof ev.scores[n] === "number" ? String(ev.scores[n]).replace(".", ",") : ""; return `<label>${gubbe(n)}${n}<input inputmode="decimal" data-p="${n}" value="${esc(v)}" autocomplete="off"></label>`; }).join("");
  const b = $("#fDel"); b.hidden = !ev; b.textContent = "Ta bort"; b.dataset.armed = "";
  $("#form").querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid"));
  $("#fErr").textContent = ""; photosUI(); $("#dlgEv").showModal();
}
async function shrink(f) {
  try {
    const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement("canvas");
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(x => r(x || f), "image/jpeg", .85));
  } catch (e) { return f; }
}
async function upload(files) {
  const mal = fPhotos;
  for (const f of files) {
    busy++; photosUI();
    try { mal.push(LAGER.valj(await shrink(f))); } catch (e) { $("#fErr").textContent = "Kunde inte läsa en av bilderna."; }
    busy--; photosUI();
  }
}
async function save(e) {
  e.preventDefault();
  const fel = (t, el) => { $("#fErr").textContent = t; if (el) { el.setAttribute("aria-invalid", "true"); el.focus(); } };
  $("#form").querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid"));
  if (busy) return fel("Vänta tills bilderna är klara.");
  if (!$("#fTitle").value.trim()) return fel("Skriv vilken aktivitet det var.", $("#fTitle"));
  if (!$("#fDate").value) return fel("Välj ett datum.", $("#fDate"));
  const scores = {};
  for (const i of document.querySelectorAll("#fScores input")) {
    const t = i.value.trim().replace(",", "."); if (!t) continue;
    const v = Number(t); if (!isFinite(v)) return fel(`Resultatet för ${i.dataset.p} måste vara en siffra.`, i);
    scores[i.dataset.p] = v;
  }
  if (!Object.keys(scores).length) return fel("Fyll i resultat för minst en person.", $("#fScores input"));
  const data = { seasonId: editing ? editing.seasonId : cur, title: $("#fTitle").value.trim(), date: $("#fDate").value, planner: $("#fPlan :checked").value, desc: $("#fDesc").value.trim(), scores, lagst: $("#form [name=lagst]:checked").value === "1", photos: fPhotos };
  $("#fSave").disabled = true; $("#fSave").textContent = "Sparar…";
  try { editing ? await LAGER.setEvent(editing.id, data, editing.photos || []) : await LAGER.addEvent(data); $("#dlgEv").close(); }
  catch (err) { fel(err.status === 404 ? "Någon annan har tagit bort tillfället." : "Kunde inte spara. Försök igen."); }
  $("#fSave").disabled = false; $("#fSave").textContent = "Spara";
}
async function newSeason() {
  const n = Math.max(0, ...seasons.map(s => s.num || 0)) + 1;
  try { cur = await LAGER.addSeason({ name: "Säsong " + n, num: n, rule: "placering" }); render(); } catch (e) { besked("Kunde inte skapa säsongen. Försök igen."); }
}
function openSeason() {
  const s = season(cur); $("#sName").value = s.name;
  $("#sRules").innerHTML = Object.entries(RULES).map(([k, [a, b]]) => `<label class="val"><input type="radio" name="rule" value="${k}" ${k === (s.rule || "placering") ? "checked" : ""}><b>${a}</b><span>${b}</span></label>`).join("");
  $("#sDel").hidden = evsOf(cur).length > 0; $("#dlgSas").showModal();
}

/* ---- bildvisning ---- */
let vL = [], vI = 0;
const visa = () => { $("#vImg").src = LAGER.bild(vL[vI]); $("#vImg").alt = `Bild ${vI + 1} av ${vL.length}`; $("#vP").hidden = $("#vN").hidden = vL.length < 2; };
const steg = d => { vI = (vI + d + vL.length) % vL.length; visa(); };

/* ---- händelser ---- */
document.addEventListener("click", async e => {
  if (e.target.matches("dialog")) { if (e.target.id !== "dlgEv") e.target.close(); return; }
  const t = e.target.closest("[data-s],[data-act],[data-rm],[data-stang]"); if (!t) return;
  if ("stang" in t.dataset) { t.closest("dialog").close(); return; }
  if (t.dataset.s) { cur = t.dataset.s; render(); $(`#flikar [data-s="${CSS.escape(cur)}"]`).focus(); return; }
  if (t.dataset.rm !== undefined) { fPhotos.splice(+t.dataset.rm, 1); photosUI(); return; }
  const a = t.dataset.act, ev = events.find(x => x.id === t.dataset.e);
  if (a === "add") openForm();
  if (a === "edit") openForm(ev);
  if (a === "newSeason") newSeason();
  if (a === "installningar") openSeason();
  if (a === "bild") { vL = ev.photos.map(p => p.id); vI = +t.dataset.i; visa(); $("#visning").showModal(); }
});
$("#nytt").onclick = () => openForm();
$("#form").addEventListener("submit", save);
$("#fPhotos").addEventListener("change", e => { if (e.target.id === "fFile") upload([...e.target.files]); });
$("#fDel").onclick = async () => {
  const b = $("#fDel"); if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Säker? Klicka igen"; return; }
  try { await LAGER.deleteEvent(editing.id); $("#dlgEv").close(); } catch (err) { $("#fErr").textContent = "Kunde inte ta bort. Försök igen."; }
};
$("#sasForm").addEventListener("change", async e => {
  const d = e.target.name === "rule" ? { rule: e.target.value } : { name: e.target.value.trim() };
  if (d.rule || d.name) try { await LAGER.updateSeason(cur, d); } catch (err) { besked("Kunde inte spara inställningen."); }
});
$("#sDel").onclick = async () => { $("#dlgSas").close(); try { await LAGER.deleteSeason(cur); } catch (err) { besked("Kunde inte ta bort säsongen."); } };
$("#vP").onclick = () => steg(-1); $("#vN").onclick = () => steg(1);
$("#visning").addEventListener("keydown", e => { if (e.key === "ArrowLeft") steg(-1); if (e.key === "ArrowRight") steg(1); });

/* ---- ringtexten: avsiktligt nonsens, rätta inte ---- */
const PH = ["Haenderna har De altid ved haanden", "Haenderna de Hands til vor tilfall", "De er haende tegnet for hands til for", "Vad seger handen til de andra? Nu!"];
let pi = Math.floor(Math.random() * PH.length);
const setPh = () => { $("#phr").textContent = "★ " + PH[pi] + " "; };
setPh();
setInterval(() => { pi = (pi + 1 + Math.floor(Math.random() * (PH.length - 1))) % PH.length; $("#ringTxt").style.opacity = 0; setTimeout(() => { setPh(); $("#ringTxt").style.opacity = 1; }, 650); }, 20000);

/* ---- inloggning och start ---- */
const TAPPAD = "Får ingen kontakt med resultaten just nu.";
const inne = ja => { $("#topp").hidden = $("#loggaUt").hidden = !ja; $("footer p").hidden = ja; };
function visaLogin() {
  document.querySelectorAll("dialog[open]").forEach(d => d.close());
  seasons = []; events = []; cur = null; inne(false); besked(""); $("#alltid").innerHTML = ""; renderAffisch();
  $("#innehall").innerHTML = `<form class="laget login" id="login"><h2>Tu-borg! Tu-borg! Tu-borg!</h2><label class="f">Kod<input id="kod" type="password" autocomplete="current-password" required></label><p class="fel" id="lErr" role="alert"></p><button class="knapp fylld">Logga in</button></form>`;
}
document.addEventListener("submit", async e => {
  if (e.target.id !== "login") return;
  e.preventDefault();
  const b = e.target.querySelector("button"); b.disabled = true; $("#lErr").textContent = "";
  try { await LAGER.loggaIn($("#kod").value); }
  catch (err) { if ($("#lErr")) $("#lErr").textContent = err.status === 400 ? "Fel kod." : err.status === 429 ? "För många försök. Vänta en stund." : "Kunde inte logga in. Försök igen."; }
  b.disabled = false;
});
$("#loggaUt").onclick = () => LAGER.loggaUt();
renderAffisch();
LAGER.start({
  lyssna: (s, e) => { seasons = s; events = e; inne(true); besked(""); render(); },
  utloggad: visaLogin,
  tappad: ja => { if (ja !== false) besked(TAPPAD); else if ($("#besked").textContent === TAPPAD) besked(""); }
}).catch(e => { if (e.status !== 401) $("#innehall").innerHTML = `<section class="laget"><h2>Ingen kontakt</h2><p>Det gick inte att hämta resultaten.</p><p><button class="knapp fylld" onclick="location.reload()">Försök igen</button></p></section>`; });
})();
