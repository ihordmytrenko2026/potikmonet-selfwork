(() => {
  const id = window.potikMeasurementId;
  if (!/^G-[A-Z0-9]{6,15}$/.test(id || '')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'goal-link';
  button.textContent = 'Дозволити аналітику';
  document.querySelector('.page-footer > div').append(button);
  let loaded = false;
  const analyticsKey = 'potik-analytics';

  function update(enabled) {
    window['ga-disable-' + id] = !enabled;
    button.textContent = enabled ? 'Вимкнути аналітику' : 'Дозволити аналітику';
    button.setAttribute('aria-pressed', String(enabled));
    if (!enabled || loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', id, { page_location: location.origin + location.pathname,
      allow_google_signals: false, allow_ad_personalization_signals: false });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }

  try { update(localStorage.getItem(analyticsKey) === 'yes'); }
  catch { update(false); }
  button.addEventListener('click', () => {
    const enabled = button.getAttribute('aria-pressed') !== 'true';
    try { localStorage.setItem(analyticsKey, enabled ? 'yes' : 'no'); } catch {}
    update(enabled);
  });
})();
