/* Quantic Sillage — effets communs à toutes les pages (11/12/2026).
   Transition entre pages, curseur néon, onde au clic, titres qui se déchiffrent. */
(() => {
  "use strict";
  if (window.__qsFx) return; window.__qsFx = true;
  // Applications Next.js (Quantic Mail) : ne rien toucher avant la fin de l'hydratation.
  const appNext = !!document.getElementById("__next") || "__next_f" in window;
  if (appNext && document.readyState !== "complete") { addEventListener("load", () => setTimeout(lancer, 1200)); return; }
  lancer();
  function lancer() {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tactile = matchMedia("(pointer: coarse)").matches;
  const doc = document.documentElement;

  /* Rideau de transition : se retire à l'arrivée, se referme avant de quitter la page */
  const rideau = document.createElement("div");
  rideau.className = "qs-fx-curtain";
  rideau.innerHTML = "<i></i><b>QUANTIC SILLAGE // CHARGEMENT</b>";
  document.body.appendChild(rideau);
  setTimeout(() => { if (!rideau.classList.contains("is-closing")) rideau.classList.add("is-done"); }, 900);
  addEventListener("pageshow", e => { if (e.persisted) rideau.classList.remove("is-closing"); });
  if (!calme) {
    document.addEventListener("click", e => {
      const a = e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
      e.preventDefault();
      // Saut hyperespace de S.T.A.R.K. quand il est chargé (qs-stark.js), sinon rideau classique
      if (typeof window.qsWarp === "function") { window.qsWarp(url.href, a.getAttribute("aria-label") || a.textContent); return; }
      rideau.classList.remove("is-done");
      rideau.classList.add("is-closing");
      setTimeout(() => rideau.classList.remove("is-closing"), 3000); // si la navigation n'aboutit pas
      setTimeout(() => { location.href = url.href; }, 420);
    });
  }

  if (calme) return;

  /* Titres qui se déchiffrent à l'apparition (l'accueil le fait déjà lui-même) */
  const GLYPHES = "ABCDEFGHKLMNPRSTUVXZ0123456789#&$%";
  const dechiffrer = (el, duree) => {
    const noeuds = [];
    const parcours = n => n.nodeType === 3 ? noeuds.push([n, n.textContent]) : n.childNodes.forEach(parcours);
    parcours(el);
    const t0 = performance.now();
    const pas = now => {
      const p = Math.min(1, (now - t0) / duree);
      noeuds.forEach(([n, t]) => { n.textContent = t.split("").map((c, i) => c === " " || i / t.length < p ? c : GLYPHES[(Math.random() * GLYPHES.length) | 0]).join(""); });
      if (p < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };
  if (!document.body.classList.contains("qs-home") && !appNext && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { dechiffrer(e.target, 750); io.unobserve(e.target); } }), { threshold: 0.5 });
    document.querySelectorAll("main h1, main h2, h1, section h2").forEach(h => io.observe(h));
  }

  if (tactile) return;

  /* Curseur néon (point + anneau qui suit avec inertie) */
  const point = document.createElement("div"); point.className = "qs-fx-dot";
  const anneau = document.createElement("div"); anneau.className = "qs-fx-ring";
  document.body.append(point, anneau);
  doc.classList.add("qs-fx-cursor");
  let x = innerWidth / 2, y = innerHeight / 2, ax = x, ay = y;
  addEventListener("pointermove", e => { x = e.clientX; y = e.clientY; point.style.transform = `translate(${x}px, ${y}px)`; }, { passive: true });
  const suivre = () => {
    ax += (x - ax) * 0.18; ay += (y - ay) * 0.18;
    anneau.style.transform = `translate(${ax}px, ${ay}px)`;
    requestAnimationFrame(suivre);
  };
  requestAnimationFrame(suivre);
  document.addEventListener("pointerover", e => {
    anneau.classList.toggle("is-hot", !!e.target.closest("a, button, summary, [role=button], input, textarea, select"));
    anneau.classList.toggle("is-nav", !!e.target.closest("header, nav, .qs-prodbar"));
  });

  /* Onde au clic */
  addEventListener("pointerdown", e => {
    const o = document.createElement("div");
    o.className = "qs-fx-wave";
    o.style.left = e.clientX + "px"; o.style.top = e.clientY + "px";
    document.body.appendChild(o);
    setTimeout(() => o.remove(), 700);
  });
  }
})();
