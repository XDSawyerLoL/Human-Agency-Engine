// Fonction « renoncer au contrat ici » : envoie la déclaration au site, qui l'enregistre avec la date et l'heure.
// Si le site ne confirme pas l'enregistrement, la page le dit et propose l'envoi par mail : aucune déclaration ne se perd.
(() => {
  const el = id => document.getElementById(id);
  const form = el('rt-form');
  if (!form) return;
  const bouton = form.querySelector('button[type="submit"]');
  const CHAMPS = { nom_invalide: 'Écrivez votre prénom et votre nom avec des lettres seulement.', email_invalide: 'Une des deux adresses e-mail est refusée.', date_invalide: 'La date de la commande est refusée.' };

  const montrer = bloc => {
    for (const id of ['rt-recu', 'rt-secours']) el(id).hidden = id !== bloc;
    el(bloc).scrollIntoView({ block: 'center' });
    el(bloc).focus({ preventScroll: true });
  };

  const secours = (d, raison) => {
    const message = [
      'Bonjour,',
      '',
      'Je vous notifie ma rétractation du contrat portant sur la Masterclass Vidéo IA Souveraine (99 €).',
      '',
      `Prénom et nom : ${d.nom}`,
      `E-mail utilisé pour le paiement : ${d.achat}`,
      `Date de la commande : ${d.date.split('-').reverse().join('/')}`,
      `Accusé de réception à envoyer à : ${d.accuse}`,
      `Déclaration confirmée le : ${new Date().toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}`
    ].join('\n');
    el('rt-raison').textContent = raison;
    el('rt-texte').textContent = message;
    el('rt-mail').href = 'mailto:Helene.V@quanticsillage.com?subject=' +
      encodeURIComponent('Rétractation : Masterclass') + '&body=' + encodeURIComponent(message.replace(/\n/g, '\r\n'));
    montrer('rt-secours');
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const d = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    const arret = new AbortController();
    const minuteur = setTimeout(() => arret.abort(), 25_000);
    bouton.disabled = true;
    try {
      const rep = await fetch('/api/masterclass/retractation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), signal: arret.signal
      });
      const r = await rep.json();
      if (rep.status === 201 && r.ok && r.numero) {
        el('rt-quand').textContent = r.date_heure;
        el('rt-numero').textContent = r.numero;
        el('rt-declaration').textContent = r.declaration;
        form.hidden = true;
        montrer('rt-recu');
      } else {
        secours(d, CHAMPS[r.error] ? `${CHAMPS[r.error]} Corrigez puis confirmez à nouveau.` : "Le site n'a pas pu enregistrer votre déclaration.");
      }
    } catch {
      secours(d, "Le site n'a pas confirmé l'enregistrement de votre déclaration.");
    } finally {
      clearTimeout(minuteur);
      bouton.disabled = false;
    }
  });
})();
