/* Skapar ett konto åt någon i gänget: namn, mejl, eget lösenord och gängets kod.
   Koden är lösenordet på kontot ganget@example.com. Varje namn kan bara ha ett konto. */
const BAS = Deno.env.get("SUPABASE_URL"), HEMLIG = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), PUBLIK = Deno.env.get("SUPABASE_ANON_KEY");
const NAMN = ["Micke", "Petter", "Arvid", "David", "Nils", "Johannes"];
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey", "Access-Control-Allow-Methods": "POST" };
const svar = (status, data) => new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = (vag, method = "GET", body = undefined) => fetch(BAS + vag, { method, headers: { apikey: HEMLIG, Authorization: "Bearer " + HEMLIG, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
const krav = async r => { if (!r.ok) throw new Error(r.url + " " + r.status + " " + await r.text()); return r; };

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return svar(405, { fel: "metod" });
  try {
    const d = await req.json().catch(() => ({}));
    const namn = String(d.namn || ""), epost = String(d.epost || "").trim().toLowerCase(), losen = String(d.losen || ""), kod = String(d.kod || "");
    if (!NAMN.includes(namn)) return svar(400, { fel: "namn" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(epost) || epost === "ganget@example.com") return svar(400, { fel: "epost" });
    if (losen.length < 8 || losen.length > 72) return svar(400, { fel: "losen" });

    if ((await (await krav(await admin("/rest/v1/medlemmar?select=namn&namn=eq." + encodeURIComponent(namn)))).json()).length) return svar(409, { fel: "upptaget" });
    const k = await fetch(BAS + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: PUBLIK, "Content-Type": "application/json" }, body: JSON.stringify({ email: "ganget@example.com", password: kod }) });
    if (k.status === 400) return svar(403, { fel: "kod" });
    if (k.status === 429) return svar(429, { fel: "vanta" });
    await krav(k);

    let id, nytt = false;
    const r = await admin("/auth/v1/admin/users", "POST", { email: epost, password: losen, email_confirm: true });
    if (r.ok) { id = (await r.json()).id; nytt = true; }
    else {
      const f = await r.json().catch(() => ({}));
      if (f.error_code === "weak_password") return svar(400, { fel: "losen" });
      if (f.error_code !== "email_exists") throw new Error("skapa " + r.status + " " + f.error_code);
      /* mejlen finns redan: fritt fram om kontot inte hör till någon i gänget */
      const { users } = await (await krav(await admin("/auth/v1/admin/users?page=1&per_page=200"))).json();
      id = (users.find(u => u.email === epost) || {}).id;
      if (!id || (await (await krav(await admin("/rest/v1/medlemmar?select=namn&user_id=eq." + id))).json()).length) return svar(409, { fel: "mejlfinns" });
      await krav(await admin("/auth/v1/admin/users/" + id, "PUT", { password: losen, email_confirm: true }));
    }
    const m = await admin("/rest/v1/medlemmar", "POST", { namn, user_id: id });
    if (!m.ok) { if (nytt) await admin("/auth/v1/admin/users/" + id, "DELETE"); if (m.status === 409) return svar(409, { fel: "upptaget" }); await krav(m); }
    return svar(200, { namn });
  } catch (e) { console.error(e); return svar(500, { fel: "fel" }); }
});
