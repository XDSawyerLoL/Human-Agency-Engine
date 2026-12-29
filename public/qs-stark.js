/* S.T.A.R.K. — guide vocal de Quantic Sillage (12/12/2026).
   - Dès l'arrivée : visite guidée parlée, sans clic (défilement et changements de page automatiques).
   - Commandes à la voix (reconnaissance vocale du navigateur) ou au clavier.
   - Carte du nouveau monde (Ctrl+K), saut hyperespace entre les pages, navigation au survol.
   S.T.A.R.K. est un guide programmé, pas une IA : ses textes reprennent ceux du site.
   Voix : phrases pré-enregistrées en local (Qwen3-TTS, Apache 2.0). Écoute : reconnaissance vocale du navigateur.
   Le site ne reçoit ni n'enregistre la voix du visiteur. */
(() => {
  "use strict";
  if (window.__qsStark) return; window.__qsStark = true;
  const appNext = !!document.getElementById("__next") || "__next_f" in window;
  const go = () => { try { lancer(); } catch (e) { console.warn("S.T.A.R.K. :", e); } };
  if (appNext) { if (document.readyState === "complete") setTimeout(go, 1600); else addEventListener("load", () => setTimeout(go, 1600)); }
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
  else go();

  function lancer() {
    const doc = document.documentElement;
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tactile = matchMedia("(pointer: coarse)").matches;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const CLE = "qs-stark";
    const local = {
      get: k => { try { return localStorage.getItem(k); } catch { return null; } },
      set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* navigation privée */ } },
    };
    let etat = {};
    try { etat = JSON.parse(sessionStorage.getItem(CLE)) || {}; } catch { etat = {}; }
    etat = Object.assign({ vu: false, actif: false, ecoute: false, visite: -1, pause: false, attendu: "", annonce: "", apres: "" }, etat);
    const prefs = { voix: local.get("qs-stark-voix") !== "0", mains: local.get("qs-stark-mains") !== "0" };
    const sauver = () => { try { sessionStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* navigation privée */ } };
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const attendre = ms => new Promise(r => setTimeout(r, ms));
    const normChemin = p => { p = (p || "/").replace(/index\.html$/, ""); return p.endsWith("/") ? p : p + "/"; };
    const chemin = () => normChemin(location.pathname);
    const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    const propre = s => String(s || "").replace(/\s+/g, " ").trim();
    const texteDe = el => propre(el ? (el.innerText || el.textContent) : "");

    /* ------------------------------------------------------------ Destinations */
    const DEST = [
      { id: "vault", url: "/quantic/#identity-vault", nom: "Identity Vault", info: "La clé reste chez vous", mark: "identity-vault", mots: ["identity vault", "vault", "coffre", "cle usb", "cle privee"] },
      { id: "id", url: "/quantic/", nom: "Quantic ID", info: "Connexion sans mot de passe", mots: ["quantic id", "quantique id", "quantic i d", "quantique i d", "quantic idee", "identite", "connexion", "mot de passe", "mots de passe", "se connecter", "connecter", "login"],
        annonce: "Voici Quantic ID : la connexion sans mot de passe. Dites « lis la page » pour que je vous la présente." },
      { id: "mail", url: "/mail/", nom: "Quantic Mail", info: "Messagerie de point à point", mark: "mail", mots: ["quantic mail", "mail", "mails", "messagerie", "courriel", "email"] },
      { id: "offres", url: "/plans/", nom: "Offres & tarifs", info: "Pro · Business · Enterprise", mots: ["offre", "offres", "tarif", "tarifs", "prix", "combien", "cout", "coute", "abonnement", "forfait"],
        annonce: "Voici nos offres pour les entreprises : Pro, Business et Enterprise. Dites « lis la page » pour le détail." },
      { id: "equipe", url: "/equipe/", nom: "L'équipe", info: "Un fondateur, onze agents IA", mots: ["equipe", "agents", "agent", "fondateur", "helene", "ines", "lina", "gaspard", "adrien", "noe", "maxime", "camille", "theo", "sacha", "pauline"],
        annonce: "Voici l'équipe : un fondateur et onze agents IA, déclarés comme tels." },
      { id: "qg", url: "/#qg-live", nom: "QG en direct", info: "L'entreprise au travail", mots: ["qg", "q g", "siege", "en direct", "bureau", "vitrine"] },
      { id: "contact", url: "/contact/", nom: "Contact", info: "Parler d'un projet", mots: ["contact", "contacter", "projet", "devis", "rendez vous", "rdv", "appeler", "joindre"] },
      { id: "dl", url: "/downloads/", nom: "Téléchargements", info: "Téléchargements et versions", mots: ["telecharg", "installer", "installation", "hub", "windows", "linux", "version"] },
      { id: "news", url: "/news/", nom: "Quantic News", info: "Actualités", mark: "news", mots: ["news", "actualite", "actualites", "actu", "actus", "journal"] },
      { id: "social", url: "/pulse/", nom: "SOCIAL", info: "by Quantic Sillage", mark: "pulse", mots: ["social", "pulse", "reseau social", "reseaux sociaux"] },
      { id: "gekko", url: "/gekko/", nom: "GEKKO", info: "Navigateur Quantic Sillage", mark: "gekko", mots: ["gekko", "gecko", "navigateur", "browser"] },
      { id: "vision", url: "/vision/", nom: "Vision", info: "Accès avec Quantic ID", mark: "vision", mots: ["vision", "prevision", "previsions", "anticipation", "signaux"] },
      { id: "services", url: "/services/", nom: "Services", info: "Services professionnels", mots: ["service", "services", "accompagnement", "deploiement"] },
      { id: "eco", url: "/ecosystem/", nom: "Écosystème", info: "Produits et écosystème", mots: ["ecosysteme", "produit", "produits", "module", "modules", "outils"] },
      { id: "entreprise", url: "/entreprise/", nom: "L'entreprise", info: "Qui nous sommes", mots: ["entreprise", "societe", "qui etes vous", "a propos", "histoire"] },
      { id: "conf", url: "/confidentialite/", nom: "Confidentialité", info: "Vos données", mots: ["confidentialite", "vie privee", "donnees personnelles", "rgpd", "cookie", "cookies"] },
      { id: "accueil", url: "/", nom: "Accueil", info: "Le nouveau monde d'Internet", mots: ["accueil", "maison", "page d accueil", "home"] },
    ];
    DEST.forEach(d => { d.re = d.mots.map(m => new RegExp("(^| )" + m.replace(/ /g, " ?"))); });
    const trouver = n => DEST.find(d => d.re.some(r => r.test(n))) || null;
    // Ordre d'affichage sur la carte : le cœur (anneau intérieur), puis le reste
    const CARTE = ["id", "vault", "mail", "offres", "equipe", "qg", "accueil", "eco", "dl", "services", "entreprise", "contact", "news", "social", "gekko", "vision", "conf"].map(id => DEST.find(d => d.id === id));

    /* ------------------------------------------------------------ Visite guidée */
    const qgTexte = () => {
      const g = id => texteDe(document.getElementById(id));
      const pr = g("qsLivePresents"), va = g("qsLiveValides");
      const t = ["Voici notre siège, en direct. Quantic Sillage, c'est un fondateur et onze agents IA, déclarés comme tels."];
      if (/^\d+$/.test(pr) && /^\d+$/.test(va)) {
        t.push(+pr === 0 ? "En ce moment, aucun agent n'est au bureau." : +pr === 1 ? "En ce moment, un agent est au bureau." : `En ce moment, ${pr} agents sont au bureau.`);
        t.push(+va === 0 ? "Aucun livrable n'a encore été validé aujourd'hui." : +va === 1 ? "Aujourd'hui, un livrable a été validé." : `Aujourd'hui, ${va} livrables ont été validés.`);
      }
      t.push("Le contenu du travail, lui, reste privé.");
      return t;
    };
    const simulerEquipe = async encore => {
      const r = document.getElementById("qpSize");
      if (!r) return;
      const cible = 12;
      let v = +r.value;
      while (v !== cible) {
        if (!encore()) return;
        v += Math.sign(cible - v); r.value = v;
        r.dispatchEvent(new Event("input", { bubbles: true }));
        await attendre(calme ? 0 : 85);
      }
      await attendre(900);
      if (!encore()) return;
      const nom = texteDe(document.getElementById("qpTierName")), prix = texteDe(document.getElementById("qpPrice"));
      if (nom && prix) await dire(`Pour douze personnes : offre ${nom}, ${prix} hors taxes par mois, hors frais de mise en service.`);
    };
    const VISITE = [
      { p: "/", nom: "l'accueil", sel: "#genese", act: "mesure", t: "S.T.A.R.K. en ligne. Bienvenue dans le nouveau monde d'Internet. Fini les mots de passe, fini le pistage permanent : avec Quantic ID et Identity Vault, la confiance vit sur votre appareil." },
      { p: "/", sel: "#experience", act: "demo", t: "Ne nous croyez pas sur parole. Ici, votre navigateur génère une vraie clé locale, signe deux accès sans mot de passe et rejette toute falsification. Je lance la séquence pour vous." },
      { p: "/", sel: "#qg-live", t: qgTexte },
      { p: "/", sel: "#infrastructure", t: "Identity Vault protège la clé en local. Quantic Mail supprime les serveurs intermédiaires. Chaque brique réduit la surface d'exposition au strict minimum." },
      { p: "/", sel: "#ecosystem", t: "Six modules s'articulent autour de la même identité locale : Vision, SOCIAL, News, Studio, GEKKO et Quantic OS." },
      { p: "/quantic/", nom: "Quantic ID", sel: ".qh-hero", t: "Voici Quantic ID. Il remplace les mots de passe par une preuve cryptographique locale. Votre identité est éphémère : active uniquement quand vous le décidez." },
      { p: "/quantic/", sel: "#identity-vault", t: "Identity Vault garde votre clé privée sur votre appareil ou sur votre clé USB, jamais dans un cloud. À chaque connexion, votre appareil signe une preuve à usage unique : rien d'autre ne circule." },
      { p: "/plans/", nom: "les offres entreprises", sel: ".qp-hero", t: "Pour les entreprises, nous préparons votre environnement, configurons les outils retenus et accompagnons vos collaborateurs. Je simule une équipe de douze personnes.", puis: simulerEquipe },
      { p: "/plans/", sel: "#offres", t: "Trois formules : Pro, Business et Enterprise. Ce sont des tarifs de référence hors taxes ; le devis précise les livrables et le calendrier." },
      { p: "/equipe/", nom: "l'équipe", sel: "#equipe", t: "Voici l'équipe. Quantic Sillage est conduit par son fondateur, épaulé par onze agents d'intelligence artificielle spécialisés. Ils analysent, préparent, vérifient et agissent dans un cadre fixé par le fondateur." },
      { p: "/equipe/", sel: ".qs-pole", t: "Pilotage, produit, confiance, croissance. Une seule règle pour tous : la preuve." },
      { p: "/contact/", nom: "le contact", sel: ".sm-hero", t: "Fin de la visite. Pour parler de votre projet, c'est ici. Dites « carte » pour voir toutes les destinations, ou nommez simplement une page : je vous y emmène." },
    ];

    /* ------------------------------------------------------------ Interface */
    const ICO = {
      play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
      pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
      micro: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
      carte: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.4"/><ellipse cx="12" cy="12" rx="9" ry="5.5"/><circle cx="20.5" cy="10" r="1.3"/><circle cx="4.5" cy="14.5" r="1.3"/></svg>',
      plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
      replier: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
    };
    const dock = document.createElement("div");
    dock.className = "qs-stark is-replie"; dock.dataset.qsUi = "1";
    dock.setAttribute("role", "region"); dock.setAttribute("aria-label", "S.T.A.R.K., guide vocal du site");
    dock.innerHTML = `
      <button type="button" class="qs-stark-orb" data-a="orbe" aria-label="S.T.A.R.K. : ouvrir le guide"><i></i><i></i><i></i><b></b></button>
      <div class="qs-stark-main">
        <div class="qs-stark-top"><strong>S.T.A.R.K.</strong><span class="qs-stark-etat">EN LIGNE</span><span class="qs-stark-prog"></span></div>
        <p class="qs-stark-sub" aria-live="polite"></p>
        <p class="qs-stark-heard"></p>
        <div class="qs-stark-choix">
          <button type="button" data-a="visite">▶ Visite guidée<small>Entrée · ensuite sans clic</small></button>
          <button type="button" data-a="parler">Parler à S.T.A.R.K.<small>${SR ? "au micro" : "à l'écrit"}</small></button>
          <button type="button" data-a="seul">Explorer seul<small>Échap</small></button>
        </div>
        <p class="qs-stark-note"></p>
      </div>
      <div class="qs-stark-btns">
        <button type="button" data-a="lecture" aria-label="Lancer la visite guidée">${ICO.play}</button>
        <button type="button" data-a="micro" aria-pressed="false" aria-label="Micro">${ICO.micro}</button>
        <button type="button" data-a="carte" aria-label="Carte du site (Ctrl+K)">${ICO.carte}</button>
        <button type="button" data-a="plus" aria-expanded="false" aria-label="Écrire une commande et réglages">${ICO.plus}</button>
        <button type="button" data-a="replier" aria-label="Replier S.T.A.R.K.">${ICO.replier}</button>
      </div>
      <div class="qs-stark-plus">
        <form class="qs-stark-form"><input type="text" placeholder="Écrivez : visite, offres, équipe, carte, aide…" aria-label="Commande pour S.T.A.R.K." autocomplete="off" enterkeyhint="go"><button type="submit">OK</button></form>
        <div class="qs-stark-opts">
          <button type="button" data-a="voix" aria-pressed="true">Voix</button>
          <button type="button" data-a="mains" aria-pressed="true">Navigation au survol</button>
          <button type="button" data-a="aide">Aide</button>
        </div>
        <p class="qs-stark-note"></p>
      </div>`;
    document.body.appendChild(dock);
    const $d = s => dock.querySelector(s);
    const sub = $d(".qs-stark-sub"), heard = $d(".qs-stark-heard"), orbe = $d(".qs-stark-orb");
    let voile = null;

    let frappe = 0;
    const afficher = (texte, dureeMs) => {
      clearInterval(frappe);
      if (calme || !texte) { sub.textContent = texte || ""; return; }
      // Sans durée connue : frappe rapide. Avec une voix enregistrée : le texte avance au rythme de la voix.
      const pas = dureeMs ? texte.length * 40 / dureeMs : 2;
      let i = 0; sub.textContent = "";
      frappe = setInterval(() => { i += pas; sub.textContent = texte.slice(0, Math.ceil(i)); if (i >= texte.length) clearInterval(frappe); }, dureeMs ? 40 : 16);
    };
    let entenduT = 0;
    const entendu = t => { heard.textContent = t; clearTimeout(entenduT); entenduT = setTimeout(() => { heard.textContent = ""; }, 6000); };
    // Messages d'état (micro, réglages) : sur la ligne du bas si S.T.A.R.K. parle ou fait la visite, pour ne pas couper le sous-titre.
    const signaler = t => (doc.classList.contains("qs-stark-parle") || (etat.visite >= 0 && !etat.pause)) ? entendu(t) : afficher(t);
    const niveau = v => orbe.style.setProperty("--lvl", v.toFixed(2));
    let volumeDe = () => -1;
    setInterval(() => { if (!doc.classList.contains("qs-stark-parle")) return; const v = volumeDe(); niveau(v >= 0 ? v : 0.15 + Math.random() * 0.75); }, 60);

    let localOK = false;
    const noteMaj = () => {
      const t = "Votre voix n'est jamais envoyée à Quantic Sillage. " + (SR
        ? (localOK ? "L'écoute est traitée sur votre appareil." : "Selon le navigateur, la reconnaissance vocale peut être assurée par son éditeur (Google pour Chrome, Microsoft pour Edge).")
        : "Ce navigateur ne propose pas la reconnaissance vocale : écrivez vos demandes, S.T.A.R.K. répond à la voix.")
        + " La voix de S.T.A.R.K. est une voix de synthèse, enregistrée à l'avance. Le navigateur exige un premier geste pour activer le son et le micro.";
      dock.querySelectorAll(".qs-stark-note").forEach(n => { n.textContent = t; });
    };
    noteMaj();
    (async () => {
      try { if (SR && typeof SR.available === "function") localOK = (await SR.available({ langs: ["fr-FR"], processLocally: true })) === "available"; } catch { localOK = false; }
      noteMaj();
    })();

    const replier = () => { dock.classList.add("is-replie"); dock.classList.remove("is-eveil", "is-plus"); orbe.setAttribute("aria-label", "S.T.A.R.K. : ouvrir le guide"); };
    const deplier = () => { dock.classList.remove("is-replie"); orbe.setAttribute("aria-label", SR ? "Activer ou couper le micro" : "S.T.A.R.K."); };
    let ecouteOn = false;
    function majUI() {
      const enVisite = etat.visite >= 0;
      const parle = doc.classList.contains("qs-stark-parle");
      $d(".qs-stark-etat").textContent = ecouteOn ? "● ÉCOUTE" : parle ? "PARLE" : enVisite ? (etat.pause ? "VISITE EN PAUSE" : "VISITE") : "EN LIGNE";
      $d(".qs-stark-prog").textContent = enVisite ? `${Math.min(etat.visite + 1, VISITE.length)}/${VISITE.length}` : "";
      const lec = $d('[data-a="lecture"]');
      const enCours = enVisite && !etat.pause;
      lec.innerHTML = enCours ? ICO.pause : ICO.play;
      lec.setAttribute("aria-label", enCours ? "Mettre la visite en pause" : enVisite ? "Reprendre la visite" : "Lancer la visite guidée");
      const mic = $d('[data-a="micro"]');
      mic.setAttribute("aria-pressed", etat.ecoute ? "true" : "false");
      mic.disabled = !SR; mic.title = SR ? (etat.ecoute ? "Couper le micro" : "Activer le micro") : "Reconnaissance vocale non disponible dans ce navigateur";
      $d('[data-a="voix"]').setAttribute("aria-pressed", prefs.voix ? "true" : "false");
      $d('[data-a="mains"]').setAttribute("aria-pressed", prefs.mains ? "true" : "false");
      dock.dataset.ecoute = ecouteOn ? "1" : "0";
    }

    /* ------------------------------------------------------------ Parole */
    /* Voix enregistrée : chaque phrase est un fichier audio pré-généré en local (Qwen3-TTS, Apache 2.0),
       chargé à l'avance : pas d'attente, pas de voix robot. Une phrase sans enregistrement s'affiche en sous-titres. */
    const VOIX_URL = "/stark-voix/";
    const cleTexte = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
    let catalogue = null;
    const chargement = fetch(VOIX_URL + "index.json?v=20261212.3").then(r => (r.ok ? r.json() : null)).then(j => { catalogue = (j && j.phrases) || {}; }).catch(() => { catalogue = {}; });
    const decouper = t => (String(t).replace(/S\.T\.A\.R\.K\./g, "S§T§A§R§K§").match(/[^.!?…]+[.!?…]+["»)]*\s*|[^.!?…]+$/g) || [String(t)]).map(s => s.replace(/§/g, "."));
    function enregistrements(parties) {
      if (!catalogue) return null;
      const liste = [];
      for (const p of parties) {
        const e = catalogue[cleTexte(p)];
        if (e) { liste.push(e); continue; }
        for (const ph of decouper(p)) {
          if (!cleTexte(ph)) continue;
          const f = catalogue[cleTexte(ph)];
          if (!f) return null;
          liste.push(f);
        }
      }
      return liste;
    }
    const caches = new Map();
    function precharger(texte) {
      if (!catalogue || !texte) return;
      const l = enregistrements(Array.isArray(texte) ? texte : [texte]);
      (l || []).forEach(e => {
        if (caches.has(e.f) || caches.size > 24) return;
        const a = new Audio(); a.preload = "auto"; a.src = VOIX_URL + e.f; caches.set(e.f, a);
      });
    }
    const lecteur = new Audio(); lecteur.preload = "auto";
    // L'orbe suit le volume réel de la phrase : enveloppe pré-calculée (25 valeurs par seconde, 0-z), sans Web Audio
    let enveloppe = "";
    volumeDe = () => {
      if (lecteur.paused || !enveloppe) return -1;
      const c = enveloppe[Math.floor(lecteur.currentTime * 25)];
      return c ? parseInt(c, 36) / 35 : 0;
    };
    let parole = 0, sonBloque = false, finEnCours = null, sansVoix = null, aRelancer = null;
    const bloquerSon = relance => {
      aRelancer = relance || null;
      if (sonBloque) return; sonBloque = true;
      entendu("Son bloqué par le navigateur : touchez une touche ou cliquez pour l'activer.");
    };
    // Premier geste du visiteur : le navigateur autorise le son, la phrase en cours repart
    const debloquerSon = () => {
      if (!sonBloque) return;
      sonBloque = false; heard.textContent = "";
      const r = aRelancer; aRelancer = null; if (r) r();
    };
    addEventListener("pointerdown", debloquerSon, true);
    addEventListener("keydown", debloquerSon, true);

    async function dire(texte) {
      const id = ++parole;
      if (finEnCours) finEnCours(false);
      const parties = (Array.isArray(texte) ? texte : [texte]).filter(Boolean);
      const plein = parties.join(" ");
      if (catalogue === null) await Promise.race([chargement, attendre(1500)]);
      if (id !== parole) return false;
      const liste = enregistrements(parties);
      const total = liste ? liste.reduce((n, e) => n + (e.d || 0) * 1000 + 90, 0) : 0;
      const duree = total || Math.max(2000, plein.length * 58);
      afficher(plein, total ? total * 0.92 : 0);
      if (!liste) console.debug("S.T.A.R.K. : phrase sans enregistrement →", plein);
      if (!prefs.voix || !liste) return attendre(duree).then(() => id === parole);
      return new Promise(res => {
        let k = 0, fini = false, secours = 0;
        const finir = ok => {
          if (fini) return; fini = true; finEnCours = null; sansVoix = null; aRelancer = null; clearTimeout(secours);
          lecteur.onended = lecteur.onerror = null; enveloppe = "";
          doc.classList.remove("qs-stark-parle"); niveau(0); majUI();
          res(ok && id === parole);
        };
        finEnCours = finir;
        // Voix coupée pendant la phrase : le temps restant passe en sous-titres (la visite continue)
        sansVoix = () => {
          const reste = isFinite(lecteur.duration) ? Math.max(0, lecteur.duration - lecteur.currentTime) * 1000 : 1500;
          lecteur.pause(); lecteur.onended = null; attendre(reste + 300).then(() => finir(true));
        };
        const lancer = () => {
          if (fini || id !== parole) return;
          const p = lecteur.play();
          if (!p || !p.then) return;
          p.then(() => { clearTimeout(secours); if (fini) return; doc.classList.add("qs-stark-parle"); majUI(); }).catch(err => {
            if (fini || id !== parole || !err) return;
            if (err.name === "NotAllowedError") {
              // Son interdit tant que le visiteur n'a pas touché la page : sous-titres, et la voix repart au premier geste
              bloquerSon(lancer);
              clearTimeout(secours); secours = setTimeout(() => finir(true), duree + 1500);
            } else if (err.name !== "AbortError") attendre(1200).then(suivant);
          });
        };
        const suivant = () => {
          if (fini) return;
          if (id !== parole) return finir(false);
          if (k >= liste.length) return finir(true);
          const e = liste[k++];
          enveloppe = e.e || "";
          lecteur.onended = () => setTimeout(suivant, 90);
          lecteur.onerror = () => attendre(1200).then(suivant);
          lecteur.src = VOIX_URL + e.f;
          lancer();
        };
        suivant();
        setTimeout(() => finir(true), duree * 2 + 8000); // garde-fou
      });
    }
    function taire() { parole++; try { lecteur.pause(); } catch { /* rien */ } if (finEnCours) finEnCours(false); doc.classList.remove("qs-stark-parle"); niveau(0); }

    /* ------------------------------------------------------------ Écoute */
    let rec = null, echecs = [];
    function ecouter() {
      if (!SR || !etat.ecoute || ecouteOn || document.hidden) return;
      if (!rec) {
        rec = new SR();
        rec.lang = "fr-FR"; rec.continuous = true; rec.interimResults = true;
        if (localOK) { try { rec.processLocally = true; } catch { /* ancien navigateur */ } }
        rec.onresult = ev => {
          let provisoire = "", final = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            if (r.isFinal) final += r[0].transcript; else provisoire += r[0].transcript;
          }
          if (final.trim()) { entendu(final.trim()); comprendre(final.trim(), true); }
          else if (provisoire.trim()) entendu(provisoire.trim() + "…");
        };
        rec.onerror = ev => {
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            etat.ecoute = false; sauver();
            signaler("Micro non autorisé. Écrivez vos demandes avec le bouton ☰, ou autorisez le micro dans votre navigateur.");
          } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
            const t = Date.now(); echecs = echecs.filter(x => t - x < 20000); echecs.push(t);
            if (echecs.length > 4) { etat.ecoute = false; sauver(); signaler("L'écoute est interrompue (service vocal du navigateur indisponible). Écrivez vos demandes avec le bouton ☰."); }
          }
          majUI();
        };
        rec.onend = () => { ecouteOn = false; majUI(); if (etat.ecoute && !document.hidden) setTimeout(ecouter, 350); };
      }
      try { rec.start(); ecouteOn = true; } catch { /* déjà lancée */ }
      majUI();
    }
    function couperEcoute() { etat.ecoute = false; sauver(); if (rec && ecouteOn) { try { rec.stop(); } catch { /* rien */ } } majUI(); }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { if (rec && ecouteOn) { try { rec.stop(); } catch { /* rien */ } } } else ecouter();
    });

    /* ------------------------------------------------------------ Compréhension */
    const STOP = /\b(stop|stoppe|arrete|arretez|tais toi|taisez vous|silence|chut|pause)\b/;
    function comprendre(brut, parVoix) {
      const n = norm(brut).replace(/^(ok |hey |he |dis |eh )?(stark|starck|star)\b ?/, "");
      if (!n) { dire("Oui ? Je vous écoute."); return; }
      // Pendant que S.T.A.R.K. parle, le micro peut capter sa propre voix : seul « stop » est pris en compte.
      if (parVoix && doc.classList.contains("qs-stark-parle") && !STOP.test(n)) return;
      etat.actif = true;
      if (STOP.test(n)) return pause();
      if (carteOuverte && /\b(ferme|fermer|quitte|quitter|sortir)\b/.test(n)) return fermerCarte();
      if (/\b(au revoir|desactive toi|eteins toi|bonne nuit)\b/.test(n)) return eteindre();
      if (/\b(aide|que sais tu|que peux tu|commandes|comment ca marche|quoi dire)\b/.test(n)) return aide();
      if (/\b(qui es tu|tu es qui|ton nom|presente toi)\b/.test(n)) return presenter();
      if (/^merci\b/.test(n)) return dire("Avec plaisir.");
      if (/^(bonjour|salut|hello|coucou|bonsoir)\b/.test(n) && n.split(" ").length < 4) return dire("Bonjour ! Dites « visite » pour commencer, ou nommez une page : offres, équipe, Quantic ID…");
      if (/\b(coupe la voix|sans voix|mode muet|muet)\b/.test(n)) return regler("voix", false);
      if (/\b(active la voix|remets la voix|parle)\b/.test(n)) return regler("voix", true);
      if (/\b(mesure|mesurer|noyau)\b/.test(n)) return action("mesure");
      if (/\b(rayon|rayons|radiographie|x ray|xray)\b/.test(n)) return action("xray");
      if (/\b(signe|signer|signature|demo|demonstration)\b/.test(n)) return action("demo");
      if (/\b(lis|lire|raconte|resume|decris)\b/.test(n) || /^presente\b/.test(n)) return lirePage();
      if (/\b(carte|menu|plan du site|destinations|ou aller)\b/.test(n)) return ouvrirCarte(false);
      if (/\b(tout en haut|haut de (la )?page|en haut)\b/.test(n)) return defiler("haut");
      if (/\b(tout en bas|bas de (la )?page|en bas)\b/.test(n)) return defiler("bas");
      if (/\b(descend|descends|plus bas|en dessous|defile)\b/.test(n)) return defiler(1);
      if (/\b(monte|remonte|plus haut|au dessus)\b/.test(n)) return defiler(-1);
      if (/\b(retour|precedent|page precedente|reviens)\b/.test(n)) { dire("Retour."); setTimeout(() => history.back(), 700); return; }
      const d = trouver(n);
      if (d) return emmener(d);
      if (/\b(visite|visiter|guide|tour|recommence)\b/.test(n)) return demarrerVisite(/\b(recommence|debut|zero)\b/.test(n) || etat.visite < 0 ? 0 : etat.visite);
      if (/\b(reprend|reprends|reprendre|continue|continuer|suivant|suivante|suite|ensuite|vas y)\b/.test(n)) return etat.visite >= 0 ? (etat.pause ? reprendre() : etapeSuivante()) : defiler(1);
      entendu(`« ${propre(brut).slice(0, 60)} »`);
      dire("Je n'ai pas compris. Dites « aide » pour la liste des commandes.");
    }
    const aide = () => dire("Dites « visite » pour la visite guidée, « pause » ou « continue », « descends » ou « remonte », « lis la page », « carte » pour toutes les destinations, ou simplement le nom d'une page : offres, équipe, Quantic ID, Quantic Mail, téléchargements, contact.");
    const presenter = () => dire("Je suis S.T.A.R.K., le guide de Quantic Sillage. Je vous fais visiter le site et je vous emmène où vous voulez, à la voix ou au clavier. Je suis un guide programmé qui fonctionne dans votre navigateur : je ne suis pas une intelligence artificielle et je n'enregistre rien. Ma voix est une voix de synthèse, enregistrée à l'avance.");
    function regler(cle, val) {
      prefs[cle] = val; local.set("qs-stark-" + cle, val ? "1" : "0"); majUI();
      if (cle === "voix") {
        if (!val) { if (sansVoix) sansVoix(); doc.classList.remove("qs-stark-parle"); niveau(0); }
        const enVisite = etat.visite >= 0 && !etat.pause;
        if (val && !enVisite) dire("Voix activée.");
        else signaler(val ? "Voix activée." : "Voix coupée : je réponds par écrit.");
        majUI();
      }
      if (cle === "mains") signaler(val ? "Navigation au survol activée : gardez la souris une seconde sur un lien du menu pour y aller." : "Navigation au survol désactivée.");
    }
    function eteindre() {
      jeton++; taire(); couperEcoute();
      if (etat.visite >= 0) etat.pause = true;
      etat.actif = false; sauver(); majUI(); afficher("À bientôt."); replier();
    }

    /* ------------------------------------------------------------ Mouvements */
    function glisser(el) {
      const r = el.getBoundingClientRect();
      const max = document.documentElement.scrollHeight - innerHeight;
      const haut = Math.max(0, Math.min(r.top + scrollY - 84, max));
      if (calme || Math.abs(haut - scrollY) < 4) { scrollTo({ top: haut, behavior: "instant" }); return attendre(80); }
      return new Promise(res => {
        const de = scrollY, dist = haut - de, d = Math.min(1700, 650 + Math.abs(dist) * 0.22), t0 = performance.now();
        let fini = false;
        const fin = () => { if (!fini) { fini = true; res(); } };
        const pas = now => {
          if (fini) return;
          const p = Math.min(1, (now - t0) / d);
          const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          scrollTo({ top: de + dist * e, behavior: "instant" });
          if (p < 1) requestAnimationFrame(pas); else fin();
        };
        requestAnimationFrame(pas);
        setTimeout(() => { if (!fini) { scrollTo({ top: haut, behavior: "instant" }); fin(); } }, d + 500);
      });
    }
    function defiler(sens) {
      if (etat.visite >= 0 && !etat.pause) pause(true);
      const max = document.documentElement.scrollHeight - innerHeight;
      const cible = sens === "haut" ? 0 : sens === "bas" ? max : Math.max(0, Math.min(max, scrollY + sens * innerHeight * 0.8));
      const repere = document.createElement("div");
      repere.style.cssText = `position:absolute;left:0;top:${cible + 84}px;width:1px;height:1px`;
      document.body.appendChild(repere);
      glisser(repere).then(() => repere.remove());
    }
    let verrou = null;
    const titreDe = el => texteDe(el.querySelector("h1, h2, h3")).slice(0, 46);
    function verrouiller(el, label) {
      if (verrou) { const v = verrou; v.classList.add("is-out"); setTimeout(() => v.remove(), 650); verrou = null; }
      const r = el.getBoundingClientRect();
      const haut = Math.max(r.top, 76), bas = Math.min(r.bottom, innerHeight - 120);
      const gauche = Math.max(r.left, 14), droite = Math.min(r.right, innerWidth - 14);
      if (bas - haut < 90 || droite - gauche < 120) return;
      const v = document.createElement("div");
      v.className = "qs-stark-lock"; v.dataset.qsUi = "1"; v.setAttribute("aria-hidden", "true");
      v.style.cssText = `left:${gauche + scrollX + 10}px;top:${haut + scrollY + 12}px;width:${droite - gauche - 20}px;height:${bas - haut - 24}px`;
      v.innerHTML = `<i></i><i></i><i></i><i></i><b>CIBLE // ${esc((label || "").toUpperCase())}</b>`;
      document.body.appendChild(v); verrou = v;
      setTimeout(() => { if (verrou === v) { v.classList.add("is-out"); setTimeout(() => v.remove(), 650); verrou = null; } }, 4500);
    }

    /* ------------------------------------------------------------ Saut hyperespace */
    let saut = false;
    function sauter(url, label, parVisite) {
      if (saut) return;
      let u;
      try { u = new URL(url, location.href); } catch { return; }
      if (u.origin !== location.origin) { location.href = u.href; return; }
      if (normChemin(u.pathname) === chemin() && u.search === location.search && u.hash) {
        const el = document.getElementById(decodeURIComponent(u.hash.slice(1)));
        if (el) { history.replaceState(null, "", u.hash); glisser(el).then(() => verrouiller(el, label || titreDe(el))); return; }
      }
      if (!parVisite && etat.visite >= 0 && !etat.pause) { etat.pause = true; jeton++; taire(); }
      sauver(); saut = true;
      try { sessionStorage.setItem("qs-warp", "1"); } catch { /* rien */ }
      if (calme) { location.href = u.href; return; }
      const nom = propre(String(label || "").replace(/[↗→▸▾›]/g, "")).slice(0, 34) || (u.pathname === "/" ? "Accueil" : u.pathname.replace(/\//g, " ").trim());
      const ov = document.createElement("div");
      ov.className = "qs-warp"; ov.dataset.qsUi = "1"; ov.setAttribute("aria-hidden", "true");
      ov.innerHTML = `<canvas></canvas><div class="qs-warp-txt"><small>S.T.A.R.K. // SAUT VERS</small><b>${esc(nom)}</b></div>`;
      document.body.appendChild(ov);
      const cv = ov.querySelector("canvas"), ctx = cv.getContext("2d");
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
      const cx = cv.width / 2, cy = cv.height / 2, R = Math.hypot(cx, cy);
      const etoiles = Array.from({ length: 380 }, () => ({ a: Math.random() * Math.PI * 2, d: 0.02 + Math.random() * 0.9, v: 0.5 + Math.random() * 1.5, rouge: Math.random() < 0.07 }));
      const D = 780, t0 = performance.now();
      ctx.lineCap = "round";
      const image = now => {
        const p = Math.min(1, (now - t0) / D);
        ctx.fillStyle = `rgba(1, 2, 8, ${0.2 + p * 0.55})`; ctx.fillRect(0, 0, cv.width, cv.height);
        const vit = 0.004 + p * p * 0.1;
        for (const s of etoiles) {
          const d0 = s.d; s.d += vit * s.v * (0.35 + s.d);
          if (s.d > 1.25) { s.d = 0.01 + Math.random() * 0.08; continue; }
          ctx.strokeStyle = s.rouge ? `rgba(255, 42, 61, ${0.5 + p * 0.5})` : `rgba(${(110 + 140 * p) | 0}, 228, 255, ${0.3 + 0.65 * p})`;
          ctx.lineWidth = (0.5 + s.d * 2.4) * dpr;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(s.a) * d0 * R, cy + Math.sin(s.a) * d0 * R);
          ctx.lineTo(cx + Math.cos(s.a) * s.d * R, cy + Math.sin(s.a) * s.d * R);
          ctx.stroke();
        }
        if (p > 0.72) { ctx.fillStyle = `rgba(214, 248, 255, ${((p - 0.72) / 0.28) * 0.8})`; ctx.fillRect(0, 0, cv.width, cv.height); }
        if (p < 1) requestAnimationFrame(image);
      };
      requestAnimationFrame(image);
      setTimeout(() => { location.href = u.href; }, D);
      setTimeout(() => { saut = false; ov.remove(); }, 7000); // si la navigation n'aboutit pas
    }
    window.qsWarp = (url, label) => sauter(url, label, false);
    addEventListener("pageshow", e => { if (e.persisted) { saut = false; document.querySelectorAll(".qs-warp").forEach(x => x.remove()); } });

    /* ------------------------------------------------------------ Aller quelque part */
    function emmener(d, rapide) {
      fermerCarte(true);
      const u = new URL(d.url, location.origin);
      const ici = normChemin(u.pathname) === chemin();
      if (etat.visite >= 0 && !etat.pause) { etat.pause = true; jeton++; }
      if (ici && !u.hash) { sauver(); majUI(); dire(`Vous y êtes : ${d.nom}.`); return; }
      if (ici && u.hash) { sauver(); majUI(); dire(d.nom + "."); sauter(u.href, d.nom); return; }
      etat.annonce = d.annonce || `Vous êtes sur ${d.nom}. Dites « lis la page » pour que je vous la présente.`;
      sauver(); majUI();
      dire(`Cap sur ${d.nom}.`);
      setTimeout(() => sauter(u.href, d.nom), rapide ? 450 : 1000);
    }
    function allerPuis(url, act, nom) {
      etat.apres = act; if (etat.visite >= 0) etat.pause = true;
      sauver(); dire(`Cap sur ${nom}.`);
      setTimeout(() => sauter(url, nom), 1000);
    }
    function action(nom, depuisVisite) {
      if (nom === "mesure") {
        if (!window.qsMesurer) return allerPuis("/#genese", "mesure", "le noyau quantique");
        if (depuisVisite) { setTimeout(() => window.qsMesurer && window.qsMesurer(), 1800); return; }
        const h = document.getElementById("genese"); if (h) glisser(h);
        window.qsMesurer(); dire("Mesure effectuée : le nuage s'effondre, puis se reforme."); return;
      }
      if (nom === "xray") {
        const b = document.getElementById("qsHudX"); if (!b) return;
        b.click();
        if (!depuisVisite) dire(doc.classList.contains("qs-xray") ? "Mode rayons X activé. Redites « rayons X » pour revenir." : "Mode rayons X désactivé.");
        return;
      }
      if (nom === "demo") {
        const b = document.getElementById("expAutoBtn");
        if (!b) return allerPuis("/#experience", "demo", "la démonstration");
        if (!depuisVisite) { const s = document.getElementById("experience"); if (s) glisser(s); dire("Je lance la démonstration : une clé locale, deux signatures, une falsification rejetée."); }
        setTimeout(() => { if (!b.disabled) b.click(); }, depuisVisite ? 2600 : 1200);
      }
    }

    /* ------------------------------------------------------------ Visite */
    let jeton = 0;
    function demarrerVisite(i) {
      etat.actif = true; etat.visite = Math.max(0, Math.min(i, VISITE.length - 1)); etat.pause = false; sauver();
      deplier(); doc.classList.add("qs-stark-visite"); majUI(); jouer();
    }
    async function jouer() {
      const mon = ++jeton;
      const e = VISITE[etat.visite];
      if (!e) return finVisite();
      doc.classList.add("qs-stark-visite"); majUI();
      const encore = () => mon === jeton && !etat.pause;
      if (normChemin(e.p) !== chemin()) {
        const ok = await dire(`Cap sur ${e.nom || "la suite"}.`);
        if (!ok || !encore()) return;
        etat.attendu = normChemin(e.p); sauver();
        return sauter(e.p, e.nom || "", true);
      }
      const cible = e.sel ? document.querySelector(e.sel) : null;
      if (cible) { await glisser(cible); if (!encore()) return; verrouiller(cible, titreDe(cible)); }
      if (e.act) action(e.act, true);
      const apres = VISITE[etat.visite + 1];
      if (apres) precharger(normChemin(apres.p) !== chemin() ? `Cap sur ${apres.nom || "la suite"}.` : typeof apres.t === "string" ? apres.t : "");
      const ok = await dire(typeof e.t === "function" ? e.t() : e.t);
      if (!ok) { if (mon === jeton) { etat.pause = true; sauver(); majUI(); } return; }
      if (!encore()) return;
      if (e.puis) { await e.puis(encore); if (!encore()) return; }
      await attendre(700);
      if (!encore()) return;
      etat.visite++; sauver(); jouer();
    }
    function finVisite() { etat.visite = -1; etat.pause = false; etat.attendu = ""; sauver(); doc.classList.remove("qs-stark-visite"); majUI(); }
    function pause(silencieux) {
      jeton++; taire();
      if (etat.visite >= 0) { etat.pause = true; sauver(); }
      doc.classList.remove("qs-stark-visite"); majUI();
      if (!silencieux) afficher(etat.visite >= 0 ? "Visite en pause. Dites « continue » pour reprendre." : "Je me tais. Dites « aide » si besoin.");
    }
    function reprendre() { etat.pause = false; sauver(); deplier(); jouer(); }
    function etapeSuivante() { jeton++; taire(); etat.visite++; etat.pause = false; sauver(); jouer(); }

    /* ------------------------------------------------------------ Lire la page */
    async function lirePage() {
      const mon = ++jeton;
      if (etat.visite >= 0) { etat.pause = true; sauver(); majUI(); }
      const vus = new Set();
      const secs = [...document.querySelectorAll("main section, body > section, main > div > section")]
        .filter(s => { if (vus.has(s) || s.closest("[data-qs-ui]")) return false; vus.add(s); return s.querySelector("h1, h2") && s.getBoundingClientRect().height > 120; })
        .slice(0, 7);
      if (!secs.length) return dire("Cette page n'a pas de sections à lire. Dites « carte » pour choisir une destination.");
      for (const s of secs) {
        if (mon !== jeton) return;
        const titre = texteDe(s.querySelector("h1, h2"));
        const p = [...s.querySelectorAll("p")].find(x => texteDe(x).length > 40 && !x.closest("[data-qs-ui]"));
        let corps = p ? texteDe(p) : "";
        const phr = corps.match(/[^.!?]+[.!?]+/g);
        if (phr) corps = phr.slice(0, 2).join(" ");
        if (corps.length > 280) corps = corps.slice(0, 277).replace(/\s\S*$/, "") + "…";
        await glisser(s); if (mon !== jeton) return;
        verrouiller(s, titre);
        const ok = await dire(`${titre.replace(/[.!?]?$/, ".")} ${corps}`.trim());
        if (!ok || mon !== jeton) return;
        await attendre(450);
      }
      if (mon === jeton) dire("Fin de la page. Dites « carte » pour aller ailleurs.");
    }

    /* ------------------------------------------------------------ Carte du nouveau monde */
    let carte = null, carteOuverte = false, focusAvant = null;
    function ouvrirCarte(focus) {
      if (carteOuverte) return;
      carteOuverte = true; etat.actif = true; sauver();
      focusAvant = document.activeElement;
      const ici = chemin();
      const coeur = CARTE.slice(0, 6), reste = CARTE.slice(6);
      const pos = (i, n, rx, ry, dec) => { const a = -Math.PI / 2 + dec + (i / n) * Math.PI * 2; return [50 + Math.cos(a) * rx, 50 + Math.sin(a) * ry]; };
      let noeuds = "", lignes = "";
      const placer = (d, x, y, k) => {
        const estIci = !d.url.includes("#") && normChemin(d.url) === ici;
        noeuds += `<a class="qs-stark-node${estIci ? " is-ici" : ""}" href="${d.url}" data-id="${d.id}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--i:${k}"><img src="/assets/brand-2026/${d.mark || "quantic-sillage"}-mark.svg" alt="" width="30" height="30" loading="lazy"><b>${esc(d.nom)}</b><small>${esc(d.info)}</small></a>`;
        lignes += `<line x1="50%" y1="50%" x2="${x.toFixed(2)}%" y2="${y.toFixed(2)}%"/>`;
      };
      coeur.forEach((d, i) => { const [x, y] = pos(i, coeur.length, 22, 24, 0); placer(d, x, y, i); });
      reste.forEach((d, i) => { const [x, y] = pos(i, reste.length, 40, 42, Math.PI / reste.length); placer(d, x, y, i + coeur.length); });
      carte = document.createElement("div");
      carte.className = "qs-stark-map"; carte.dataset.qsUi = "1";
      carte.setAttribute("role", "dialog"); carte.setAttribute("aria-modal", "true"); carte.setAttribute("aria-label", "Carte de navigation S.T.A.R.K.");
      carte.innerHTML = `
        <canvas class="qs-stark-map-bg" aria-hidden="true"></canvas>
        <div class="qs-stark-map-head">
          <small>S.T.A.R.K. // CARTE DU NOUVEAU MONDE</small>
          <input type="text" placeholder="Où voulez-vous aller ? Écrivez ou dites-le…" aria-label="Destination" autocomplete="off" enterkeyhint="go">
          <button type="button" data-a="fermer">ÉCHAP ✕</button>
        </div>
        <div class="qs-stark-orbit">
          <svg aria-hidden="true"><ellipse cx="50%" cy="50%" rx="22%" ry="24%"/><ellipse cx="50%" cy="50%" rx="40%" ry="42%"/>${lignes}</svg>
          <div class="qs-stark-core"><img src="/assets/brand-2026/quantic-sillage-mark.svg" alt="" width="64" height="64"></div>
          ${noeuds}
        </div>
        <p class="qs-stark-map-tip">${tactile ? "Touchez une destination ou dites son nom" : "Gardez la souris une seconde sur une destination, sans cliquer · ou dites son nom · Échap pour fermer"}</p>`;
      document.body.appendChild(carte);
      const champ = carte.querySelector("input");
      champ.addEventListener("input", () => {
        const q = norm(champ.value);
        carte.classList.toggle("is-filtre", !!q);
        carte.querySelectorAll(".qs-stark-node").forEach(a => {
          const d = DEST.find(x => x.id === a.dataset.id);
          a.classList.toggle("is-match", !!q && (norm(d.nom).includes(q) || d.mots.some(m => m.startsWith(q) || q.includes(m))));
        });
      });
      champ.addEventListener("keydown", e => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const m = carte.querySelector(".qs-stark-node.is-match");
        if (m) emmener(DEST.find(x => x.id === m.dataset.id), true); else if (champ.value.trim()) comprendre(champ.value, false);
      });
      carte.addEventListener("click", e => {
        if (e.target.closest('[data-a="fermer"]')) return fermerCarte();
        const a = e.target.closest(".qs-stark-node");
        if (a) { e.preventDefault(); emmener(DEST.find(x => x.id === a.dataset.id), true); }
      });
      if (focus || !tactile) setTimeout(() => champ.focus({ preventScroll: true }), 60);
      etoilesCarte(carte.querySelector("canvas"));
      doc.style.overflow = "hidden";
    }
    function fermerCarte(silencieux) {
      if (!carteOuverte || !carte) return;
      carteOuverte = false; doc.style.overflow = "";
      const c = carte; carte = null;
      c.classList.add("is-out"); setTimeout(() => c.remove(), 360);
      if (!silencieux && focusAvant && focusAvant.focus) focusAvant.focus({ preventScroll: true });
    }
    function etoilesCarte(cv) {
      if (!cv || calme) return;
      const ctx = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
      const taille = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
      taille();
      const pts = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() }));
      const image = () => {
        if (!cv.isConnected) return;
        ctx.clearRect(0, 0, cv.width, cv.height);
        for (const p of pts) {
          p.x += (p.x - 0.5) * 0.002 * (0.5 + p.z); p.y += (p.y - 0.5) * 0.002 * (0.5 + p.z);
          if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) { p.x = 0.5 + (Math.random() - 0.5) * 0.2; p.y = 0.5 + (Math.random() - 0.5) * 0.2; p.z = Math.random(); }
          ctx.fillStyle = `rgba(150, 230, 255, ${0.2 + p.z * 0.6})`;
          ctx.fillRect(p.x * cv.width, p.y * cv.height, (0.6 + p.z * 1.6) * dpr, (0.6 + p.z * 1.6) * dpr);
        }
        requestAnimationFrame(image);
      };
      requestAnimationFrame(image);
    }

    /* ------------------------------------------------------------ Navigation au survol (sans clic) */
    if (!tactile) {
      const ZONE = "header a[href], nav a[href], .qs-prodbar a[href], .qs-stark-node";
      let cible = null, minuteur = 0;
      const anneau = () => document.querySelector(".qs-fx-ring");
      const finSurvol = () => {
        clearTimeout(minuteur);
        if (cible) cible.classList.remove("qs-dwell");
        cible = null;
        const r = anneau(); if (r) r.classList.remove("is-dwell");
      };
      document.addEventListener("pointerover", e => {
        const a = e.target.closest ? e.target.closest(ZONE) : null;
        if (a === cible) return;
        finSurvol();
        if (!a || !prefs.mains) return;
        const noeud = a.classList.contains("qs-stark-node");
        if (!noeud && !etat.actif) return;
        if (!noeud) {
          if (a.target === "_blank" || a.hasAttribute("download") || /^(mailto|tel|javascript):/i.test(a.getAttribute("href") || "")) return;
          let u; try { u = new URL(a.href, location.href); } catch { return; }
          if (u.origin !== location.origin || (normChemin(u.pathname) === chemin() && !u.hash)) return;
        }
        const ms = noeud ? 1000 : 1300;
        cible = a;
        a.style.setProperty("--qs-dwell", ms + "ms"); a.classList.add("qs-dwell");
        const r = anneau();
        if (r) { r.style.setProperty("--qs-dwell", ms + "ms"); r.classList.remove("is-dwell"); void r.offsetWidth; r.classList.add("is-dwell"); }
        minuteur = setTimeout(() => { const c = cible; finSurvol(); if (c && c.isConnected) c.click(); }, ms);
      });
      document.addEventListener("pointerout", e => { if (cible && !cible.contains(e.relatedTarget)) finSurvol(); });
      addEventListener("pointerdown", finSurvol, true);
    }

    /* ------------------------------------------------------------ Commandes de l'interface */
    function choisir(mode) {
      etat.vu = true;
      if (voile) { const v = voile; voile = null; v.classList.add("is-out"); setTimeout(() => v.remove(), 520); }
      dock.classList.remove("is-eveil");
      if (mode === "seul") { etat.actif = false; sauver(); replier(); afficher(""); return; }
      etat.actif = true; deplier();
      if (SR) etat.ecoute = true;
      sauver(); ecouter(); majUI();
      if (mode === "visite") return demarrerVisite(0);
      if (SR) dire("Je vous écoute. Dites par exemple « visite », « offres », « équipe » ou « carte ».");
      else { dock.classList.add("is-plus"); $d('[data-a="plus"]').setAttribute("aria-expanded", "true"); setTimeout(() => $d(".qs-stark-form input").focus(), 50); dire("Ce navigateur ne propose pas la reconnaissance vocale. Écrivez vos demandes : je réponds à la voix."); }
    }
    function basculerMicro() {
      if (!SR) return;
      if (etat.ecoute) { couperEcoute(); signaler("Micro coupé."); }
      else { etat.ecoute = true; etat.actif = true; sauver(); ecouter(); signaler("Micro actif : je vous écoute."); }
    }
    dock.addEventListener("click", e => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      const a = b.dataset.a;
      if (a === "visite" || a === "parler" || a === "seul") return choisir(a);
      if (a === "orbe") {
        if (dock.classList.contains("is-eveil")) return;
        if (dock.classList.contains("is-replie")) {
          etat.actif = true; etat.vu = true; sauver(); deplier(); majUI();
          if (!sub.textContent) afficher(SR ? "Touchez le micro et parlez, ou lancez la visite ▶." : "Lancez la visite ▶ ou écrivez une commande ☰.");
          return;
        }
        return basculerMicro();
      }
      if (a === "lecture") {
        if (etat.visite >= 0 && !etat.pause) return pause();
        if (etat.visite >= 0) return reprendre();
        return demarrerVisite(0);
      }
      if (a === "micro") return basculerMicro();
      if (a === "carte") return ouvrirCarte(true);
      if (a === "plus") {
        const ouvert = dock.classList.toggle("is-plus");
        b.setAttribute("aria-expanded", ouvert ? "true" : "false");
        if (ouvert) setTimeout(() => $d(".qs-stark-form input").focus(), 30);
        return;
      }
      if (a === "replier") { replier(); return; }
      if (a === "voix") return regler("voix", !prefs.voix);
      if (a === "mains") return regler("mains", !prefs.mains);
      if (a === "aide") return aide();
    });
    $d(".qs-stark-form").addEventListener("submit", e => {
      e.preventDefault();
      const champ = $d(".qs-stark-form input"), t = champ.value.trim();
      if (!t) return;
      champ.value = ""; entendu(t); comprendre(t, false);
    });
    addEventListener("keydown", e => {
      const el = document.activeElement;
      const saisie = el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); return carteOuverte ? fermerCarte() : ouvrirCarte(true); }
      if (e.key === "Escape") {
        if (carteOuverte) return fermerCarte();
        if (dock.classList.contains("is-eveil")) return choisir("seul");
        if (dock.classList.contains("is-plus")) { dock.classList.remove("is-plus"); return; }
        if (doc.classList.contains("qs-stark-parle") || (etat.visite >= 0 && !etat.pause)) return pause();
        return;
      }
      if (e.key === "Enter" && !saisie && dock.classList.contains("is-eveil")) { e.preventDefault(); choisir("visite"); }
    });

    /* ------------------------------------------------------------ Démarrage */
    window.qsStark = { dire, comprendre, ouvrirCarte, visite: demarrerVisite };
    majUI();
    try {
      if (sessionStorage.getItem("qs-warp") === "1") {
        sessionStorage.removeItem("qs-warp");
        if (!calme && !appNext) { const f = document.createElement("div"); f.className = "qs-warp-in"; f.dataset.qsUi = "1"; document.body.appendChild(f); setTimeout(() => f.remove(), 900); }
      }
    } catch { /* rien */ }

    const pret = () => !doc.classList.contains("qs-booting");
    const quandPret = fn => { let n = 0; const t = setInterval(() => { if (pret() || ++n > 60) { clearInterval(t); fn(); } }, 150); };

    if (!etat.vu) {
      quandPret(() => setTimeout(() => {
        if (etat.vu) return;
        deplier(); dock.classList.add("is-eveil");
        chargement.then(() => precharger([VISITE[0].t, "Je vous écoute. Dites par exemple « visite », « offres », « équipe » ou « carte »."]));
        voile = document.createElement("div"); voile.className = "qs-stark-voile"; voile.dataset.qsUi = "1";
        document.body.insertBefore(voile, dock);
        afficher("S.T.A.R.K. en ligne. Bonjour, je suis votre guide dans le nouveau monde d'Internet. Un geste pour commencer, ensuite je vous fais visiter le site à la voix : plus besoin de cliquer.");
        setTimeout(() => { const b = $d('[data-a="visite"]'); if (b) b.focus({ preventScroll: true }); }, 450);
      }, 700));
      return;
    }
    if (!etat.actif) { replier(); return; }
    deplier(); majUI(); ecouter();
    const suite = new URLSearchParams(location.search).get("next");
    if (etat.visite >= 0 && !etat.pause) {
      if (etat.attendu && etat.attendu !== chemin()) { etat.pause = true; etat.attendu = ""; sauver(); majUI(); afficher("Visite en pause. Dites « continue » pour reprendre."); }
      else { etat.attendu = ""; sauver(); quandPret(() => setTimeout(jouer, 1100)); return; }
    }
    if (etat.apres) { const a = etat.apres; etat.apres = ""; sauver(); quandPret(() => setTimeout(() => action(a), 1300)); return; }
    if (etat.annonce) {
      const t = suite ? "Cette page demande une session Quantic ID active : connectez-vous ici d'abord." : etat.annonce;
      etat.annonce = ""; sauver();
      quandPret(() => setTimeout(() => dire(t), 1000));
      return;
    }
    if (etat.visite >= 0 && etat.pause) afficher("Visite en pause. Dites « continue » ou appuyez sur ▶ pour reprendre.");
  }
  // Charge le suivi comportemental souverain (0 cookie, RGPD) sur les 40 pages du site
  if (!window.__qsGrowthLoaded) {
    try {
      const s = document.createElement("script");
      s.src = "/qs-growth.js?v=20261229.1";
      s.defer = true;
      document.head.appendChild(s);
    } catch (_) {}
  }
})();
