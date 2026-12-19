/* The native host chooses the channel. The Store package has no GitHub client. */
(function (global) {
  'use strict';

  const valid = v => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v);
  function newer(latest, installed) {
    if (!valid(latest) || !valid(installed)) return false;
    const a = latest.split('.').map(Number), b = installed.split('.').map(Number);
    const i = a.findIndex((part, index) => part !== b[index]);
    return i >= 0 && a[i] > b[i];
  }

  function bind($, send, on, openDialog) {
    const key = 'wimap:release';
    const status = $('releaseStatus'), opt = $('autoCheck'), check = $('checkRelease');
    const badge = $('updateBadge'), link = $('openRelease'), setup = $('alertSetup');
    let installed, github = false, lastCheck = 0, latest = '';
    function save() {
      try { localStorage.setItem(key, JSON.stringify({ enabled: opt.checked, lastCheck, latest })); }
      catch { /* Settings only last for this session. */ }
    }
    function showResult() {
      badge.hidden = !newer(latest, installed);
      status.textContent = !badge.hidden ? 'Wimap ' + latest + ' is available.'
        : latest ? 'No newer stable release found on GitHub.'
        : 'Check GitHub for a newer stable release. This sends no map data.';
    }
    function request() {
      if (!github || check.disabled) return;
      check.disabled = true;
      status.textContent = 'Checking GitHub…';
      lastCheck = Date.now();
      save();
      send({ type: 'checkUpdates' });
    }
    function init(msg) {
      installed = msg.version;
      setup.hidden = true;
      github = msg.channel === 'github';
      $('installedVersion').textContent = 'Installed · ' + installed;
      $('releaseOptIn').hidden = check.hidden = !github;
      if (!github) {
        status.textContent = msg.channel === 'store' ? 'Microsoft Store manages your updates.' : 'Updates are unavailable in this preview.';
        link.hidden = msg.channel !== 'store';
        link.textContent = 'Open Microsoft Store';
        $('upgradeHint').textContent = link.hidden ? '' : 'To check manually, open Downloads or Library in Microsoft Store.';
        return;
      }
      $('upgradeHint').textContent = 'Run the new setup over your existing installation. For the portable edition, close Wimap and replace Wimap.exe.';
      try {
        const saved = JSON.parse(localStorage.getItem(key));
        setup.hidden = typeof saved?.enabled === 'boolean';
        opt.checked = saved?.enabled === true;
        if (Number.isFinite(saved?.lastCheck)) lastCheck = saved.lastCheck;
        if (valid(saved?.latest)) latest = saved.latest;
      } catch { /* No existing settings. */ }
      showResult();
      const age = Date.now() - lastCheck;
      if (opt.checked && (age < 0 || age >= 86400000)) request();
    }
    on(msg => {
      if (!github || msg.type !== 'release') return;
      check.disabled = false;
      if (!valid(msg.version)) {
        status.textContent = 'Couldn’t check GitHub. Try again later or open the releases page.';
        return;
      }
      latest = msg.version;
      save();
      showResult();
    });
    const open = () => {
      if (github && !setup.hidden) {
        setup.hidden = true;
        save();
      }
      openDialog($('updatesDlg'));
    };
    setup.onclick = open;
    badge.onclick = open;
    check.onclick = request;
    opt.onchange = () => { save(); if (opt.checked) request(); };
    link.onclick = () => send({ type: 'url', url: github
      ? 'https://github.com/Prism99-collab/Wimap/releases/latest'
      : 'https://apps.microsoft.com/detail/9PJP3PQ8LMVG' });
    return { init, open };
  }
  global.WimapUpdates = { bind, newer };
})(window);
