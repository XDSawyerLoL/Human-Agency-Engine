// Fonction « renoncer au contrat ici » : prépare la déclaration dans la messagerie de l'acheteur. Rien n'est enregistré sur le site.
(() => {
  const form = document.getElementById('rt-form');
  const suite = document.getElementById('rt-suite');
  const texte = document.getElementById('rt-texte');
  if (!form || !suite || !texte) return;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const d = new FormData(form);
    const v = nom => String(d.get(nom) || '').trim();
    const fr = iso => iso.split('-').reverse().join('/');
    const message = [
      'Bonjour,',
      '',
      'Je vous notifie ma rétractation du contrat portant sur la Masterclass Vidéo IA Souveraine (99 €).',
      '',
      `Prénom et nom : ${v('nom')}`,
      `E-mail utilisé pour le paiement : ${v('achat')}`,
      `Date de la commande : ${fr(v('date'))}`,
      `Accusé de réception à envoyer à : ${v('accuse')}`,
      `Déclaration confirmée le : ${new Date().toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}`
    ].join('\n');
    texte.textContent = message;
    suite.hidden = false;
    suite.scrollIntoView({ block: 'center' });
    location.href = 'mailto:Helene.V@quanticsillage.com?subject=' +
      encodeURIComponent('Rétractation : Masterclass') + '&body=' + encodeURIComponent(message.replace(/\n/g, '\r\n'));
  });
})();
