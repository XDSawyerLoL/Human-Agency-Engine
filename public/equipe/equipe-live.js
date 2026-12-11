/* Page Équipe : état en direct de chaque agent, lu depuis /api/vitrine (données poussées par le QG). */
(() => {
  "use strict";
  const PHOTO = { helene: "directeur", pauline: "support", lina: "developpeur", gaspard: "testeur", sacha: "devops",
    maxime: "securite", camille: "juriste", theo: "financements", ines: "communication", noe: "eclaireur", adrien: "commercial" };
  const ETAT = { action: "En calcul", present: "Au bureau", veille: "En veille", absent: "Absent" };
  const cartes = [];
  document.querySelectorAll("article.qs-agent").forEach(c => {
    const img = c.querySelector(".qs-agent__portrait img");
    const m = img && img.getAttribute("src").match(/equipe\/([a-z]+)\.jpg/);
    if (!m || !PHOTO[m[1]]) return;
    const b = document.createElement("span");
    b.className = "qs-live-badge"; b.dataset.p = "absent"; b.textContent = "…";
    c.querySelector(".qs-agent__top").appendChild(b);
    cartes.push([PHOTO[m[1]], c, b]);
  });
  const bandeau = document.createElement("a");
  bandeau.href = "/#qg-live"; bandeau.className = "qs-live-strip-team";
  bandeau.innerHTML = '<span class="dot"></span><b id="qsTeamLive">Connexion au QG…</b><em>Voir le QG en direct →</em>';
  const titre = document.querySelector(".qs-team__title");
  if (titre && titre.parentElement) titre.parentElement.appendChild(bandeau);

  async function maj() {
    let d;
    try { d = await (await fetch("/api/vitrine", { cache: "no-store" })).json(); } catch { d = null; }
    const t = document.getElementById("qsTeamLive");
    if (!d || !d.disponible) { if (t) t.textContent = "Flux du QG en raccordement"; cartes.forEach(([, , b]) => b.remove()); return; }
    const frais = d.age_s < 240;
    let n = 0;
    cartes.forEach(([id, c, b]) => {
      const s = (d.agents && d.agents[id]) || { presence: "absent" };
      const p = frais ? s.presence : "absent";
      if (p === "present" || p === "action") n++;
      b.dataset.p = p; c.dataset.p = p;
      b.textContent = frais ? ETAT[p] : "Hors ligne";
    });
    bandeau.dataset.s = frais ? (d.bureau_ouvert ? "live" : "closed") : "off";
    if (t) t.textContent = frais ? (d.bureau_ouvert ? `EN DIRECT · ${n} agent(s) au bureau` : `QG fermé · ${n} agent(s) présent(s)`) : "QG hors ligne (le PC du QG est éteint la nuit)";
  }
  maj(); setInterval(maj, 30000);
})();
