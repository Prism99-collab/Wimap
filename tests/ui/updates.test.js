const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
require('../../src/Wimap/ui/updates.js');
const { bind, newer } = WimapUpdates;

function app(channel, saved) {
  const controls = {}, requests = [];
  let receive;
  globalThis.localStorage = {
    getItem: () => saved === undefined ? null : JSON.stringify(saved),
    setItem: (_, value) => { saved = JSON.parse(value); },
  };
  const ui = bind(id => controls[id] ??= {}, msg => requests.push(msg), fn => { receive = fn; }, () => {});
  ui.init({ version:'1.0.4', channel });
  return { controls, requests, receive, cache: () => saved };
}

test('version comparison is numeric and stable only', () => {
  assert.equal(newer('1.0.10', '1.0.9'), true);
  assert.equal(newer('2.0.0', '1.99.9'), true);
  for (const v of ['1.0.3', '1.0.4', '0.9.9', '1.1.0-beta', 'dev', null])
    assert.equal(newer(v, '1.0.4'), false);
});

test('Store ignores cached GitHub preferences and only opens the Store listing', () => {
  const { controls, requests } = app('store', { enabled:true, lastCheck:0 });
  controls.checkRelease.onclick();
  assert.equal(controls.releaseOptIn.hidden, true);
  controls.openRelease.onclick();
  assert.deepEqual(requests, [{type:'url', url:'https://apps.microsoft.com/detail/9PJP3PQ8LMVG'}]);
});

test('first launch is offline, opt-in checks once, newer release remains visible on restart', () => {
  const a = app('github');
  assert.equal(a.requests.length, 0);
  a.controls.autoCheck.checked = true;
  a.controls.autoCheck.onchange();
  assert.deepEqual(a.requests, [{type:'checkUpdates'}]);
  a.receive({type:'release',version:'1.0.5'});
  const restart = app('github', a.cache());
  assert.equal(restart.requests.length, 0);
  assert.equal(restart.controls.updateBadge.hidden, false);
  const tomorrow = app('github', {...a.cache(), lastCheck:Date.now()-86400001});
  assert.deepEqual(tomorrow.requests, [{type:'checkUpdates'}]);
  tomorrow.controls.autoCheck.checked = false;
  tomorrow.controls.autoCheck.onchange();
  assert.deepEqual(app('github', {...tomorrow.cache(),lastCheck:0}).requests, []);
});

test('failure permits retry, older releases do not trigger an upgrade', () => {
  const a = app('github');
  a.controls.checkRelease.onclick();
  a.controls.checkRelease.onclick();
  assert.equal(a.requests.length, 1);
  a.receive({type:'release',unavailable:true});
  assert.equal(a.controls.checkRelease.disabled, false);
  a.controls.checkRelease.onclick();
  a.receive({type:'release',version:'1.0.3'});
  assert.equal(a.controls.updateBadge.hidden, true);
  a.controls.openRelease.onclick();
  assert.equal(a.requests.at(-1).url, 'https://github.com/Prism99-collab/Wimap/releases/latest');
});

test('the GitHub alert invitation is dismissible and never opts anyone in', () => {
  const a = app('github');
  assert.equal(a.controls.alertSetup.hidden, false);
  a.controls.alertSetup.onclick();
  assert.deepEqual(a.requests, []);
  assert.equal(a.cache().enabled, false);
  assert.equal(app('github', a.cache()).controls.alertSetup.hidden, true);
  assert.equal(app('store').controls.alertSetup.hidden, true);
  assert.equal(app('preview').controls.alertSetup.hidden, true);
});

test('upgrading to the advertised build clears the cached newer-version badge', () => {
  const a = app('github', { enabled:true, lastCheck:Date.now(), latest:'1.0.4' });
  assert.equal(a.controls.updateBadge.hidden, true);
  assert.deepEqual(a.requests, []);
});
