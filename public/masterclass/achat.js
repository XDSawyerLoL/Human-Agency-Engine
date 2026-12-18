// Parcours d'achat de la Masterclass : information sur la rétractation, case de renonciation, puis Stripe.
(() => {
  const CHECKOUT_URL = 'https://buy.stripe.com/00w7sM8163uI4fxfuC8k800';
  const VERSION_TEXTE = 'v1'; // à changer à chaque modification du texte de la case ou de l'information
  const bloc = document.getElementById('mc-achat');
  const bouton = document.getElementById('mc-checkout-btn');
  const erreur = document.getElementById('mc-erreur');
  const coche = document.getElementById('mc-renonciation');
  if (!bloc || !bouton || !erreur || !coche) return;

  const enLigne = bloc.dataset.modules === 'en-ligne';
  bloc.querySelectorAll('[data-si]').forEach(el => {
    el.hidden = el.dataset.si !== (enLigne ? 'en-ligne' : 'a-venir');
  });
  coche.checked = false; // jamais pré-cochée, même après un retour arrière
  addEventListener('pageshow', () => { coche.checked = false; });
  coche.addEventListener('change', () => { erreur.textContent = ''; });

  // Trace du choix, jointe au paiement dans Stripe (client_reference_id). Aucune donnée personnelle.
  const reference = () => {
    const quand = new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/:/g, '-');
    return `${enLigne ? 'renonciation-cochee' : 'retractation-14-jours'}_${VERSION_TEXTE}_${quand}`;
  };

  bouton.addEventListener('click', () => {
    if (enLigne && !coche.checked) {
      erreur.textContent = 'Pour un accès immédiat, cochez la case ci-dessus. Sinon, écrivez-nous pour garder vos 14 jours.';
      coche.focus();
      return;
    }
    location.assign(`${CHECKOUT_URL}?client_reference_id=${reference()}`);
  });
})();
