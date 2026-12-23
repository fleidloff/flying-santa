import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canFullscreen, isFullscreen, toggleFullscreen } from '../js/fullscreen.js';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('no style rule reaches into a symbol from outside, because <use> blocks it', () => {
  const symbols = read('index.html').match(/<symbol[\s\S]*?<\/symbol>/g).join('');
  const selectors = [...read('style.css').matchAll(/([^{}]+)\{/g)].flatMap(([, list]) => list.trim().split(/,\s*/));
  for (const [, name] of symbols.matchAll(/class="([^"]+)"/g)) {
    assert.deepEqual(selectors.filter((s) => s.includes(`.${name}`) && s !== `.${name}`), []);
  }
});

function fakePage(names, result) {
  const calls = [];
  const doc = { [names.enabled]: true, documentElement: {} };
  doc.documentElement[names.enter] = function () {
    calls.push(['enter', this === doc.documentElement]);
    doc[names.element] = this;
    return result();
  };
  doc[names.exit] = function () {
    calls.push(['exit', this === doc]);
    doc[names.element] = null;
    return result();
  };
  return { doc, calls };
}

const standard = { enabled: 'fullscreenEnabled', element: 'fullscreenElement', enter: 'requestFullscreen', exit: 'exitFullscreen' };
const webkit = {
  enabled: 'webkitFullscreenEnabled', element: 'webkitFullscreenElement', enter: 'webkitRequestFullscreen', exit: 'webkitExitFullscreen',
};
for (const [name, names, result] of [
  ['standard', standard, () => Promise.resolve()],
  ['rejected', standard, () => Promise.reject(new TypeError('no'))],
  ['webkit without a promise', webkit, () => undefined],
]) {
  test(`fullscreen enters and leaves the whole page: ${name}`, async () => {
    const { doc, calls } = fakePage(names, result);
    assert.equal(canFullscreen(doc), true);
    toggleFullscreen(doc);
    assert.equal(isFullscreen(doc), true);
    toggleFullscreen(doc);
    assert.equal(isFullscreen(doc), false);
    assert.deepEqual(calls, [['enter', true], ['exit', true]]);
    await new Promise(setImmediate);
  });
}

test('fullscreen is not offered without the browser feature', () => {
  assert.equal(canFullscreen({ documentElement: {} }), false);
  assert.equal(canFullscreen({ fullscreenEnabled: false, documentElement: { requestFullscreen() {} } }), false);
});
