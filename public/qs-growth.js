// Quantic Sillage — Suivi comportemental souverain (RGPD, 0 cookie, 0 tracker tiers) & capture email
(() => {
  if (window.__qsGrowthLoaded) return;
  window.__qsGrowthLoaded = true;

  const pagePath = (location.pathname || '/').replace(/\/+$/, '') || '/';
  const isMobile = window.innerWidth <= 768;

  function sendPulse(payload) {
    try {
      const body = JSON.stringify({ path: pagePath, device: isMobile ? 'mobile' : 'desktop', ...payload });
      if (navigator.sendBeacon) {
        const blob = new Blob([body], { type: 'application/json' });
        navigator.sendBeacon('/api/qs/pulse', blob);
      } else {
        fetch('/api/qs/pulse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
      }
    } catch (_) {}
  }

  // 1. Pageview anonyme (domaine referrer uniquement, jamais d'URL privée)
  let refHost = '';
  try {
    if (document.referrer) refHost = new URL(document.referrer).hostname;
  } catch (_) {}
  sendPulse({ type: 'pageview', refHost });

  // 2. Paliers de profondeur de lecture (25 / 50 / 75 / 100 %) pour repérer où les visiteurs décrochent
  const sentDepths = new Set();
  const checkScroll = () => {
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.round((window.scrollY / maxScroll) * 100));
    for (const step of [25, 50, 75, 100]) {
      if (pct >= step && !sentDepths.has(step)) {
        sentDepths.add(step);
        sendPulse({ type: 'scroll', depth: step });
      }
    }
  };
  window.addEventListener('scroll', checkScroll, { passive: true });
  setTimeout(checkScroll, 1500);

  // 3. Suivi des clics sur CTA clés (Stripe checkout, Quantic ID, Masterclass, Offres, Contact)
  document.addEventListener('click', (ev) => {
    const el = ev.target?.closest?.('a, button');
    if (!el) return;
    const explicit = el.getAttribute('data-qs-cta');
    const href = el.getAttribute('href') || '';
    let label = explicit || '';
    if (!label && /buy\.stripe\.com/i.test(href)) label = 'stripe_checkout';
    else if (!label && /^\/quantic\/?/i.test(href)) label = 'nav_quantic_id';
    else if (!label && /^\/masterclass\/?/i.test(href)) label = 'nav_masterclass';
    else if (!label && /^\/plans\/?/i.test(href)) label = 'nav_plans';
    else if (!label && /^\/contact\/?/i.test(href)) label = 'nav_contact';
    if (label) sendPulse({ type: 'cta_click', cta: `${label}@${pagePath}` });
  }, { passive: true });

  // 4. Formulaire souverain de capture email (RGPD explicite, honeypot anti-spam, zéro rechargement)
  document.querySelectorAll('[data-qs-lead-form]').forEach((form) => {
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const emailEl = form.querySelector('input[name="email"]');
      const consentEl = form.querySelector('input[name="consent"]');
      const interestEl = form.querySelector('select[name="interest"], input[name="interest"]');
      const honeyEl = form.querySelector('input[name="website"]');
      const statusEl = form.querySelector('[data-qs-lead-status]');
      const submitBtn = form.querySelector('button[type="submit"]');

      const email = String(emailEl?.value || '').trim();
      const consent = Boolean(consentEl?.checked);
      const interest = String(interestEl?.value || 'quantic_id');
      const website = String(honeyEl?.value || '');

      const setMsg = (txt, isErr = false) => {
        if (!statusEl) return;
        statusEl.textContent = txt;
        statusEl.style.color = isErr ? '#ff7b93' : '#00ffaa';
      };

      if (!email) { setMsg('Merci de saisir votre adresse e-mail.', true); return; }
      if (!consent) { setMsg('Cochez la case de consentement pour valider.', true); return; }

      if (submitBtn) submitBtn.disabled = true;
      setMsg('Enregistrement en cours…');
      try {
        const res = await fetch('/api/qs/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, interest, page: pagePath, consent, website }),
        });
        const j = await res.json().catch(() => ({ ok: false, error: 'Réponse invalide.' }));
        if (res.ok && j.ok) {
          setMsg(j.message || 'Inscription confirmée.', false);
          if (emailEl) emailEl.value = '';
          sendPulse({ type: 'lead_submit', cta: interest });
        } else {
          setMsg(j.error || 'Impossible d’enregistrer pour le moment.', true);
        }
      } catch (_) {
        setMsg('Connexion temporairement indisponible. Réessayez dans un instant.', true);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  });
})();
