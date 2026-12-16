(() => {
const P = ["Micke", "Petter", "Arvid", "David", "Nils", "Johannes"];
const REQ = P.slice(0, 5);
let seasons = [], events = [], kommentarer = [], cur = null, editing = null, fPhotos = [], busy = 0;

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dparts = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); if (!m) return null; const d = new Date(+m[1], m[2] - 1, +m[3]); return { day: d.getDate(), mon: d.toLocaleDateString("sv-SE", { month: "long" }), year: m[1] }; };
const och = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " och " + a[a.length - 1];
const fil = n => P.includes(n) ? n.toLowerCase() : "";
const gubbe = n => fil(n) ? `<span class="gubbe" style="--g:url(img/${fil(n)}-mask.webp)" aria-hidden="true"></span>` : "";
const besked = t => { $("#besked").textContent = t || ""; };

/* ---- uträkningar: 6, 5, 4, 3, 2, 1 poäng efter placering, 0 för den som inte är med ---- */
const poang = i => P.length - i;
const season = id => seasons.find(s => s.id === id);
const evsOf = id => events.filter(e => e.seasonId === id).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
function standings(id) {
  const st = Object.fromEntries(P.map(n => [n, { n, w: 0, pts: 0, ev: 0 }]));
  evsOf(id).forEach(ev => ev.order.forEach((n, i) => { const x = st[n]; x.ev++; x.pts += poang(i); if (!i) x.w++; }));
  const list = Object.values(st).sort((a, b) => b.pts - a.pts || b.w - a.w);
  list.forEach((x, i) => { const f = list[i - 1]; x.plats = f && f.pts === x.pts && f.w === x.w ? f.plats : i + 1; });
  return list;
}
const planned = id => new Set(evsOf(id).map(e => e.planner));
const done = id => { const p = planned(id); return REQ.every(n => p.has(n)); };
const leaders = id => standings(id).filter(x => x.ev && x.plats === 1).map(x => x.n);

