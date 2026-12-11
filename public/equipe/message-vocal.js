// Message vocal laissé à Hélène ou Inès (agents IA) depuis la page Équipe. 11/12/2026.
(() => {
  'use strict';
  const MAX_S = 60;
  const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  let dlg, agent = '', nom = '', rec = null, flux = null, morceaux = [], blob = null, minuteur = 0, debut = 0;

  const $ = s => dlg.querySelector(s);
  const etat = (txt, cls) => { const e = $('.qs-vm__status'); e.textContent = txt; e.className = 'qs-vm__status' + (cls ? ' qs-vm__status--' + cls : ''); };
  const temps = s => '0:' + String(Math.min(s, MAX_S)).padStart(2, '0');

  function construire() {
    dlg = document.createElement('dialog');
    dlg.className = 'qs-vm';
    dlg.setAttribute('aria-labelledby', 'qs-vm-titre');
    dlg.innerHTML = `<form class="qs-vm__in" method="dialog" novalidate>
      <h2 id="qs-vm-titre"></h2>
      <p class="qs-vm__intro"></p>
      <div class="qs-vm__rec"><span class="qs-vm__dot" aria-hidden="true"></span><span class="qs-vm__time" aria-live="off">0:00</span>
        <button type="button" class="qs-vm__btn" data-act="rec">Enregistrer</button>
        <button type="button" class="qs-vm__btn qs-vm__btn--ghost" data-act="stop" disabled>Arrêter</button></div>
      <audio controls hidden></audio>
      <label>Votre adresse mail, pour la réponse<input type="email" name="email" autocomplete="email" required maxlength="200"></label>
      <input class="qs-vm__hp" type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label class="qs-vm__check"><input type="checkbox" name="ok" required><span>J'accepte que mon message soit écouté et transcrit par un agent IA de Quantic Sillage pour me répondre. Il est supprimé après traitement (au plus tard sous 30 jours). <a href="/confidentialite/">Confidentialité</a></span></label>
      <div class="qs-vm__status" role="status" aria-live="polite"></div>
      <div class="qs-vm__actions"><button type="button" class="qs-vm__btn qs-vm__btn--ghost" data-act="fermer">Fermer</button>
        <button type="button" class="qs-vm__btn" data-act="envoyer" disabled>Envoyer</button></div></form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => {
      const a = e.target.closest('[data-act]')?.dataset.act;
      if (a === 'rec') demarrer(); else if (a === 'stop') arreter(); else if (a === 'envoyer') envoyer(); else if (a === 'fermer') dlg.close();
    });
    dlg.addEventListener('close', () => { arreter(); couper(); });
  }

  function couper() { if (flux) { flux.getTracks().forEach(t => t.stop()); flux = null; } }

  async function demarrer() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return etat("Votre navigateur ne permet pas l'enregistrement. Écrivez plutôt par mail.", 'err');
    try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { return etat("Micro refusé. Autorisez le micro ou écrivez par mail.", 'err'); }
    const type = TYPES.find(t => MediaRecorder.isTypeSupported?.(t)) || '';
    rec = new MediaRecorder(flux, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
    morceaux = []; blob = null;
    rec.ondataavailable = e => e.data.size && morceaux.push(e.data);
    rec.onstop = () => {
      blob = new Blob(morceaux, { type: rec.mimeType || type || 'audio/webm' });
      const lecteur = $('audio'); lecteur.src = URL.createObjectURL(blob); lecteur.hidden = false;
      $('[data-act=envoyer]').disabled = false; couper();
    };
    rec.start(1000); debut = Date.now();
    dlg.classList.add('qs-vm--rec'); $('[data-act=rec]').disabled = true; $('[data-act=stop]').disabled = false;
    etat('Enregistrement… (60 secondes maximum)');
    minuteur = setInterval(() => {
      const s = Math.floor((Date.now() - debut) / 1000); $('.qs-vm__time').textContent = temps(s);
      if (s >= MAX_S) arreter();
    }, 250);
  }

  function arreter() {
    clearInterval(minuteur);
    if (rec && rec.state !== 'inactive') rec.stop();
    if (!dlg) return;
    dlg.classList.remove('qs-vm--rec'); $('[data-act=rec]').disabled = false; $('[data-act=rec]').textContent = 'Recommencer';
    $('[data-act=stop]').disabled = true; if (blob || rec) etat('Écoutez votre message, puis envoyez-le.');
  }

  async function envoyer() {
    const f = $('form'), email = f.email.value.trim();
    if (!blob) return etat("Enregistrez d'abord votre message.", 'err');
    if (!f.email.checkValidity() || !email) return etat('Indiquez une adresse mail valide.', 'err');
    if (!f.ok.checked) return etat('Cochez la case pour accepter le traitement.', 'err');
    const b = $('[data-act=envoyer]'); b.disabled = true; etat('Envoi…');
    const audio = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); });
    try {
      const rep = await fetch('/api/message-vocal', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent, email, consentement: true, type: blob.type, audio, site: f.site.value }) });
      const d = await rep.json().catch(() => ({}));
      if (rep.ok) { etat(`Message reçu. ${nom} vous répond par mail.`, 'ok'); return; }
      const msg = { trop_de_messages: 'Trop de messages envoyés. Réessayez dans une heure.', duree_invalide: 'Message trop court ou trop long (60 secondes maximum).',
        email_invalide: 'Adresse mail invalide.', format_audio_refuse: "Format audio non pris en charge par ce navigateur." }[d.error];
      etat(msg || "Envoi impossible pour l'instant. Écrivez-nous par mail.", 'err');
    } catch { etat("Envoi impossible pour l'instant. Écrivez-nous par mail.", 'err'); }
    b.disabled = false;
  }

  document.addEventListener('click', e => {
    const bt = e.target.closest('.qs-contact__voice'); if (!bt) return;
    if (!dlg) construire();
    agent = bt.dataset.agent; nom = bt.dataset.nom;
    $('#qs-vm-titre').textContent = 'Message vocal pour ' + nom;
    $('.qs-vm__intro').textContent = `${nom} est un agent IA de Quantic Sillage. Laissez un message d'une minute maximum : ${nom} l'écoute et vous répond par mail. Les demandes qui engagent l'entreprise sont transmises au fondateur.`;
    $('form').reset(); $('audio').hidden = true; blob = null; rec = null; $('.qs-vm__time').textContent = '0:00';
    $('[data-act=rec]').textContent = 'Enregistrer'; $('[data-act=envoyer]').disabled = true; etat('');
    dlg.showModal();
  });
})();
