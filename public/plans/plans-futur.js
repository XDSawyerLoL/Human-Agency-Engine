/* Offres pro : configurateur d'accès, constellation de l'équipe, protocole, cartes, terminal.
   Seuls les tarifs de référence publiés sur cette page sont utilisés. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const range = $("qpSize");
  if (!range) return;
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fr = n => Math.round(n).toLocaleString("fr-FR");

  const OFFRES = {
    pro: { nom: "Pro", prix: 249, depuis: false, mise: "Mise en service : à partir de 990 € HT, selon le projet.", miseCourt: "à partir de 990 € HT", cta: "Discuter de l'offre Pro", href: "/contact/?offre=pro", borne: "3 MAX" },
    business: { nom: "Business", prix: 990, depuis: false, mise: "Déploiement initial : à partir de 3 900 € HT, selon le projet.", miseCourt: "à partir de 3 900 € HT", cta: "Parler de mon équipe", href: "/contact/?offre=business", borne: "15 MAX" },
    enterprise: { nom: "Enterprise", prix: 4900, depuis: true, mise: "Au-delà de 15 utilisateurs : accompagnement sur mesure, frais de déploiement sur devis.", miseCourt: "sur devis", cta: "Présenter mon projet", href: "/contact/?offre=enterprise", borne: "SUR MESURE" }
  };
  const palier = n => (n <= 3 ? "pro" : n <= 15 ? "business" : "enterprise");

  /* ------------------------------------------------ CONFIGURATEUR */
  const consoleEl = $("qpConsole"), out = $("qpSizeOut"), unite = $("qpSizeUnit"), taille = out.parentElement;
  const prixEl = $("qpPrice"), depuisEl = $("qpPriceFrom"), nomEl = $("qpTierName"), miseEl = $("qpSetup"), cta = $("qpCta"), cta2 = $("qpCta2");
  const cartes = [...document.querySelectorAll(".qp-card[data-tier]")];
  let palierCourant = null, prixAffiche = 990, anim = 0;

  function animerPrix(cible) {
    cancelAnimationFrame(anim);
    const de = prixAffiche, t0 = performance.now(), d = calme ? 1 : 520;
    const pas = t => {
      const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3);
      prixAffiche = de + (cible - de) * e;
      prixEl.textContent = fr(prixAffiche) + " €";
      if (k < 1) anim = requestAnimationFrame(pas);
    };
    anim = requestAnimationFrame(pas);
  }

  function maj(depuisUtilisateur) {
    const n = +range.value, p = palier(n), o = OFFRES[p];
    out.textContent = n >= 40 ? "40+" : String(n);
    unite.textContent = n === 1 ? "utilisateur" : "utilisateurs";
    if (depuisUtilisateur) { taille.classList.remove("is-pulse"); void taille.offsetWidth; taille.classList.add("is-pulse"); }
    reseau.cible(Math.min(n, 40) + (n >= 40 ? 8 : 0), p);
    if (p === palierCourant) return;
    palierCourant = p;
    consoleEl.dataset.tier = p;
    nomEl.textContent = o.nom;
    depuisEl.textContent = o.depuis ? "à partir de" : "";
    miseEl.textContent = o.mise;
    cta.firstChild.textContent = o.cta + " ";
    cta.href = o.href;
    if (cta2) cta2.href = o.href.replace(/offre=\w+/, "offre=" + p);
    cartes.forEach(c => c.classList.toggle("is-match", c.dataset.tier === p));
    animerPrix(o.prix);
    if (depuisUtilisateur) reseau.onde(p);
    terminal.relancer();
  }
  range.addEventListener("input", () => maj(true));

  /* ------------------------------------------------ CONSTELLATION DE L'ÉQUIPE (pair à pair, sans serveur central) */
  const reseau = (() => {
    const cv = $("qpNet"), ctx = cv && cv.getContext("2d");
    const vide = { cible() {}, onde() {}, start() {}, relancer() {} };
    if (!ctx) return vide;
    let W = 0, H = 0, DPR = 1, cx = 0, cy = 0, R = 200, Rcible = 200, visible = true, ay = 0, mx = 0, my = 0;
    let noeuds = [], paquets = [], ondes = [], p = "business", n = 8;
    const SURF = [];
    { const M = innerWidth < 700 ? 520 : 1100;
      for (let i = 0; i < M; i++) { const y = 1 - (i + .5) / M * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963; SURF.push([Math.cos(th) * r, y, Math.sin(th) * r]); } }
    const fib = (i, N) => {
      const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      return [Math.cos(th) * r, y, Math.sin(th) * r];
    };
    function placer() {
      const N = noeuds.length;
      noeuds.forEach((nd, i) => { nd.t = fib(i, N); });
    }
    function cible(N, pal) {
      n = N; p = pal;
      while (noeuds.length < N) {
        noeuds.push({ x: 0, y: 0, z: 0, t: [0, 0, 0], a: 0, vie: 1, id: noeuds.length + 1, flash: 1 });
      }
      noeuds.forEach((nd, i) => { if (i < N && !nd.vie) nd.flash = 1; nd.vie = i < N ? 1 : 0; });
      const actifs = noeuds.filter(x => x.vie);
      actifs.forEach((nd, i) => { nd.t = fib(i, actifs.length); });
      dimensionner();
    }
    function onde(pal) { ondes.push({ r: 0, a: 1, rouge: pal === "enterprise" }); }
    const copie = document.querySelector(".qp-hero-copy");
    function dimensionner() {
      const b = copie.getBoundingClientRect(), h = cv.getBoundingClientRect(), large = W > 980;
      cx = large ? W * .76 : W * .5;
      cy = b.top - h.top + b.height / 2;
      const base = large ? Math.min(W * .2, b.height * .7) : Math.min(W * .42, b.height * .5);
      Rcible = base * (p === "pro" ? .78 : p === "business" ? .92 : 1.08);
    }
    function resize() {
      DPR = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * DPR; cv.height = H * DPR;
      dimensionner();
    }
    new ResizeObserver(resize).observe(cv);
    addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) boucle(); }, { threshold: 0 }).observe(cv);

    let enCours = false;
    function boucle() { if (!enCours) { enCours = true; requestAnimationFrame(image); } }
    function image(t) {
      enCours = false;
      if (!visible || document.hidden) return;
      dessiner(t || 0);
      if (!calme) boucle();
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) boucle(); });

    function proj(x, y, z) {
      const ax = .38 + my * .5, cyR = Math.cos(ay + mx * .8), syR = Math.sin(ay + mx * .8), cxR = Math.cos(ax), sxR = Math.sin(ax);
      let X = x * cyR + z * syR, Z = -x * syR + z * cyR;
      let Y = y * cxR - Z * sxR; Z = y * sxR + Z * cxR;
      const f = 1100 / (1100 + Z * R);
      return [cx + X * R * f, cy + Y * R * f * .9, f, Z];
    }
    function dessiner(t) {
      ay += .0021; R += (Rcible - R) * .06;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const rouge = p === "enterprise";
      // disque sombre + atmosphère : détache le globe de la grille de fond
      { const g = ctx.createRadialGradient(cx, cy, R * .2, cx, cy, R * 1.25);
        g.addColorStop(0, "rgba(3,6,16,.92)"); g.addColorStop(.78, "rgba(3,6,16,.78)");
        g.addColorStop(.83, rouge ? "rgba(255,42,61,.22)" : "rgba(33,215,255,.22)"); g.addColorStop(1, "rgba(3,6,16,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 6.283); ctx.fill(); }
      ctx.globalCompositeOperation = "lighter";
      // surface pointillée
      for (let i = 0; i < SURF.length; i++) {
        const [x, y, z] = SURF[i], q = proj(x, y, z), av = q[3] < 0;
        const a = av ? .5 : .1;
        ctx.fillStyle = rouge && i % 7 === 0 ? `rgba(255,90,105,${a})` : `rgba(120,225,255,${a})`;
        const s = av ? 1.6 : 1.1; ctx.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
      }
      // périmètre
      ctx.save();
      ctx.translate(cx, cy); ctx.scale(1, .34);
      ctx.setLineDash([3, 9]); ctx.lineDashOffset = -t * .02;
      ctx.strokeStyle = rouge ? "rgba(255,42,61,.55)" : "rgba(33,215,255,.45)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.32, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]); ctx.strokeStyle = rouge ? "rgba(255,42,61,.18)" : "rgba(33,215,255,.14)";
      ctx.beginPath(); ctx.arc(0, 0, R * 1.42, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.font = "700 10px Consolas, monospace"; ctx.fillStyle = rouge ? "rgba(255,90,105,.9)" : "rgba(33,215,255,.85)";
      const lib = "PÉRIMÈTRE · " + OFFRES[p].nom.toUpperCase() + " · " + OFFRES[p].borne;
      if (W > 980) ctx.fillText(lib, cx - ctx.measureText(lib).width / 2, cy + R * 1.42 * .34 + 22);
      // globe filaire : le « nouveau monde » sur lequel se place l'équipe
      ctx.lineWidth = 1;
      const fil = (pts, a) => {
        ctx.beginPath();
        pts.forEach(([x, y, z], k) => { const q = proj(x, y, z); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
        ctx.strokeStyle = rouge ? `rgba(255,90,105,${a})` : `rgba(33,215,255,${a})`; ctx.stroke();
      };
      for (let m = 0; m < 12; m++) {
        const ph = m / 12 * Math.PI, pts = [];
        for (let k = 0; k <= 40; k++) { const th = k / 40 * Math.PI * 2; pts.push([Math.cos(th) * Math.cos(ph), Math.sin(th), Math.cos(th) * Math.sin(ph)]); }
        fil(pts, .1);
      }
      for (let l = -3; l <= 3; l++) {
        const y = l / 4, r = Math.sqrt(1 - y * y), pts = [];
        for (let k = 0; k <= 48; k++) { const th = k / 48 * Math.PI * 2; pts.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
        fil(pts, l === 0 ? .3 : .1);
      }
      // balayage : un anneau lumineux parcourt le globe
      { const y = Math.sin(t * .0007), r = Math.sqrt(Math.max(0, 1 - y * y)), pts = [];
        for (let k = 0; k <= 48; k++) { const th = k / 48 * Math.PI * 2; pts.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
        ctx.lineWidth = 2; fil(pts, .45); ctx.lineWidth = 1; }
      // nœuds
      const P = noeuds.map(nd => {
        nd.a += ((nd.vie ? 1 : 0) - nd.a) * .08;
        nd.x += (nd.t[0] - nd.x) * .07; nd.y += (nd.t[1] - nd.y) * .07; nd.z += (nd.t[2] - nd.z) * .07;
        nd.flash *= .95;
        return proj(nd.x, nd.y, nd.z);
      });
      // liens pair à pair
      const N = noeuds.length;
      ctx.lineWidth = 1;
      for (let i = 0; i < N; i++) {
        if (noeuds[i].a < .02) continue;
        for (const k of [1, 3, 8]) {
          const j = i + k; if (j >= N || noeuds[j].a < .02) continue;
          const a = Math.min(noeuds[i].a, noeuds[j].a) * .2 * Math.min(P[i][2], P[j][2]);
          const rg = rouge && (i + j) % 5 === 0;
          ctx.strokeStyle = rg ? `rgba(255,42,61,${a * 1.4})` : `rgba(33,215,255,${a})`;
          ctx.beginPath(); ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); ctx.stroke();
        }
      }
      // paquets échangés directement entre pairs
      if (!calme && Math.random() < .06 + n * .006) {
        const i = (Math.random() * N) | 0, k = [1, 3, 8][(Math.random() * 3) | 0], j = i + k;
        if (j < N && noeuds[i].a > .5 && noeuds[j].a > .5) paquets.push({ a: i, b: j, s: 0, v: .012 + Math.random() * .02 });
      }
      paquets = paquets.filter(q => (q.s += q.v) < 1);
      for (const q of paquets) {
        const A = P[q.a], B = P[q.b];
        const x = A[0] + (B[0] - A[0]) * q.s, y = A[1] + (B[1] - A[1]) * q.s;
        const x2 = A[0] + (B[0] - A[0]) * Math.max(0, q.s - .12), y2 = A[1] + (B[1] - A[1]) * Math.max(0, q.s - .12);
        const g = ctx.createLinearGradient(x2, y2, x, y);
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(220,250,255,.95)");
        ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
      }
      // points
      for (let i = 0; i < N; i++) {
        const nd = noeuds[i]; if (nd.a < .02) continue;
        const [x, y, f] = P[i], a = nd.a * Math.min(1, f * f);
        const rg = rouge && i % 6 === 5;
        const c = rg ? "255,42,61" : "33,215,255";
        const s = (2.2 + 2.6 * f) * (1 + nd.flash * 2.5);
        ctx.fillStyle = `rgba(${c},${.12 * a})`; ctx.beginPath(); ctx.arc(x, y, s * 4, 0, 6.283); ctx.fill();
        ctx.fillStyle = `rgba(${c},${.9 * a})`; ctx.beginPath(); ctx.arc(x, y, s, 0, 6.283); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(x, y, s * .4, 0, 6.283); ctx.fill();
        if (f > 1.02 && a > .6) {
          ctx.fillStyle = `rgba(152,174,212,${(f - 1) * 6 * a})`;
          ctx.fillText("U" + String(i + 1).padStart(2, "0"), x + 9, y - 7);
        }
      }
      // ondes de changement de formule
      ondes = ondes.filter(o => (o.a *= .955) > .02);
      for (const o of ondes) {
        o.r += 14;
        ctx.strokeStyle = o.rouge ? `rgba(255,42,61,${o.a})` : `rgba(33,215,255,${o.a})`; ctx.lineWidth = 2;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, .55); ctx.beginPath(); ctx.arc(0, 0, o.r, 0, 6.283); ctx.restore(); ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    }
    return { cible, onde, relancer: boucle, start() { resize(); boucle(); } };
  })();

  /* ------------------------------------------------ PROTOCOLE : le rail s'allume au défilement */
  const track = $("qpTrack"), etapes = track ? [...track.querySelectorAll(".qp-step")] : [];
  function rail() {
    if (!track) return;
    const r = track.getBoundingClientRect(), vh = innerHeight;
    const k = Math.max(0, Math.min(1, (vh * .82 - r.top) / (r.height + vh * .25)));
    track.style.setProperty("--prog", k.toFixed(3));
    etapes.forEach((e, i) => e.classList.toggle("is-on", k >= i / etapes.length + .04 || (innerWidth <= 980 && e.getBoundingClientRect().top < vh * .8)));
  }
  addEventListener("scroll", rail, { passive: true }); addEventListener("resize", rail);

  /* ------------------------------------------------ CARTES : compteurs */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; io.unobserve(e.target);
      const el = e.target, fin = +el.dataset.count, t0 = performance.now(), d = calme ? 1 : 1100;
      const pas = t => { const k = Math.min(1, (t - t0) / d); el.textContent = fr(fin * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(pas); };
      requestAnimationFrame(pas);
    }), { threshold: .6 });
    document.querySelectorAll(".qp-amount strong[data-count]").forEach(el => io.observe(el));
  }

  /* ------------------------------------------------ TERMINAL : récapitulatif de la sélection */
  const terminal = (() => {
    const pre = $("qpTerm");
    if (!pre) return { relancer() {} };
    let jeton = 0, vu = false;
    const lignes = () => {
      const n = +range.value, p = palier(n), o = OFFRES[p];
      const eq = (n >= 40 ? "40+" : n) + (n === 1 ? " utilisateur" : " utilisateurs");
      const prix = (o.depuis ? "à partir de " : "") + fr(o.prix) + " € HT / mois";
      return [
        ["> QS//ACCÈS ENTREPRISE · brouillon de demande", null],
        ["> équipe ............ " + eq, "> équipe ............ <b>" + eq + "</b>"],
        ["> formule de réf. ... " + o.nom + " · " + prix, "> formule de réf. ... <b>" + o.nom + "</b> · " + prix],
        ["> mise en place ..... " + o.miseCourt, null],
        ["> étape suivante .... échange de cadrage", null],
        ["> statut ............ en attente de votre message", "> statut ............ <em>en attente de votre message</em>"]
      ];
    };
    async function taper() {
      const moi = ++jeton, L = lignes();
      pre.innerHTML = "";
      for (const [txt, html] of L) {
        const ligne = document.createElement("div"); pre.appendChild(ligne);
        if (calme) { ligne.innerHTML = html || txt; continue; }
        for (let i = 1; i <= txt.length; i += 2) {
          if (moi !== jeton) return;
          ligne.textContent = txt.slice(0, i);
          await new Promise(r => setTimeout(r, 12));
        }
        if (html) ligne.innerHTML = html; else ligne.textContent = txt;
        await new Promise(r => setTimeout(r, 90));
      }
      const c = document.createElement("span"); c.className = "qp-caret"; pre.lastChild.append(" ", c);
    }
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { if (es[0].isIntersecting && !vu) { vu = true; taper(); } }, { threshold: .4 }).observe(pre);
    return { relancer() { if (vu) taper(); } };
  })();

  reseau.start();
  maj(false);
  rail();
})();
