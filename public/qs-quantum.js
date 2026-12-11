/* Quantic Sillage — cœur quantique du haut de l'accueil (11/12/2026).
   Visualisation artistique (pas une simulation physique) : un nuage d'électron de ~10 000 particules
   qui passe d'une orbitale à l'autre, des anneaux parcourus d'électrons, et un « effondrement » au clic. */
(() => {
  "use strict";
  const cv = document.getElementById("qsQuantum");
  if (!cv) return;
  const gl = cv.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { cv.closest(".qs-quantum-stage")?.classList.add("is-fallback"); return; }
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = matchMedia("(max-width: 820px)").matches;
  const NUAGE = mobile ? 5000 : 11000, ANNEAU = 420, NB_ANNEAUX = 3;

  const VS = `
attribute vec4 aS;
uniform float uT,uA,uB,uMix,uCol,uScale,uAsp,uDpr;
uniform vec2 uRot;uniform vec3 uCP;
varying float vB;varying vec3 vC;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float amp(float s,vec3 d){
  float ct=d.z,st=length(d.xy),ph=atan(d.y,d.x);
  if(s<.5)return .8;
  if(s<1.5)return abs(ct);
  if(s<2.5)return abs(st*st*sin(2.*ph));
  if(s<3.5)return abs(3.*ct*ct-1.)*.5;
  return abs(ct*(5.*ct*ct-3.))*.5;
}
vec3 nuage(float s,vec3 r){
  float th=acos(1.-2.*r.x),ph=6.28318*r.y;
  vec3 d=vec3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th));
  float a=amp(s,d);
  return d*pow(r.z,.6)*(.1+1.05*pow(a,1.15));
}
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
void main(){
  vec3 p;float b;vec3 col;float taille;
  float k=smoothstep(0.,1.,uMix);
  if(aS.w<.5){
    p=mix(nuage(uA,aS.xyz),nuage(uB,aS.xyz),k);
    float f=floor(uT*14.);
    p+=(vec3(h(aS.xy+f),h(aS.yz+f*1.3),h(aS.zx-f))-.5)*.03;
    p*=1.+.05*sin(uT*1.7+aS.z*9.);
    float flick=step(.18,h(aS.xy*7.+floor(uT*9.+aS.z*5.)));
    b=(.4+.6*flick)*(1.-.5*length(p))*.85;
    float centre=1.-smoothstep(0.,.45,length(p));
    col=mix(vec3(.13,.84,1.),vec3(.85,.97,1.),centre);
    if(aS.y>.955)col=vec3(1.,.17,.24);
    taille=2.2+3.*h(aS.zy);
  }else if(aS.w<8.5){
    float i=aS.w-1.;
    float ang=aS.x*6.28318;
    float R=1.12+.09*i;
    p=vec3(cos(ang)*R,sin(ang)*R,(aS.z-.5)*.012);
    p=rz(uT*.05*(i+1.))*rx(1.05+i*.95)*ry(i*1.3)*p;
    float e=pow(max(0.,cos(ang-uT*(1.3+i*.55))),80.);
    float e2=pow(max(0.,cos(ang+3.1416-uT*(1.3+i*.55))),80.);
    b=.5+3.2*(e+e2);
    col=mix(vec3(.13,.84,1.),vec3(1.),e+e2);
    if(i>1.5)col=mix(vec3(1.,.17,.24),vec3(1.),e+e2);
    taille=2.+9.*(e+e2);
  }else{
    p=vec3(0.);b=.55+.25*sin(uT*3.);col=vec3(.25,.85,1.);taille=150.;
  }
  float delai=aS.z*.35;
  float c=clamp((uCol-delai)/(1.-delai+.001),0.,1.);
  if(aS.w<8.5){p=mix(p,uCP,c);b*=1.+c*2.5;}
  p=ry(uRot.x+uT*.18)*rx(uRot.y+.38)*p;
  float z=p.z+3.3;
  vec2 q=p.xy/z*2.75*uScale;
  gl_Position=vec4(q.x/uAsp,q.y,0.,1.);
  gl_PointSize=taille*uDpr*3.3/z;
  vB=b;vC=col;
}`;
  const FS = `precision mediump float;varying float vB;varying vec3 vC;
void main(){vec2 d=gl_PointCoord-.5;float a=exp(-dot(d,d)*20.)*vB;gl_FragColor=vec4(vC*a,a);}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn("qs-quantum", e); return; }
  gl.useProgram(prog);

  const n = NUAGE + ANNEAU * NB_ANNEAUX + 1;
  const data = new Float32Array(n * 4);
  let o = 0;
  for (let i = 0; i < NUAGE; i++) { data[o++] = Math.random(); data[o++] = Math.random(); data[o++] = Math.random(); data[o++] = 0; }
  for (let r = 0; r < NB_ANNEAUX; r++) for (let i = 0; i < ANNEAU; i++) { data[o++] = i / ANNEAU; data[o++] = 0; data[o++] = Math.random(); data[o++] = 1 + r; }
  data[o++] = 0; data[o++] = 0; data[o++] = 0; data[o++] = 9;
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aS"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
  const U = {}; ["uT", "uA", "uB", "uMix", "uCol", "uScale", "uAsp", "uDpr", "uRot", "uCP"].forEach(k => U[k] = gl.getUniformLocation(prog, k));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST);

  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  const taille = () => { cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); gl.viewport(0, 0, cv.width, cv.height); };
  taille(); addEventListener("resize", taille);

  // États orbitaux enchaînés
  const NOMS = ["1s", "2p", "3d", "3d z²", "4f"];
  const etiquette = document.getElementById("qsQuantumState");
  let A = 0, B = 1, mix = 0, depuis = 0;
  const changer = cible => { A = B; B = cible; mix = 0; if (etiquette) etiquette.textContent = `|${NOMS[A]}⟩ → |${NOMS[B]}⟩`; };
  // Souris : rotation de l'objet
  let rx = 0, ry = 0, trx = 0, try_ = 0;
  addEventListener("pointermove", e => { trx = (e.clientX / innerWidth - 0.5) * 1.6; try_ = (e.clientY / innerHeight - 0.5) * 0.9; }, { passive: true });
  // Mesure : effondrement puis nouvel état
  let col = 0, phase = 0, cp = [0, 0, 0];
  const mesurer = () => {
    if (phase) return;
    const t = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = 0.25 + Math.random() * 0.45;
    cp = [Math.sqrt(1 - u * u) * Math.cos(t) * r, Math.sqrt(1 - u * u) * Math.sin(t) * r, u * r];
    phase = 1;
    const m = document.getElementById("qsQuantumMeasure");
    if (m) { m.classList.remove("is-on"); void m.offsetWidth; m.classList.add("is-on"); }
  };
  window.qsMesurer = mesurer; // utilisé par S.T.A.R.K.
  const hero = document.getElementById("genese");
  if (hero) hero.addEventListener("pointerdown", e => { if (!e.target.closest("a, button")) mesurer(); });

  const t0 = performance.now(); let avant = t0, visible = true;
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) requestAnimationFrame(rendu); }).observe(cv);
  function rendu(now) {
    const dt = Math.min(0.05, (now - avant) / 1000); avant = now;
    const t = calme ? 4 : (now - t0) / 1000;
    depuis += dt; mix = Math.min(1, mix + dt / 1.4);
    if (depuis > 4.2 && !phase) { depuis = 0; changer((B + 1) % NOMS.length); }
    if (phase === 1) { col = Math.min(1, col + dt / 0.28); if (col >= 1) { phase = 2; depuis = -0.45; } }
    else if (phase === 2) { depuis += 0; if (depuis > -0.01) { phase = 3; let c; do { c = (Math.random() * NOMS.length) | 0; } while (c === B); changer(c); mix = 1; A = B; } }
    else if (phase === 3) { col = Math.max(0, col - dt / 1.1); if (col <= 0) { phase = 0; depuis = 0; } }
    rx += (trx - rx) * 0.04; ry += (try_ - ry) * 0.04;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.uT, t); gl.uniform1f(U.uA, A); gl.uniform1f(U.uB, B); gl.uniform1f(U.uMix, mix);
    gl.uniform1f(U.uCol, col); gl.uniform1f(U.uScale, mobile ? 0.7 : 1.0); gl.uniform1f(U.uAsp, cv.width / cv.height); gl.uniform1f(U.uDpr, dpr);
    gl.uniform2f(U.uRot, rx, ry); gl.uniform3f(U.uCP, cp[0], cp[1], cp[2]);
    gl.drawArrays(gl.POINTS, 0, n);
    if (visible && !calme) requestAnimationFrame(rendu);
  }
  if (etiquette) etiquette.textContent = `|${NOMS[A]}⟩ → |${NOMS[B]}⟩`;
  requestAnimationFrame(rendu);
})();