/* ---- affischen ---- */
/* Fötternas plats på kullen, sist till först, i procent av affischen */
const STIG = [[80, 1294], [203, 1254], [326, 1202], [449, 1145], [572, 1080], [695, 1015]].map(([x, y]) => [x / 12, y / 16.8]);
$("#led").innerHTML = P.map(n => `<li data-n="${n}"><img src="img/${fil(n)}.webp" alt=""><span>${n}</span></li>`).join("");
function renderAffisch() {
  const s = season(cur), list = s ? standings(cur) : P.map(n => ({ n, ev: 0 })), L = s ? leaders(cur) : [];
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
  const list = standings(cur);
  const rader = list.map(x => `<tr class="${x.plats === 1 && x.ev ? "etta" : ""}"><td class="plats">${x.ev ? x.plats : "–"}</td><td><span class="namn">${gubbe(x.n)}${x.n}</span></td><td class="n x">${x.ev}</td><td class="n">${x.w}</td><td class="n avgor">${x.pts}</td></tr>`).join("");
  return (!list[0].ev ? "" : `<table aria-label="Tabellen"><thead><tr><th><span aria-label="Plats">#</span></th><th>Namn</th><th class="n x">Deltog</th><th class="n">Vinster</th><th class="n avgor">Poäng</th></tr></thead><tbody>${rader}</tbody></table>`) +
  `<div class="under"><span>Ettan får 6 poäng, tvåan 5 och så vidare. Vid lika avgör vinsterna.</span><div><button class="lank" data-act="installningar">Säsongsinställningar</button><button class="lank" data-act="newSeason">Ny säsong</button></div></div>`;
}
function tillfalle(ev) {
  const out = P.filter(n => !ev.order.includes(n));
  const ph = (ev.photos || []).filter(p => p && p.id), d = dparts(ev.date);
  return `<article class="ev">
    <div class="datum">${d ? `${d.day}<small>${esc(d.mon)}<br>${d.year}</small>` : ""}</div>
    <div><h3>${esc(ev.title || "Namnlöst tillfälle")}</h3>${ev.planner ? `<p class="av">Planerat av ${esc(ev.planner)}</p>` : ""}${ev.desc ? `<p class="txt">${esc(ev.desc)}</p>` : ""}
      <button class="lank" data-act="edit" data-e="${esc(ev.id)}" aria-label="Redigera ${esc(ev.title)}">Redigera</button></div>
    <ol class="res" aria-label="Placering">${ev.order.map((n, i) => `<li class="${i ? "" : "vann"}"><span>${i + 1}</span><span>${n}</span><span>${poang(i)} p</span></li>`).join("")}${out.length ? `<li class="ej">Ej med: ${out.join(", ")}</li>` : ""}</ol>
    ${ph.length ? `<div class="remsa" tabindex="0" role="group" aria-label="Bilder från ${esc(ev.title)}">${ph.map((p, i) => `<button data-act="bild" data-e="${esc(ev.id)}" data-i="${i}" aria-label="Visa bild ${i + 1} av ${ph.length}"><img loading="lazy" src="${esc(LAGER.bild(p.id))}" alt=""></button>`).join("")}</div>` : ""}
    ${trad(ev)}
  </article>`;
}
/* ---- kommentarer ---- */
const KORT = 3, helTrad = new Set();
let svarar = null, utkast = "";      // ett utkast i taget, överlever att sidan ritas om
const nar = t => { const d = new Date(t), o = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }; if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric"; return d.toLocaleString("sv-SE", o); };
function trad(ev) {
  const alla = kommentarer.filter(k => k.eventId === ev.id), visade = helTrad.has(ev.id) ? alla : alla.slice(-KORT), t = esc(ev.title), e = esc(ev.id);
  return `<section class="trad" aria-label="Kommentarer till ${t}">
    ${alla.length > visade.length ? `<button class="lank" data-act="helTrad" data-e="${e}">Visa alla ${alla.length} kommentarer</button>` : ""}
    ${visade.length ? `<ol>${visade.map(k => `<li>${gubbe(k.av)}<div><p class="vem"><b>${esc(k.av)}</b> <time datetime="${esc(k.tid)}">${nar(k.tid)}</time>${k.av === LAGER.jag() ? `<button class="lank" data-act="raderaK" data-k="${esc(k.id)}" aria-label="Ta bort din kommentar">Ta bort</button>` : ""}</p><p class="ord">${esc(k.text)}</p></div></li>`).join("")}</ol>` : ""}
    ${svarar === ev.id ? `<form class="svar" data-e="${e}"><textarea id="svarText" rows="3" maxlength="1000" aria-label="Kommentar till ${t}">${esc(utkast)}</textarea><p class="fel" id="svarFel" role="alert"></p><div class="rad"><button type="button" class="knapp" data-act="avbrytK">Avbryt</button><button class="knapp fylld">Skicka</button></div></form>` : `<button class="lank" data-act="svara" data-e="${e}" aria-label="Kommentera ${t}">Kommentera</button>`}
  </section>`;
}
document.addEventListener("input", e => { if (e.target.id === "svarText") utkast = e.target.value; });
document.addEventListener("submit", async e => {
  if (!e.target.matches(".svar")) return;
  e.preventDefault();
  const text = utkast.trim(), id = e.target.dataset.e, b = e.target.querySelector(".fylld");
  if (!text) { $("#svarFel").textContent = "Skriv något först."; $("#svarText").focus(); return; }
  b.disabled = true; $("#svarFel").textContent = "";
  const fore = utkast; svarar = null; utkast = "";
  try { await LAGER.addComment(id, text); const n = document.querySelector(`[data-act=svara][data-e="${CSS.escape(id)}"]`); if (n) n.focus({ preventScroll: true }); }
  catch (err) { svarar = id; utkast = fore; if ($("#svarFel")) $("#svarFel").textContent = "Kunde inte skicka. Försök igen."; b.disabled = false; }
});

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
  events.forEach(ev => w[ev.order[0]]++);
  $("#alltid").innerHTML = !act.length ? "" :
    `<div><h2 class="rub">Hall of fame</h2><ol>${act.map(s => { const L = leaders(s.id); return `<li>${gubbe(L[0])}<div><b>${esc(L.join(" & ") || "–")}</b><span>${esc(s.name)}${done(s.id) ? "" : ", leder just nu"}</span></div></li>`; }).join("")}</ol></div>
     <div class="vinster"><h2 class="rub">Flest vinster</h2><ol>${P.slice().sort((a, b) => w[b] - w[a]).map(n => `<li>${gubbe(n)}<b>${n}</b>${streck(w[n])}<i>${w[n]}</i></li>`).join("")}</ol></div>`;
}
function render() {
  if (!season(cur)) cur = seasons.length ? seasons[seasons.length - 1].id : null;
  renderFlikar(); renderAffisch(); renderInnehall(); renderAlltid();
}

