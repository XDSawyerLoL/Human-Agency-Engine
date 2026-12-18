// Textes des mails de la Masterclass (confirmation de commande, accusé de réception d'une rétractation) et calcul des délais.
// Aucun envoi ici : src/masterclass_contrats.js (site) et C:\agents\hq\masterclass_mails.py (PC, secours) envoient ces textes tels quels.
import fs from 'node:fs';

const SITE = 'https://quanticsillage.com';
const ACCES = `${SITE}/masterclass/merci-ff0b20aabac0ab31aeb6a4fd/`;
const RENONCER = `${SITE}/masterclass/retractation/#renoncer`;
export const CONTACT = 'Helene.V@quanticsillage.com';
const JOUR = 86_400_000;

const VENDEUR = new URL('./masterclass_vendeur.json', import.meta.url);
const PAGE = new URL('../public/masterclass/index.html', import.meta.url);

// Informations que seul Valentin peut donner. Tant qu'il en manque une, aucune confirmation de commande ne part.
export function lireVendeur() {
  const v = JSON.parse(fs.readFileSync(process.env.QS_MASTERCLASS_VENDEUR || VENDEUR, 'utf8'));
  return { v, manque: Object.keys(v).filter(k => !String(v[k] || '').trim()) };
}

// Seule source : l'attribut data-modules du bloc d'achat de la page de vente (pas les commentaires, qui citent les deux valeurs).
export const videosEnLigne = () => /<div id="mc-achat"[^>]*\bdata-modules="en-ligne"/.test(fs.readFileSync(process.env.QS_MASTERCLASS_PAGE || PAGE, 'utf8'));

export const dateJour = d => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(new Date(d)).replace(/^1 /, '1er ');
export const dateHeure = d => `${dateJour(d)} à ${new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(d))} (heure de Paris)`;
// Jour civil à Paris, représenté à midi UTC pour compter des jours sans souci de changement d'heure.
const jourParis = d => new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(d))}T12:00:00Z`);

function ferie(d) {
  const a = d.getUTCFullYear();
  const c = Math.floor(a / 100), n = a % 19, k = Math.floor((c - 17) / 25);
  let i = (c - Math.floor(c / 4) - Math.floor((c - k) / 3) + 19 * n + 15) % 30;
  i -= Math.floor(i / 28) * (1 - Math.floor(i / 28) * Math.floor(29 / (i + 1)) * Math.floor((21 - n) / 11));
  const l = i - ((a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7);
  const mois = 3 + Math.floor((l + 40) / 44);
  const paques = Date.UTC(a, mois - 1, l + 28 - 31 * Math.floor(mois / 4), 12);
  const fixes = ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'];
  return fixes.includes(d.toISOString().slice(5, 10)) || [1, 39, 50].some(j => paques + j * JOUR === d.getTime());
}

// 14 jours à partir du lendemain de la commande ; fin un samedi, un dimanche ou un jour férié : premier jour ouvrable suivant (L221-19).
export function finRetractation(commande) {
  let d = new Date(jourParis(commande).getTime() + 14 * JOUR);
  while ([0, 6].includes(d.getUTCDay()) || ferie(d)) d = new Date(d.getTime() + JOUR);
  return d;
}
// Remboursement au plus tard 14 jours après l'information du vendeur (L221-24).
export const finRemboursement = recu => new Date(jourParis(recu).getTime() + 14 * JOUR);

export function texteDeclaration(d) {
  return [
    'Je vous notifie ma rétractation du contrat portant sur la Masterclass Vidéo IA Souveraine (99 €).',
    `Prénom et nom : ${d.nom}`,
    `E-mail utilisé pour le paiement : ${d.achat}`,
    `Date de la commande indiquée : ${d.date.split('-').reverse().join('/')}`,
    `Accusé de réception à envoyer à : ${d.accuse}`
  ].join('\n');
}

export function mailAccuse(r) {
  return {
    sujet: 'Accusé de réception de votre rétractation : Masterclass Quantic Sillage',
    texte: `Bonjour,

