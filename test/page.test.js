// Page integrity: the HTML, the scripts it loads and the ids app.js uses agree.
// (A headless-browser smoke test is on the roadmap; see docs/prompts/01-browser-smoke-test.md.)
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const html = read('index.html');
const app = read('src/app.js');

describe('index.html', () => {
  it('loads every browser script in src/, as classic scripts that exist', () => {
    const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.ok(!/type="module"/.test(html), 'module scripts break when opened from file://');
    srcs.forEach((s) => assert.ok(existsSync(new URL(s, root)), s));
    const browserFiles = readdirSync(new URL('src/', root))
      .filter((f) => f.endsWith('.js') && f !== 'node.js')
      .map((f) => 'src/' + f);
    assert.deepEqual(srcs.slice().sort(), browserFiles.sort());
    assert.equal(srcs[srcs.length - 1], 'src/app.js', 'app.js loads last');
  });

  it('has every element id that app.js looks up, and no duplicate ids', () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'duplicate id');
    const used = new Set([...app.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
    for (const v of ['squad', 'teams', 'match']) {
      used.add('view-' + v).add('tab-' + v);
    }
    for (const id of used) {
      assert.ok(ids.includes(id), 'missing #' + id);
    }
  });

  it('gives every form control a label', () => {
    const controls = [...html.matchAll(/<(input|select|textarea)\b[^>]*>/g)].map((m) => ({ tag: m[0], at: m.index }));
    for (const c of controls) {
      const before = html.slice(0, c.at);
      const insideLabel = before.lastIndexOf('<label') > before.lastIndexOf('</label>');
      assert.ok(insideLabel || /aria-label=/.test(c.tag), 'unlabelled control: ' + c.tag);
    }
  });

  it('never writes untrusted text with innerHTML', () => {
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(app));
  });
});

describe('examples and the bundled sample', () => {
  it('ship synthetic squads that the sample mirrors', async () => {
    const { Futsal: F } = await import('../src/node.js');
    const csv = read('examples/tuesday-five-a-side.csv');
    assert.deepEqual(F.io.fromCSV(F.sampleCSV).players, F.io.fromCSV(csv).players);
    for (const f of readdirSync(new URL('examples/', root)).filter((x) => /\.(csv|json|txt)$/.test(x))) {
      const squad = F.io.parseAny(read('examples/' + f), f);
      assert.ok(squad.players.length >= 10, f);
      const result = F.balance.splitTeams(squad.players, {
        teams: 2,
        seed: 'x',
        together: squad.together,
        apart: squad.apart,
      });
      assert.equal(result.brokenRules, 0, f);
    }
  });
});