/* ---- placering: en lista med en gräns, under gränsen är man inte med ---- */
const lista = $("#fPlac"), rader = () => [...lista.querySelectorAll("li[data-n]")];
const placerade = () => { const g = $("#fGrans"); return rader().filter(r => r.compareDocumentPosition(g) & 4).map(r => r.dataset.n); };
function placUI(order) {
  const rad = n => `<li data-n="${n}"><svg class="grepp" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/></svg><span class="nr"></span>${gubbe(n)}<b>${n}</b><button type="button" data-flytt="-1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 13l6-6 6 6"/></svg></button><button type="button" data-flytt="1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7l6 6 6-6"/></svg></button></li>`;
  lista.innerHTML = `<li id="fTom">Dra hit vinnaren</li>` + order.map(rad).join("") + `<li id="fGrans">Ej med, 0 poäng</li>` + P.filter(n => !order.includes(n)).map(rad).join("");
  numrera();
}
function numrera() {
  const o = placerade(); $("#fTom").hidden = o.length > 0;
  rader().forEach(r => {
    const n = r.dataset.n, i = o.indexOf(n), [upp, ner] = r.querySelectorAll("button");
    r.querySelector(".nr").textContent = i < 0 ? "" : i + 1; r.classList.toggle("ute", i < 0);
    upp.setAttribute("aria-label", i < 0 ? `Placera ${n} sist` : `Flytta upp ${n}`); upp.setAttribute("aria-disabled", i === 0);
    ner.setAttribute("aria-label", i === o.length - 1 ? `${n} var inte med` : `Flytta ner ${n}`); ner.hidden = i < 0;
  });
}
const sagPlats = n => { const i = placerade().indexOf(n); $("#fSag").textContent = i < 0 ? `${n} är inte med` : `${n} på plats ${i + 1}`; };
/* ändra ordningen och låt de andra raderna glida på plats */
function ordna(andra, utom) {
  const fore = new Map(rader().concat($("#fGrans")).map(r => [r, r.offsetTop]));
  andra(); numrera();
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  fore.forEach((y, r) => { if (r !== utom && y !== r.offsetTop) r.animate([{ transform: `translateY(${y - r.offsetTop}px)` }, { transform: "none" }], { duration: 160, easing: "ease-out" }); });
}
lista.addEventListener("click", e => {
  const b = e.target.closest("[data-flytt]"); if (!b || b.getAttribute("aria-disabled") === "true") return;
  const r = b.closest("li"), g = $("#fGrans");
  ordna(() => { if (b.dataset.flytt === "1") r.nextElementSibling.after(r); else if (r.classList.contains("ute")) g.before(r); else r.previousElementSibling.before(r); });
  (b.hidden ? r.querySelector("button") : b).focus(); sagPlats(r.dataset.n);
});
lista.addEventListener("pointerdown", e => {
  const r = e.target.closest("li[data-n]");
  if (!r || e.button || e.target.closest("button") || (e.pointerType !== "mouse" && !e.target.closest(".grepp"))) return;  // med fingret drar man i greppet, resten av raden rullar sidan
  e.preventDefault();
  const iListan = ev => ev.clientY - lista.getBoundingClientRect().top, tag = iListan(e) - r.offsetTop;
  lista.setPointerCapture(e.pointerId); r.classList.add("drar");
  const dra = ev => {
    const topp = Math.max(-12, Math.min(iListan(ev) - tag, lista.offsetHeight - r.offsetHeight + 12)), mitt = x => x.offsetTop + x.offsetHeight / 2;
    let fore = r;                // byt plats när kanten man drar mot passerar grannens mitt
    for (let x = r.previousElementSibling; x && x.id !== "fTom" && topp < mitt(x); x = x.previousElementSibling) fore = x;
    if (fore === r) { fore = r.nextElementSibling; while (fore && topp + r.offsetHeight > mitt(fore)) fore = fore.nextElementSibling; }
    if (fore !== r.nextElementSibling) ordna(() => lista.insertBefore(r, fore), r);
    r.style.transform = `translateY(${topp - r.offsetTop}px)`;
  };
  const slapp = () => { lista.removeEventListener("pointermove", dra); r.classList.remove("drar"); r.style.transform = ""; sagPlats(r.dataset.n); };
  lista.addEventListener("pointermove", dra); lista.addEventListener("lostpointercapture", slapp, { once: true });
});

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
  placUI(ev ? ev.order : []);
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
  const order = placerade();
  if (!order.length) return fel("Placera minst en person.", $("#fPlac [data-flytt]"));
  const data = { seasonId: editing ? editing.seasonId : cur, title: $("#fTitle").value.trim(), date: $("#fDate").value, planner: $("#fPlan :checked").value, desc: $("#fDesc").value.trim(), order, photos: fPhotos };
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
  if (a === "svara") { svarar = ev.id; utkast = ""; renderInnehall(); $("#svarText").focus(); }
  if (a === "avbrytK") { const id = svarar; svarar = null; utkast = ""; renderInnehall(); $(`[data-act=svara][data-e="${CSS.escape(id)}"]`).focus(); }
  if (a === "helTrad") { helTrad.add(ev.id); renderInnehall(); }
  if (a === "raderaK") {
    if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "Säker? Klicka igen"; return; }
    try { await LAGER.deleteComment(t.dataset.k); } catch (err) { besked("Kunde inte ta bort kommentaren. Försök igen."); }
  }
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
  const name = e.target.value.trim();
  if (name) try { await LAGER.updateSeason(cur, { name }); } catch (err) { besked("Kunde inte spara namnet."); }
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
const inne = ja => { $("#topp").hidden = $("#loggaUt").hidden = $("#vem").hidden = !ja; $("#vem").textContent = ja ? "Inloggad som " + LAGER.jag() : ""; $("footer p").hidden = ja; };
function visaLogin() {
  document.querySelectorAll("dialog[open]").forEach(d => d.close());
  seasons = []; events = []; kommentarer = []; svarar = null; utkast = ""; cur = null; inne(false); besked(""); $("#alltid").innerHTML = ""; renderAffisch();
  loginForm(false);
}
const epost = v => `<label class="f">E-post<input id="epost" type="email" autocomplete="username" value="${esc(v)}"></label>`;
function loginForm(ny) {
  const v = $("#epost") ? $("#epost").value : "";
  $("#innehall").innerHTML = `<form class="laget login" id="login" novalidate data-ny="${ny ? 1 : ""}"><h2>Tu-borg! Tu-borg! Tu-borg!</h2>` + (ny ?
    `<fieldset><legend>Vem är du?</legend><div class="chips">${P.map(n => `<label><input type="radio" name="vem" value="${n}">${n}</label>`).join("")}</div></fieldset>${epost(v)}
     <label class="f">Välj ett lösenord<input id="losen" type="password" autocomplete="new-password" aria-describedby="losenKrav"><small id="losenKrav">Minst 8 tecken</small></label>
     <label class="f">Gängets kod<input id="kod" type="password" autocomplete="off"></label>` :
    `${epost(v)}<label class="f">Lösenord<input id="losen" type="password" autocomplete="current-password"></label>`) +
    `<p class="fel" id="lErr" role="alert"></p><button class="knapp fylld">${ny ? "Skapa konto" : "Logga in"}</button><button type="button" class="lank" id="byt">${ny ? "Jag har redan ett konto" : "Första gången? Skapa konto"}</button></form>`;
  $("#byt").onclick = () => { loginForm(!ny); $(ny ? "#epost" : "#login [name=vem]").focus(); };
}
const ORSAK = { namn: "Välj vem du är.", epost: "Skriv en giltig mejladress.", losen: "Lösenordet behöver minst 8 tecken. Välj ett som är svårt att gissa.", kod: "Fel kod. Fråga någon i gänget.", mejlfinns: "Mejladressen har redan ett konto. Logga in i stället.", vanta: "För många försök. Vänta en stund." };
document.addEventListener("submit", async e => {
  if (e.target.id !== "login") return;
  e.preventDefault();
  const ny = !!e.target.dataset.ny, b = e.target.querySelector(".fylld"), fel = (t, el) => { if (!$("#lErr")) return; $("#lErr").textContent = t; if (el) { el.setAttribute("aria-invalid", "true"); el.focus(); } };
  e.target.querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid")); fel("");
  const vem = ny && $("#login [name=vem]:checked"), mejl = $("#epost").value.trim(), losen = $("#losen").value;
  if (ny && !vem) { $("#login [name=vem]").focus(); return fel(ORSAK.namn); }
  if (!mejl.includes("@")) return fel(ORSAK.epost, $("#epost"));
  if (ny ? losen.length < 8 : !losen) return fel(ny ? ORSAK.losen : "Skriv ditt lösenord.", $("#losen"));
  if (ny && !$("#kod").value) return fel("Skriv gängets kod.", $("#kod"));
  b.disabled = true;
  try {
    if (ny) await LAGER.skapaKonto({ namn: vem.value, epost: mejl, losen, kod: $("#kod").value });
    await LAGER.loggaIn(mejl, losen);
  } catch (err) {
    fel(err.orsak === "upptaget" ? `${vem.value} har redan ett konto.` : ORSAK[err.orsak] || (err.status === 400 && !err.orsak ? "Fel mejl eller lösenord." : err.status === 403 ? "Kontot hör inte till gänget. Skapa konto först." : err.status === 429 ? ORSAK.vanta : ny ? "Kunde inte skapa kontot. Försök igen." : "Kunde inte logga in. Försök igen."));
  }
  b.disabled = false;
});
$("#loggaUt").onclick = () => LAGER.loggaUt();
renderAffisch();
LAGER.start({
  lyssna: (s, e, k) => { seasons = s; events = e; kommentarer = k; inne(true); besked(""); render(); },
  utloggad: visaLogin,
  tappad: ja => { if (ja !== false) besked(TAPPAD); else if ($("#besked").textContent === TAPPAD) besked(""); }
}).catch(e => { if (e.status !== 401 && e.status !== 403) $("#innehall").innerHTML = `<section class="laget"><h2>Ingen kontakt</h2><p>Det gick inte att hämta resultaten.</p><p><button class="knapp fylld" onclick="location.reload()">Försök igen</button></p></section>`; });
})();
