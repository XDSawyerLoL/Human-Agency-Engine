/* Demande de rendez-vous des acheteurs de la Masterclass. Rien n'est enregistre sur le site : la demande part par e-mail. */
(() => {
  const HEURES = ['18 h 30', '19 h 00', '19 h 30', '20 h 00'];          // rendez-vous de 30 min, fin a 20 h 30
  const FERMES = ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-24', '12-25', '12-31'];
  const DELAI = 2, JOURS = 15;                                          // jours d'avance, jours ouvres proposes
  const jours = (maintenant = new Date()) => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(maintenant).split('-').map(Number), out = [];
    for (let i = DELAI; out.length < JOURS && i < 90; i++) {
      const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + i, 12)), s = d.getUTCDay(), md = d.toISOString().slice(5, 10);
      if (s === 0 || s === 6 || FERMES.includes(md)) continue;
      out.push(new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(d));
    }
    return out;
  };
  if (typeof module !== 'undefined') { module.exports = { jours, HEURES }; return; }
  const $ = (id) => document.getElementById(id), form = $('rv-form'); if (!form) return;
  for (const id of ['rv-un', 'rv-deux']) {
    const s = $(id); s.append(new Option('Choisir un créneau', ''));
    for (const j of jours()) { const g = document.createElement('optgroup'); g.label = j; for (const h of HEURES) g.append(new Option(`${j}, ${h}`, `${j}, ${h}`)); s.append(g); }
  }
  const verifier = () => $('rv-deux').setCustomValidity($('rv-un').value && $('rv-un').value === $('rv-deux').value ? 'Choisissez un créneau différent du premier.' : '');
  $('rv-un').onchange = $('rv-deux').onchange = verifier;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const texte = `Bonjour,\n\nJe suis inscrit à la Masterclass et je demande mon rendez-vous de 30 minutes en visio avec Valentin.\n\nPremier choix : ${$('rv-un').value} (heure de Paris)\nDeuxième choix : ${$('rv-deux').value} (heure de Paris)\n\nCe que je veux régler : ${$('rv-sujet').value.trim()}\n\nMerci`;
    $('rv-message').textContent = texte; $('rv-suite').hidden = false;
    location.href = `mailto:Helene.V@quanticsillage.com?subject=${encodeURIComponent('RDV Masterclass')}&body=${encodeURIComponent(texte.replace(/\n/g, '\r\n'))}`;
  });
  $('rv-copier').onclick = async () => { try { await navigator.clipboard.writeText($('rv-message').textContent); $('rv-copier').textContent = 'Message copié'; } catch { $('rv-copier').textContent = 'Sélectionnez le texte pour le copier'; } };
})();
