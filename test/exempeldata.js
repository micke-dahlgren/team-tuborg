/* Datalagret. Just nu bara i minnet med exempeldata.
   TODO(api): byt innehållet i LAGER mot riktig databas och fillagring, samma funktioner. */
const LAGER = (() => {
  const N = ["Micke", "Petter", "Arvid", "David", "Nils", "Johannes"];
  let nr = 100;
  const ev = (id, seasonId, title, date, planner, desc, p) => ({
    id, seasonId, title, date, planner, desc, photos: [], createdAt: nr++,
    scores: Object.fromEntries(N.map((n, i) => [n, p[i]]).filter(x => x[1] != null))
  });
  let seasons = [
    { id: "s1", name: "Säsong 1", num: 1, rule: "placering" },
    { id: "s2", name: "Säsong 2", num: 2, rule: "placering" }
  ];
  let events = [
    ev("1", "s1", "Bowling", "2026-02-14", "Micke", "Tre serier. Stilen bedömdes, inte käglorna.", [7, 8, 6.5, 9, 5]),
    ev("2", "s1", "Pubquiz", "2026-03-20", "Petter", "", [8, 6, 7, 7, 9]),
    ev("3", "s1", "Krogrunda i Malmö", "2026-04-25", "Johannes", "Fem ställen på en kväll.", [7, 7, 8, 6, 8, 9]),
    ev("4", "s1", "Grillmästare", "2026-05-30", "Arvid", "Var sin rätt på grillen.", [9, 7, 8, 6, 7, 8.5]),
    ev("5", "s1", "Minigolf", "2026-06-27", "David", "", [6, 8, 7, 9, 7]),
    ev("6", "s1", "Dart", "2026-08-15", "Nils", "", [7, 9, 8, 8, 6]),
    ev("7", "s2", "Boule", "2026-09-12", "Petter", "Bedömdes på kast, snack och hållning.", [8, 7, 9, 6]),
    ev("8", "s2", "Karaoke", "2026-10-24", "Micke", "Två låtar var, en vald av gruppen.", [7.5, 9, 6, 8, 9, 10]),
    ev("9", "s2", "Ölprovning", "2026-11-28", "Arvid", "Blindtest av åtta lageröl.", [8, 6.5, 8, null, 7])
  ];
  /* ?data=tom och ?data=ny visar de tomma lägena */
  const q = new URLSearchParams(location.search).get("data");
  if (q === "tom") { seasons = []; events = []; }
  if (q === "ny") seasons.push({ id: "s3", name: "Säsong 3", num: 3, rule: "placering" });

  const bilder = {};
  let lyssna = () => {};
  const ut = () => lyssna(seasons.slice().sort((a, b) => a.num - b.num), events.slice());
  const nytt = () => "n" + nr++;
  return {
    start(f) { lyssna = f; ut(); },
    async addSeason(d) { const id = nytt(); seasons.push({ id, ...d }); ut(); return id; },
    async updateSeason(id, d) { Object.assign(seasons.find(s => s.id === id), d); ut(); },
    async deleteSeason(id) { seasons = seasons.filter(s => s.id !== id); ut(); },
    async addEvent(d) { events.push({ id: nytt(), ...d }); ut(); },
    async setEvent(id, d) { events = events.map(e => e.id === id ? { id, ...d } : e); ut(); },
    async deleteEvent(id) { events = events.filter(e => e.id !== id); ut(); },
    async upload(blob) { const id = nytt(); bilder[id] = URL.createObjectURL(blob); return { id }; },
    bild: id => bilder[id] || ""
  };
})();
