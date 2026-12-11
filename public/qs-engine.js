/* Quantic Sillage — moteur visuel commun (11/12/2026).
   1. Fond WebGL : grille néon infinie + aurores, réagit à la souris, au défilement et aux clics.
   2. Adaptateur sombre universel : passe en sombre toute surface claire, même rendue par une application.
   3. HUD : mesures réelles (heure de Paris, protocole, images/s, défilement, état du QG).
   4. Cartes holographiques en relief, boutons aimantés, déchirures au défilement.
   5. Mode rayons X (touche Q), écran de veille, sons d'interface (désactivés par défaut). */
(() => {
  "use strict";
  if (window.__qsEngine) return; window.__qsEngine = true;
  const doc = document.documentElement;
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tactile = matchMedia("(pointer: coarse)").matches;
  const accueil = document.body.classList.contains("qs-home");
  const appNext = !!document.getElementById("__next") || "__next_f" in window;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privé */ } } };

  const demarrer = () => {
    doc.classList.add("qs-engine");
    if (!accueil) adapter(document.body);
    fond();
    hud();
    if (!tactile && !calme) { relief(); aimants(); }
    if (!calme) { dechirures(); veille(); }
    if (!accueil && !appNext) observer();
  };

  /* =================================================================== 2. ADAPTATEUR SOMBRE */
  const rgba = s => { const m = s && s.match(/[\d.]+/g); return m && m.length >= 3 ? { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] } : null; };
  const lum = c => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  const sat = c => (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255;
  const IGNORE = new Set(["SCRIPT", "STYLE", "LINK", "META", "IMG", "VIDEO", "CANVAS", "IFRAME", "PICTURE", "SOURCE", "NOSCRIPT", "BR", "HR", "PATH", "G", "USE", "CIRCLE", "RECT", "LINE", "POLYLINE", "POLYGON", "ELLIPSE", "DEFS", "STOP", "LINEARGRADIENT", "RADIALGRADIENT", "TEXT", "TSPAN"]);
  const fixe = (el, p, v) => el.style.setProperty(p, v, "important");
  const fondClair = s => {
    if (!s || s === "none" || s.includes("url(")) return false;
    const cs = s.match(/rgba?\([^)]+\)/g); if (!cs) return false;
    let n = 0, clairs = 0;
    cs.forEach(x => { const c = rgba(x); if (!c || c.a < 0.2) return; n++; if (lum(c) > 0.6 && sat(c) < 0.3) clairs++; });
    return n > 0 && clairs / n >= 0.5;
  };
  function adapter(racine) {
    const W = innerWidth;
    const liste = racine.nodeType === 1 ? [racine, ...racine.querySelectorAll("*")] : [];
    for (const el of liste) {
      if (IGNORE.has(el.tagName.toUpperCase()) || el.closest("[data-qs-ui]") || el.dataset.qsVu) continue;
      el.dataset.qsVu = "1";
      const cs = getComputedStyle(el);
      const bg = rgba(cs.backgroundColor);
      let rendu = false;
      if (bg && bg.a > 0.15 && lum(bg) > 0.55 && sat(bg) < 0.28) {
        const large = el.getBoundingClientRect().width >= W * 0.92;
        fixe(el, "background-color", large ? "transparent" : "rgba(10, 17, 38, .84)");
        if (!large && parseFloat(cs.borderTopWidth) === 0 && parseFloat(cs.borderLeftWidth) === 0) fixe(el, "box-shadow", "inset 0 0 0 1px rgba(33, 215, 255, .16)");
        rendu = true;
      }
      if (fondClair(cs.backgroundImage) && cs.backgroundClip !== "text" && cs.webkitBackgroundClip !== "text") {
        fixe(el, "background-image", "none");
        if (!rendu && !(bg && bg.a > 0.15)) fixe(el, "background-color", el.getBoundingClientRect().width >= W * 0.92 ? "transparent" : "rgba(10, 17, 38, .84)");
      }
      const bd = rgba(cs.borderTopColor);
      if (bd && parseFloat(cs.borderTopWidth) > 0 && lum(bd) > 0.7 && sat(bd) < 0.3) fixe(el, "border-color", "rgba(33, 215, 255, .2)");
      if (cs.boxShadow && cs.boxShadow !== "none" && /rgba\((1[0-9]|[0-9]|2[0-9]|3[0-9]), ?\d+, ?\d+, ?0?\.\d+\)/.test(cs.boxShadow)) { /* ombres sombres : inutiles sur fond noir */ fixe(el, "box-shadow", rendu ? "inset 0 0 0 1px rgba(33, 215, 255, .16)" : "none"); }
      // Texte sombre → clair, sauf s'il est posé sur un aplat d'accent (bouton cyan, badge coloré)
      const tx = rgba(cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color && rgba(cs.webkitTextFillColor)?.a ? cs.webkitTextFillColor : cs.color);
      if (tx && tx.a > 0.2 && lum(tx) < 0.5) {
        let p = el, support = null;
        while (p && p !== document.documentElement) { const c = rgba(getComputedStyle(p).backgroundColor); if (c && c.a > 0.5) { support = c; break; } p = p.parentElement; }
        const surAccent = support && lum(support) > 0.45 && sat(support) >= 0.28;
        if (!surAccent) {
          const titre = /^H[1-3]$/.test(el.tagName);
          const lien = el.tagName === "A";
          const v = titre ? "#ffffff" : lien ? "#21d7ff" : (lum(tx) < 0.25 ? "#e6eeff" : "#a9bcdd");
          fixe(el, "color", v);
          if (cs.webkitTextFillColor && rgba(cs.webkitTextFillColor)?.a) fixe(el, "-webkit-text-fill-color", v);
        }
      }
      if ((cs.backgroundClip === "text" || cs.webkitBackgroundClip === "text") && cs.backgroundImage !== "none") {
        const cols = (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(rgba).filter(Boolean);
        if (cols.length && cols.reduce((s, c) => s + lum(c), 0) / cols.length < 0.45) fixe(el, "background-image", "linear-gradient(90deg, #21d7ff, #ffffff 55%, #ff2a3d)");
      }
    }
  }
  function observer() {
    let attente = new Set(), t = null;
    new MutationObserver(ms => {
      ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !n.closest("[data-qs-ui]")) attente.add(n); }));
      if (attente.size && !t) t = setTimeout(() => { const l = [...attente]; attente = new Set(); t = null; l.forEach(n => n.isConnected && adapter(n)); }, 120);
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* =================================================================== 1. FOND WEBGL */
  const etat = { mx: 0.5, my: 0.5, tmx: 0.5, tmy: 0.5, vit: 0, scroll: 0, pulse: 9, px: 0.5, py: 0.5, xray: 0, txray: 0, fps: 0 };
  function fond() {
    const cv = document.createElement("canvas");
    cv.className = "qs-gl"; cv.dataset.qsUi = "1"; cv.setAttribute("aria-hidden", "true");
    document.body.prepend(cv);
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) { cv.remove(); doc.classList.add("qs-nogl"); return; }
    const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const FS = `precision highp float;
uniform vec2 uR;uniform float uT,uV,uS,uP,uX;uniform vec2 uM,uPP;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float grille(vec2 uv,float hz,float tl,float t){
  vec2 p=uv;p.y-=hz;p.x+=p.y*tl;
  float s=sign(p.y);float d=.32/max(abs(p.y),.004);
  vec2 g=vec2(p.x*d,d+t*3.2);
  vec2 gl=abs(fract(g)-.5);float ln=min(gl.x,gl.y);
  float w=min(.45,.016*d);
  float v=smoothstep(w*2.2,w*.6,ln)*exp(-d*.07);
  float col=floor(g.x);
  float pulse=smoothstep(.965,1.,fract(g.y*.07-uT*.35+h(vec2(col,s))))*step(gl.x,w+.02);
  v+=pulse*2.2*exp(-d*.05);
  return v*(s<0.?1.:.22)*smoothstep(.0,.9,d);
}
void main(){
  vec2 fc=gl_FragCoord.xy;vec2 uv=(fc-.5*uR)/uR.y;
  vec2 pp=(uPP*uR-.5*uR)/uR.y;float dd=length(uv-pp);
  float wave=exp(-pow((dd-uP)*14.,2.))*(1.-clamp(uP/1.6,0.,1.));
  uv+=normalize(uv-pp+1e-4)*wave*.035;
  float hz=.06+(uM.y-.5)*.16;float tl=(uM.x-.5)*.5;float t=uT*.22+uS*.0009;
  float ab=.0015+uV*.018+wave*.03;
  vec3 c=vec3(.004,.007,.018);
  float gr=grille(uv+vec2(ab,0.),hz,tl,t),gg=grille(uv,hz,tl,t),gb=grille(uv-vec2(ab,0.),hz,tl,t);
  vec3 neon=mix(vec3(.13,.84,1.),vec3(1.,.16,.24),uX);
  c+=vec3(gr*neon.r,gg*neon.g,gb*neon.b)*.42;
  float yy=uv.y-hz;
  float a1=fbm(vec2(uv.x*1.3+uT*.025,yy*2.6-uT*.04));
  float a2=fbm(vec2(uv.x*2.1-uT*.03+4.,yy*3.4+uT*.02));
  float band=smoothstep(.75,0.,abs(yy-.18));
  c+=mix(vec3(.02,.35,.55),vec3(.5,.04,.09),uX)*pow(a1,3.)*band*1.1;
  c+=mix(vec3(.45,.03,.08),vec3(.02,.35,.55),uX)*pow(a2,5.)*band*.9;
  c+=neon*exp(-abs(yy)*38.)*.4;
  vec2 st=floor(fc/2.);float sr=h(st);c+=vec3(.7,.9,1.)*step(.9985,sr)*step(0.,yy)*(.5+.5*sin(uT*3.+sr*90.));
  c+=neon*wave*.5;
  c*=smoothstep(1.45,.25,length(uv*vec2(.9,1.1)));
  c+=(h(fc+fract(uT)*91.)-.5)*.03;
  gl_FragColor=vec4(c,1.);
}`;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("lien");
    } catch (e) { cv.remove(); doc.classList.add("qs-nogl"); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ["uR", "uT", "uV", "uS", "uP", "uX", "uM", "uPP"].forEach(k => U[k] = gl.getUniformLocation(prog, k));
    let echelle = tactile ? 0.38 : 0.55;
    const taille = () => {
      cv.width = Math.max(2, Math.round(innerWidth * echelle)); cv.height = Math.max(2, Math.round(innerHeight * echelle));
      gl.viewport(0, 0, cv.width, cv.height);
    };
    taille(); addEventListener("resize", taille);
    addEventListener("pointermove", e => { etat.tmx = e.clientX / innerWidth; etat.tmy = 1 - e.clientY / innerHeight; }, { passive: true });
    addEventListener("pointerdown", e => { etat.pulse = 0; etat.px = e.clientX / innerWidth; etat.py = 1 - e.clientY / innerHeight; son("clic"); });
    let dernierY = scrollY;
    addEventListener("scroll", () => { const d = Math.abs(scrollY - dernierY); dernierY = scrollY; etat.vit = Math.min(1, etat.vit + d / 900); }, { passive: true });
    const t0 = performance.now(); let avant = t0, cumul = 0, images = 0, actif = true;
    document.addEventListener("visibilitychange", () => { actif = !document.hidden; if (actif) requestAnimationFrame(rendu); });
    function rendu(now) {
      if (!actif) return;
      const dt = Math.min(0.05, (now - avant) / 1000); avant = now;
      images++; cumul += dt; if (cumul >= 0.5) { etat.fps = Math.round(images / cumul); images = 0; cumul = 0;
        if (etat.fps < 35 && echelle > 0.3) { echelle -= 0.08; taille(); } }
      etat.mx += (etat.tmx - etat.mx) * 0.05; etat.my += (etat.tmy - etat.my) * 0.05;
      etat.vit *= 0.93; etat.pulse += dt * 1.1; etat.xray += (etat.txray - etat.xray) * 0.08;
      etat.scroll = scrollY;
      gl.uniform2f(U.uR, cv.width, cv.height); gl.uniform1f(U.uT, calme ? 10 : (now - t0) / 1000);
      gl.uniform1f(U.uV, etat.vit); gl.uniform1f(U.uS, etat.scroll); gl.uniform1f(U.uP, etat.pulse); gl.uniform1f(U.uX, etat.xray);
      gl.uniform2f(U.uM, etat.mx, etat.my); gl.uniform2f(U.uPP, etat.px, etat.py);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Déformation de la page selon la vitesse de défilement (désorientant, borné à 2,2°)
      if (cibleSkew) cibleSkew.style.transform = etat.vit > 0.02 ? `skewY(${(etat.vit * 2.2 * Math.sign(scrollY - (window.__qsPrevY || scrollY) || 1)).toFixed(2)}deg)` : "";
      window.__qsPrevY = scrollY;
      if (!calme) requestAnimationFrame(rendu);
    }
    requestAnimationFrame(rendu);
  }
  // La déformation ne s'applique qu'à un <main> sans élément fixe à l'intérieur (sinon ils sauteraient).
  let cibleSkew = null;
  if (!calme && !tactile) {
    const m = document.querySelector("main");
    if (m && ![...m.querySelectorAll("*")].slice(0, 4000).some(e => getComputedStyle(e).position === "fixed")) { cibleSkew = m; m.classList.add("qs-skew"); }
  }

  /* =================================================================== 3. HUD */
  let sonActif = store.get("qs-son") === "1", audio = null;
  function son(type) {
    if (!sonActif) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = type === "clic" ? "square" : "sine";
      o.frequency.setValueAtTime(type === "clic" ? 420 : 1900, t);
      o.frequency.exponentialRampToValueAtTime(type === "clic" ? 90 : 2600, t + (type === "clic" ? 0.12 : 0.04));
      g.gain.setValueAtTime(type === "clic" ? 0.05 : 0.018, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.15);
    } catch { /* audio indisponible */ }
  }
  function hud() {
    const h = document.createElement("div");
    h.className = "qs-hud"; h.dataset.qsUi = "1";
    const https = location.protocol === "https:";
    h.innerHTML = `
      <i class="qs-hud-c tl"></i><i class="qs-hud-c tr"></i><i class="qs-hud-c bl"></i><i class="qs-hud-c br"></i>
      <div class="qs-hud-prog"><i></i></div>
      <div class="qs-hud-bl">
        <b>QS//NOYAU-2026</b><span>BOULOGNE-BILLANCOURT · 48.84N 2.24E</span>
        <span><em class="${https ? "ok" : ""}">${https ? "HTTPS ✓" : "HTTP LOCAL"}</em> · <em id="qsHudH">--:--:--</em> PARIS</span>
      </div>
      <div class="qs-hud-br">
        <span><em id="qsHudF">--</em> IMG/S · <em id="qsHudS">0</em> %</span>
        <span id="qsHudQ" class="qs-hud-q">QG …</span>
        <div class="qs-hud-btns">
          <button type="button" id="qsHudX" title="Mode rayons X (touche Q)">RAYONS X · Q</button>
          <button type="button" id="qsHudA" title="Sons d'interface">SON · ${sonActif ? "ON" : "OFF"}</button>
        </div>
      </div>`;
    document.body.appendChild(h);
    const $ = id => document.getElementById(id);
    const heure = () => { $("qsHudH").textContent = new Date().toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }); };
    heure(); setInterval(heure, 1000);
    setInterval(() => { $("qsHudF").textContent = etat.fps || "--"; }, 500);
    const prog = h.querySelector(".qs-hud-prog i");
    const defil = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.round(scrollY / max * 100) : 0;
      $("qsHudS").textContent = p; prog.style.transform = `scaleY(${p / 100})`;
    };
    defil(); addEventListener("scroll", defil, { passive: true });
    const qg = async () => {
      try {
        const d = await (await fetch("/api/vitrine", { cache: "no-store" })).json();
        const el = $("qsHudQ");
        if (!d.disponible) { el.textContent = "QG · FLUX EN RACCORDEMENT"; el.dataset.s = "off"; return; }
        const frais = d.age_s < 240;
        el.dataset.s = frais ? (d.bureau_ouvert ? "live" : "closed") : "off";
        el.innerHTML = frais ? (d.bureau_ouvert ? "● QG EN DIRECT" : "● QG FERMÉ") + ` · ${d.valides_jour} LIVRABLE(S) VALIDÉ(S)` : "● QG HORS LIGNE";
      } catch { $("qsHudQ").textContent = "QG · NON JOIGNABLE"; }
    };
    qg(); setInterval(qg, 60000);
    const xray = () => { doc.classList.toggle("qs-xray"); etat.txray = doc.classList.contains("qs-xray") ? 1 : 0; son("clic"); };
    $("qsHudX").addEventListener("click", xray);
    addEventListener("keydown", e => { if ((e.key === "q" || e.key === "Q") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "") && !document.activeElement?.isContentEditable) xray(); });
    $("qsHudA").addEventListener("click", () => { sonActif = !sonActif; store.set("qs-son", sonActif ? "1" : "0"); $("qsHudA").textContent = "SON · " + (sonActif ? "ON" : "OFF"); son("survol"); });
    document.addEventListener("pointerover", e => { if (e.target.closest && e.target.closest("a, button") && !e.target.closest("[data-qs-ui]")) son("survol"); });
  }

  /* =================================================================== 4. RELIEF HOLOGRAPHIQUE + AIMANTS */
  const CARTES = ".qs-card, .qs-price-card, .qs-node-card, .sm-card, .sm-step, .qs-agent, .qh-card, .qh-shift-card, .qh-stat, .pricing-card, .pricing-step, .q-download-card, .q-service, .q-card, .qs-principle, [class*='card']:not(body):not(html):not(main):not(section)";
  function relief() {
    const prets = new WeakSet();
    const armer = el => {
      if (prets.has(el) || el.closest("[data-qs-ui]")) return;
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.width > 760 || r.height < 80 || r.height > 1000) return;
      prets.add(el);
      el.classList.add("qs-holo");
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      const sh = document.createElement("span"); sh.className = "qs-sheen"; sh.dataset.qsUi = "1"; el.appendChild(sh);
      el.addEventListener("pointermove", e => {
        const b = el.getBoundingClientRect(); const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        el.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 9).toFixed(2)}deg) rotateY(${((x - 0.5) * 11).toFixed(2)}deg) translateZ(0)`;
        el.style.setProperty("--hx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--hy", (y * 100).toFixed(1) + "%");
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    };
    const tout = () => document.querySelectorAll(CARTES).forEach(armer);
    tout(); setTimeout(tout, 1500); setTimeout(tout, 4000);
  }
  function aimants() {
    document.addEventListener("pointermove", e => {
      // Pas d'aimant dans l'en-tête : les boutons voisins se chevauchaient sous la souris.
      const c = e.target.closest && e.target.closest(".qs-btn, .sm-btn, .qh-btn, .pricing-button, .q-button, .q-download-action");
      const b = c && !c.closest("header, nav") ? c : null;
      document.querySelectorAll(".qs-magnet").forEach(x => { if (x !== b) { x.classList.remove("qs-magnet"); x.style.translate = ""; } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.classList.add("qs-magnet");
      b.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`;
    }, { passive: true });
  }

  /* =================================================================== 5. DÉCHIRURES, VEILLE */
  function dechirures() {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("qs-tear"); son("survol");
      setTimeout(() => e.target.classList.remove("qs-tear"), 650);
      io.unobserve(e.target);
    }), { threshold: 0.18 });
    document.querySelectorAll("main > section, main section > div > h2, body > section").forEach((s, i) => { if (i > 0) io.observe(s); });
  }
  function veille() {
    const PHRASES = ["Le nouveau monde d'Internet.", "Votre identité vit sur votre appareil.", "Connexion sans mot de passe.", "Un profil éphémère à chaque session.", "Conçu en France. Souverain par nature."];
    let minuteur = null, ecran = null, rot = null;
    const fermer = () => { if (ecran) { ecran.classList.add("is-out"); const e = ecran; ecran = null; clearInterval(rot); setTimeout(() => e.remove(), 500); } armer(); };
    const ouvrir = () => {
      ecran = document.createElement("div"); ecran.className = "qs-idle"; ecran.dataset.qsUi = "1";
      ecran.innerHTML = `<img src="/assets/brand-2026/quantic-sillage-mark.svg?v=20260919.9" alt="" width="92" height="92"><p></p><small>Bougez la souris pour revenir</small>`;
      document.body.appendChild(ecran);
      let i = 0; const p = ecran.querySelector("p");
      const tour = () => { p.textContent = PHRASES[i++ % PHRASES.length]; p.classList.remove("in"); void p.offsetWidth; p.classList.add("in"); };
      tour(); rot = setInterval(tour, 3200);
      etat.vit = 1;
    };
    // Pas d'écran de veille pendant que S.T.A.R.K. parle ou fait la visite
    const armer = () => { clearTimeout(minuteur); minuteur = setTimeout(() => (doc.classList.contains("qs-stark-visite") || doc.classList.contains("qs-stark-parle")) ? armer() : ouvrir(), 45000); };
    ["pointermove", "keydown", "scroll", "touchstart", "wheel"].forEach(ev => addEventListener(ev, () => { if (ecran) fermer(); else armer(); }, { passive: true }));
    armer();
  }

  // Les applications Next.js (Quantic Mail) : attendre la fin de l'hydratation avant de toucher au DOM.
  if (appNext) addEventListener("load", () => setTimeout(demarrer, 1500));
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
