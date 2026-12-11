/* Quantic Sillage — effets « futur » : intro choc, prisme vivant, déchiffrement, vitrine du QG en direct. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Déchiffrement de texte (lettres qui se stabilisent) ---------- */
  const GLYPHES = "ABCDEFGHKLMNPRSTUVXZ0123456789#&$%";
  function dechiffrer(el, duree = 900) {
    if (!el || calme) return;
    const noeuds = [];
    const parcours = n => n.nodeType === 3 ? noeuds.push([n, n.textContent]) : n.childNodes.forEach(parcours);
    parcours(el);
    const t0 = performance.now();
    const pas = now => {
      const p = Math.min(1, (now - t0) / duree);
      noeuds.forEach(([n, txt]) => {
        n.textContent = txt.split("").map((c, i) =>
          c === " " || i / txt.length < p ? c : GLYPHES[(Math.random() * GLYPHES.length) | 0]).join("");
      });
      if (p < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }

  /* ---------- 2. Intro choc (une fois par session, passable) ---------- */
  const boot = $("qsBoot");
  const fin = () => {
    document.documentElement.classList.remove("qs-booting");
    document.body.classList.add("qs-shocked");
    setTimeout(() => document.body.classList.remove("qs-shocked"), 900);
    dechiffrer(document.querySelector(".qs-hero h1"), 1100);
    if (window.qsShock) {
      const r = innerWidth * 0.72, h = innerHeight * 0.5;
      window.qsShock(r, h);
    }
  };
  if (boot) {
    let vu = false;
    try { vu = sessionStorage.getItem("qs-boot") === "1"; sessionStorage.setItem("qs-boot", "1"); } catch { /* navigation privée */ }
    if (vu || calme) {
      boot.remove();
      document.documentElement.classList.remove("qs-booting");
      dechiffrer(document.querySelector(".qs-hero h1"), 700);
    } else {
      const lignes = [
        "QUANTIC SILLAGE // NOYAU D'IDENTITÉ SOUVERAINE",
        "> génération d'une clé locale ............ OK",
        "> mots de passe .......................... 0",
        "> profil persistant chez un tiers ........ AUCUN",
        "> ouverture du nouveau monde d'Internet ▮",
      ];
      const zone = boot.querySelector(".qs-boot-log");
      let i = 0, termine = false;
      const sortir = () => {
        if (termine) return; termine = true;
        boot.classList.add("is-out");
        setTimeout(() => { boot.remove(); }, 1100);
        setTimeout(fin, 260);
      };
      const suivante = () => {
        if (termine) return;
        if (i >= lignes.length) { setTimeout(sortir, 380); return; }
        const div = document.createElement("div");
        div.textContent = lignes[i++];
        zone.appendChild(div);
        dechiffrer(div, 260);
        setTimeout(suivante, 300);
      };
      setTimeout(suivante, 250);
      boot.addEventListener("click", sortir);
      addEventListener("keydown", sortir, { once: true });
      setTimeout(sortir, 4500); // filet de sécurité
    }
  }

  /* ---------- 3. Prisme vivant : suit la souris, réagit au défilement ---------- */
  const prisme = $("qsPrism");
  if (prisme && !calme) {
    let mx = 0, my = 0, cx = 0, cy = 0, vit = 0, dernierY = scrollY;
    addEventListener("pointermove", e => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    }, { passive: true });
    const boucle = () => {
      cx += (mx - cx) * 0.06; cy += (my - cy) * 0.06;
      const dy = scrollY - dernierY; dernierY = scrollY;
      vit += (Math.min(40, Math.abs(dy)) - vit) * 0.12;
      prisme.style.setProperty("--rx", (-cy * 22).toFixed(2) + "deg");
      prisme.style.setProperty("--ry", (cx * 28).toFixed(2) + "deg");
      prisme.style.setProperty("--tx", (cx * -40).toFixed(1) + "px");
      prisme.style.setProperty("--ty", (cy * -30 + scrollY * 0.25).toFixed(1) + "px");
      prisme.style.setProperty("--split", (2 + vit * 0.6).toFixed(1) + "px");
      requestAnimationFrame(boucle);
    };
    requestAnimationFrame(boucle);
  }

  /* ---------- 4. Titres de section qui se déchiffrent à l'apparition ---------- */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { dechiffrer(e.target, 700); io.unobserve(e.target); }
    }), { threshold: 0.6 });
    document.querySelectorAll(".qs-section h2").forEach(h => io.observe(h));
  }

  /* ---------- 5. Vitrine du QG en direct (données réelles poussées par le PC) ---------- */
  const scene = $("qsLiveFloor");
  if (!scene) return;
  const AG = {
    directeur: { nom: "Hélène", role: "Direction", photo: "helene", x: 22.8, y: 27.5 },
    communication: { nom: "Inès", role: "Communication", photo: "ines", x: 41.0, y: 26.2 },
    commercial: { nom: "Adrien", role: "Commercial", photo: null, x: 65.2, y: 27.0 },
    juriste: { nom: "Camille", role: "Juridique & PI", photo: "camille", x: 75.5, y: 27.0 },
    financements: { nom: "Théo", role: "Financements", photo: "theo", x: 75.5, y: 38.0 },
    developpeur: { nom: "Lina", role: "Développement", photo: "lina", x: 22.5, y: 56.5 },
    testeur: { nom: "Gaspard", role: "Tests", photo: "gaspard", x: 22.5, y: 66.5 },
    devops: { nom: "Sacha", role: "DevOps", photo: "sacha", x: 22.5, y: 76.5 },
    support: { nom: "Pauline", role: "Support", photo: "pauline", x: 38.2, y: 76.8 },
    eclaireur: { nom: "Noé", role: "Veille", photo: "noe", x: 80.5, y: 65.5 },
    securite: { nom: "Maxime", role: "Sécurité", photo: "maxime", x: 74.5, y: 77.5 },
  };
  const ETAT = { action: "En calcul", present: "Au bureau", veille: "En veille", absent: "Absent" };
  const CONTRAT = { tache: "tâche", livrable: "livrable", rapport_test: "rapport de test", rejet: "rejet" };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Jetons d'agents
  Object.entries(AG).forEach(([id, a]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "qs-agent";
    b.dataset.id = id;
    b.dataset.p = "absent";
    b.style.left = a.x + "%"; b.style.top = a.y + "%";
    b.innerHTML = (a.photo ? `<img src="/assets/equipe/${a.photo}.jpg" alt="" loading="lazy">` : `<b>${a.nom[0]}M</b>`) +
      `<span class="qs-agent-tip"><strong>${esc(a.nom)}</strong> · ${esc(a.role)}<em>—</em></span>`;
    scene.appendChild(b);
  });
  const svg = $("qsLiveBeams");
  let echanges = [], rejeu = 0, minuteur = null;

  const rayon = (e, delai) => {
    const A = AG[e.de], B = AG[e.vers];
    if (!A || !B) return;
    const ns = "http://www.w3.org/2000/svg";
    const l = document.createElementNS(ns, "line");
    l.setAttribute("x1", A.x); l.setAttribute("y1", A.y); l.setAttribute("x2", B.x); l.setAttribute("y2", B.y);
    l.setAttribute("class", "qs-beam " + (e.contrat === "rejet" ? "is-rejet" : e.valide ? "is-ok" : ""));
    l.style.animationDelay = delai + "ms";
    svg.appendChild(l);
    setTimeout(() => {
      [e.de, e.vers].forEach(id => {
        const t = scene.querySelector(`.qs-agent[data-id="${id}"]`);
        if (t) { t.classList.remove("is-ping"); void t.offsetWidth; t.classList.add("is-ping"); }
      });
    }, delai + 500);
    setTimeout(() => l.remove(), delai + 2600);
  };

  const rejouer = () => {
    if (!echanges.length) return;
    const e = echanges[rejeu % echanges.length]; rejeu++;
    rayon(e, 0);
    const li = $("qsLiveNow");
    if (li) li.innerHTML = `<span>${esc(e.hhmm)}</span> ${esc(AG[e.de].nom)} → ${esc(AG[e.vers].nom)} · ${esc(CONTRAT[e.contrat])}${e.valide ? " <i>✓ validé</i>" : ""}`;
  };

  async function charger() {
    let d;
    try { d = await (await fetch("/api/vitrine", { cache: "no-store" })).json(); } catch { d = { disponible: false }; }
    const statut = $("qsLiveStatus"), age = $("qsLiveAge");
    if (!d || !d.disponible) {
      statut.dataset.s = "off"; statut.textContent = "FLUX EN RACCORDEMENT";
      age.textContent = "Le QG n'a pas encore publié d'état.";
      return;
    }
    const frais = d.age_s < 240;
    statut.dataset.s = frais ? (d.bureau_ouvert ? "live" : "closed") : "off";
    statut.textContent = frais ? (d.bureau_ouvert ? "EN DIRECT" : "QG FERMÉ · REPOS") : "QG HORS LIGNE";
    const quand = new Date(Date.now() - d.age_s * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    age.textContent = frais ? `Synchronisé il y a ${d.age_s} s` : `Dernier état reçu à ${quand} (le PC du QG est éteint la nuit)`;
    scene.classList.toggle("is-stale", !frais);
    let presents = 0;
    Object.entries(AG).forEach(([id, a]) => {
      const t = scene.querySelector(`.qs-agent[data-id="${id}"]`);
      const s = (d.agents && d.agents[id]) || { presence: "absent", livrables_jour: 0 };
      if (s.presence === "present" || s.presence === "action") presents++;
      t.dataset.p = s.presence;
      t.querySelector("em").textContent = ETAT[s.presence] + (s.livrables_jour ? ` · ${s.livrables_jour} livrable(s) validé(s)` : "");
    });
    $("qsLivePresents").textContent = presents;
    $("qsLiveValides").textContent = d.valides_jour;
    $("qsLiveEchanges").textContent = (d.echanges || []).length;
    echanges = (d.echanges || []).filter(e => AG[e.de] && AG[e.vers]);
    const flux = $("qsLiveFeed");
    flux.innerHTML = echanges.slice(-7).reverse().map(e =>
      `<li class="${e.contrat === "rejet" ? "is-rejet" : e.valide ? "is-ok" : ""}"><span>${esc(e.hhmm)}</span>${esc(AG[e.de].nom)} → ${esc(AG[e.vers].nom)}<em>${esc(CONTRAT[e.contrat])}${e.valide ? " ✓" : ""}</em></li>`).join("")
      || `<li class="is-empty">Aucun échange enregistré aujourd'hui pour l'instant.</li>`;
    if (!minuteur && echanges.length && !calme) { rejouer(); minuteur = setInterval(rejouer, 2600); }
  }
  charger();
  setInterval(charger, 30000);
})();
