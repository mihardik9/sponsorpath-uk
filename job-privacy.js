(() => {
  'use strict';

  const cookieName = '__Host-uk-storage';
  const endpoint = '/api/job-views';
  const banner = document.getElementById('privacy-banner');
  const settings = document.getElementById('privacy-settings');
  const display = document.getElementById('privacy-current');
  const ga = window.sponsorpathAnalytics;
  let queue = Promise.resolve();
  let permissionVersion = 0;
  const seen = new Set();

  function preference() {
    const item = document.cookie.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='));
    const match = /^(v1\.(?:analytics|essential))\.(\d{10})$/.exec(item?.slice(cookieName.length + 1) || '');
    return match && Date.now()/1000-Number(match[2])<15552000 ? match[1] : null;
  }

  function showSettings(focus = false) {
    const current = preference();
    const google = ga?.preference();
    const traffic = ga?.trafficPreference?.();
    document.getElementById('privacy-analytics').checked=current==='v1.analytics';
    document.getElementById('privacy-google-only').checked=google==='allow';
    document.getElementById('privacy-traffic').checked=traffic==='allow';
    display.textContent = (current === 'v1.analytics' ? 'Job-view analytics: allowed. ' : current === 'v1.essential' ? 'Job-view analytics: off. ' : '') +
      (google === 'allow' ? 'Google Analytics: allowed. ' : google === 'deny' ? 'Google Analytics: off. ' : 'Google Analytics: not selected. ') +
      (traffic === 'allow' ? 'Vercel statistics: allowed.' : traffic === 'deny' ? 'Vercel statistics: off.' : 'Vercel statistics: not selected.');
    banner.hidden = false;
    settings.setAttribute('aria-expanded', 'true');
    if (focus) banner.querySelector('h2').focus();
  }

  function hideSettings() {
    banner.hidden = true;
    settings.setAttribute('aria-expanded', 'false');
    if (banner.contains(document.activeElement)) settings.focus();
  }

  function storePreference(analytics, google = false, traffic = false) {
    permissionVersion++;
    const value = analytics ? 'v1.analytics' : 'v1.essential';
    document.cookie = cookieName + '=' + value + '.' + Math.floor(Date.now()/1000) + '; Path=/; Secure; SameSite=Lax; Max-Age=15552000';
    if (!analytics) {
      seen.clear();
      queue = queue.then(() => fetch(endpoint, { method:'DELETE', credentials:'same-origin' })).catch(() => {});
    }
    ga?.setPreference(google);
    ga?.setTrafficPreference?.(traffic);
    hideSettings();
  }

  settings.addEventListener('click', () => banner.hidden ? showSettings(true) : hideSettings());
  document.getElementById('privacy-essential').addEventListener('click', () => storePreference(false));
  document.getElementById('privacy-all').addEventListener('click', () => storePreference(document.getElementById('privacy-analytics').checked,document.getElementById('privacy-google-only').checked,document.getElementById('privacy-traffic').checked));
  banner.addEventListener('keydown', event => { if (event.key === 'Escape') hideSettings(); });
  if (!preference() || !ga?.preference() || !ga?.trafficPreference?.()) showSettings();

  function publishCount(output, data) {
    if (!output.isConnected || !Number.isSafeInteger(data?.views) || data.views < 0) return;
    const label = data.views === 1 ? ' view' : ' views';
    output.textContent = new Intl.NumberFormat('en-GB').format(data.views) + label;
    output.hidden = false;
  }

  async function readCount(token, output) {
    try {
      const response = await fetch(endpoint + '?job=' + encodeURIComponent(token), { credentials:'omit' });
      if (response.ok) publishCount(output, await response.json());
    } catch {}
  }

  window.showJobViews = (job, output, opened) => {
    const token = job.viewToken;
    if (typeof token !== 'string') return;
    if (!opened || preference() !== 'v1.analytics' || seen.has(token)) {
      readCount(token, output);
      return;
    }
    const version = permissionVersion;
    queue = queue.then(async () => {
      if (version !== permissionVersion || preference() !== 'v1.analytics' || seen.has(token)) {
        await readCount(token, output);
        return;
      }
      const record = () => {
        if (version !== permissionVersion || preference() !== 'v1.analytics') return null;
        return fetch(endpoint, {
          method:'POST', credentials:'same-origin',
          headers:{ 'Content-Type':'application/json' },
          body:JSON.stringify({ job:token }),
          signal:AbortSignal.timeout(15000)
        });
      };
      const response = navigator.locks
        ? await navigator.locks.request('uk-job-analytics', record)
        : await record();
      if (!response?.ok) {
        await readCount(token, output);
        return;
      }
      seen.add(token);
      publishCount(output, await response.json());
    }).catch(() => readCount(token, output));
  };
})();
