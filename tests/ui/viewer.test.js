const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
require('../../src/Wimap/ui/map.js');
require('../../src/Wimap/ui/viewer.js');

test('selecting a search hit reveals its hidden branch and opens its ancestors', () => {
  const map = Object.create(WMap.prototype);
  const parent = { open: false };
  const hit = { cat: 'apps', parent, kids: [] };
  const events = [];
  map.hiddenCats = new Set(['apps', 'files']);
  map.layout = () => events.push('layout');
  map.select = node => assert.equal(node, hit);
  map.centerOn = node => assert.equal(node, hit);
  map.view = { k: 1 };
  WimapViewer.prototype.focusNode.call({ map, renderLegend: () => events.push('legend') }, hit);
  assert.deepEqual(events, ['legend', 'layout']);
  assert.equal(parent.open, true);
  assert.deepEqual([...map.hiddenCats], ['files']);
});

test('streamed branches preserve filters while a fresh map clears filters and camera motion', () => {
  const map = Object.create(WMap.prototype);
  map.hiddenCats = new Set(['apps']);
  map.images = new Map();
  map.viewAnim = { from: {} };
  map.layout = map.fit = map.invalidate = () => {};
  map.setData({ n:'STUDIO' }, {}, { keepView:true });
  assert.equal(map.hiddenCats.has('apps'), true);
  map.setData({ n:'NEW-PC' });
  assert.equal(map.hiddenCats.size, 0);
  assert.equal(map.viewAnim, null);
});

function scanMap() {
  const map = Object.create(WMap.prototype);
  Object.assign(map, {
    hiddenCats: new Set(), images: new Map(), opts: { order: ['apps','files','system'] },
    prefs: { motion: false }, invalidate() {}, fit() {}
  });
  map.setData({ n: 'STUDIO', k: 'root', c: map.opts.order.map(ck => ({ ck, n: ck, pend: true })) });
  return map;
}

test('out-of-order branches keep previous nodes and finish without skipped placeholders', () => {
  const map = scanMap();
  const files = { ck: 'files', n: 'Files', c: [{ n: 'Project', c: [{ n: 'Notes' }] }] };
  map.putBranch(files, { first: 'data' });
  const folder = map.root.kids[1].kids[0];
  map.putBranch({ ck: 'apps', n: 'Apps' }, { second: 'data' });
  const data = map.finishScan({ keys: ['apps','files'], size: 42, machine: 'STUDIO' }, 3);
  assert.equal(map.root.kids[1].kids[0], folder);
  assert.equal(folder.open, true);
  assert.equal(map.root.total, 4);
  assert.equal(data.root.s, 42);
  assert.equal(data.root.c[1], files);
  assert.equal(data.icons.second, 'data');
  assert.equal(data.icons.first, 'data');
  assert.deepEqual(map.nodes.map(n => n.name), ['STUDIO','Apps','Files','Project','Notes']);
});

test('incomplete transport never passes a pending branch off as complete', () => {
  assert.throws(() => scanMap().finishScan({ keys: ['files'] }, 2), /interrupted/);
});

test('reverse search starts at last match and wraps correctly', () => {
  const v = Object.create(WimapViewer.prototype);
  Object.assign(v, { hits: [1,2,3], hitIx: -1, countEl: {}, focusNode(n) { this.picked = n; } });
  v.step(-1);
  assert.equal(v.picked, 3);
  v.step(1);
  assert.equal(v.picked, 1);
});