Nous avons bien reçu votre déclaration de rétractation.

Date et heure de réception : ${dateHeure(r.recu_le)}
Numéro : ${r.id}

Votre déclaration :
---
${texteDeclaration(r.donnees)}
---

Et maintenant : nous vérifions votre commande. Si votre droit de rétractation s'applique, nous vous remboursons la totalité de la somme payée au plus tard le ${dateJour(finRemboursement(r.recu_le))}, par le même moyen de paiement. Vous n'avez rien d'autre à faire.

Une question, ou cette demande ne vient pas de vous ? Écrivez à ${CONTACT}.
Gardez ce mail : il prouve la date et le contenu de votre déclaration.

Quantic Sillage
Message automatique.
`
  };
}

export function mailConfirmation(r) {
  const { v, manque } = lireVendeur();
  if (manque.length) return { manque };
  const c = r.donnees, enLigne = videosEnLigne();
  const livraison = enLigne
    ? 'le kit et les 5 modules vidéo sont disponibles tout de suite.'
    : `le kit est disponible tout de suite. Les 5 modules vidéo seront en ligne au plus tard le ${dateJour(v.date_videos)}.`;
  const droit = c.choix === 'renonciation'
    ? `Votre renonciation : le ${dateHeure(c.choix_le)}, avant de payer, vous avez coché la case suivante : « Je demande l'accès immédiat à la Masterclass (kit et vidéos), avant la fin du délai de rétractation de 14 jours, et je reconnais que je perdrai ainsi mon droit de rétractation. » Nous confirmons cet accord. Votre accès étant ouvert, vous ne pouvez plus vous rétracter (article L. 221-28, 13° du Code de la consommation). Vos garanties légales restent entières.`
    : `Votre droit de rétractation : vous pouvez annuler pendant 14 jours à partir du lendemain de votre commande, donc jusqu'au ${dateJour(finRetractation(c.commande_le))} inclus, sans donner de raison et sans frais. Télécharger le kit ne vous fait pas perdre ce droit. Nous vous remboursons les 99 € au plus tard 14 jours après avoir été informés, par le même moyen de paiement.
Pour annuler : ${RENONCER}, ou répondez à ce mail. Si vous utilisez la fonction en ligne, vous recevrez un accusé de réception par mail, avec le contenu, la date et l'heure de votre déclaration.

Modèle de formulaire de rétractation (facultatif) :
À l'attention de Quantic Sillage, ${v.adresse}, ${CONTACT} : je vous notifie ma rétractation du contrat portant sur la Masterclass Vidéo IA Souveraine. Commandé le : … Nom : … Adresse : … Date : …`;
  return {
    sujet: `${c.essai ? '[ESSAI] ' : ''}Confirmation de votre commande : Masterclass Quantic Sillage`,
    texte: `Bonjour,

Nous confirmons votre commande du ${dateHeure(c.commande_le)}, référence ${c.reference}.

Produit : Masterclass Vidéo IA Souveraine, soit un Kit Windows à télécharger et 5 modules vidéo.
Prix : 99 €, payé en une fois. TVA non applicable, art. 293 B du CGI.
Livraison : ${livraison}
Votre accès : ${ACCES}

${droit}

Vendeur : Quantic Sillage, ${v.statut_siren}, ${v.adresse}, ${v.telephone}, ${CONTACT}.
Garanties légales : conformité des contenus numériques (articles L. 224-25-12 et suivants du Code de la consommation) et vices cachés (articles 1641 à 1649 du Code civil).
Médiateur de la consommation : ${v.mediateur}.

Quantic Sillage
Message automatique. Pour nous écrire, répondez à ce mail.
`
  };
}

export const mailDe = r => (r.type === 'retractation' ? mailAccuse(r) : mailConfirmation(r));
