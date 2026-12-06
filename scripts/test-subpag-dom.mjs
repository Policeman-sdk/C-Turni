// Test §50/§51 — struttura DOM delle schermate dedicate (senza browser)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const css  = readFileSync('style.css', 'utf8');
const js   = readFileSync('app.js', 'utf8');

function countId(id) {
  const re = new RegExp('id="' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"', 'g');
  return (html.match(re) || []).length;
}

// ---- parser a stack: catena degli antenati per id ----
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
const VOID = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const stack = []; const chain = {};
let m;
while ((m = TAG.exec(html))) {
  const [, close, tag, attrs, selfClose] = m;
  const name = tag.toLowerCase();
  if (close) {
    let idx = -1;
    for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === name) { idx = i; break; }
    if (idx >= 0) stack.length = idx;
    continue;
  }
  const idm = /id="([^"]+)"/.exec(attrs || '');
  const cls = /class="([^"]*)"/.exec(attrs || '');
  if (idm) chain[idm[1]] = stack.map(s => s.tag + (s.id ? '#' + s.id : (s.cls ? '.' + s.cls.split(' ')[0] : '')));
  if (!selfClose && !VOID.has(name)) stack.push({ tag: name, id: idm ? idm[1] : '', cls: cls ? cls[1] : '' });
}
const chainOf = id => (chain[id] || []).join('>');

// 1) ID univoci
for (const id of ['salv-disponibili', 'salv-hd-tot', 'salv-mese-corrente', 'salv-mesi-passati',
                  'salv-pagati', 'straord-detail', 'ferie-pool-list', 'ferie-summary',
                  'studio-rimanenti', 'studio-dettaglio', 'studio-progress',
                  'rep-tab-straord', 'sec-ferie', 'subpag-straord', 'subpag-ferie',
                  'subpag-superadmin', 'sa-nav', 'sa-content']) {
  assert.equal(countId(id), 1, 'id duplicato o mancante: ' + id);
}

// 2) le schermate sono .pag DENTRO .cont (come le altre pagine)
for (const id of ['pag-dash', 'pag-imp', 'subpag-straord', 'subpag-ferie', 'subpag-superadmin']) {
  assert.ok(chainOf(id).includes('main.cont'), id + ' non è dentro .cont: ' + chainOf(id));
}
assert.ok(/<div id="subpag-straord" class="pag">/.test(html), '#subpag-straord è .pag');
assert.ok(/<div id="subpag-ferie" class="pag">/.test(html), '#subpag-ferie è .pag');
assert.ok(/<div id="subpag-superadmin" class="pag">/.test(html), '#subpag-superadmin è .pag');
assert.ok(html.indexOf('id="subpag-ferie"') < html.search(/<\/main>/), 'le schermate devono precedere </main>');
assert.ok(html.indexOf('id="subpag-superadmin"') < html.search(/<\/main>/),
  '#subpag-superadmin deve precedere </main>');

// 3) contenuto reale visibile dentro le schermate
assert.ok(/<div id="rep-tab-straord" style="display:block">/.test(html), 'pannello straordinari visibile');
assert.ok(/<div id="sec-ferie" class="imp-sub open">/.test(html), 'sezione ferie visibile (.open)');
assert.ok(html.indexOf('id="rep-tab-straord"') > html.indexOf('id="subpag-straord-body"'), 'pannello dentro il body della schermata');
assert.ok(html.indexOf('id="sec-ferie"') > html.indexOf('id="subpag-ferie-body"'), 'sezione ferie dentro il body della schermata');

// 4) niente vecchio menu
assert.equal(/toggleImpSec\('sec-ferie'/.test(html), false, 'vecchio toggle ferie ancora presente');
assert.equal(countId('arr-ferie'), 0, 'vecchia riga Ferie & Licenze ancora presente');

// 5) CSS: visibilità forzata ad alta specificità
assert.ok(/#pg-app \.cont > #subpag-straord\.on[\s\S]{0,150}display:\s*block\s*!important/.test(css),
  'manca la regola CSS che forza display:block su #subpag-straord.on');
assert.ok(/#pg-app \.cont > #subpag-ferie\.on/.test(css), 'manca la regola CSS per #subpag-ferie.on');
assert.ok(/#pg-app \.cont > #subpag-superadmin\.on/.test(css), 'manca la regola CSS per #subpag-superadmin.on');
assert.ok(/\.subpag-empty/.test(css), 'manca lo stile del messaggio di riserva');

// 6) JS: router esposto su window + fallback + classe .on
for (const fn of ['apriSubpagStraord', 'apriSubpagFerie', 'chiudiSubpagImp']) {
  assert.ok(new RegExp('window\\.' + fn + '\\s*=').test(js), fn + ' non è esposta su window');
  assert.ok(new RegExp('function ' + fn + '\\s*\\(').test(js), fn + ' non è definita');
}
assert.ok(/_subpagFallback\(/.test(js), 'manca il fallback anti-schermo-vuoto');
assert.ok(/classList\.add\('on'\)/.test(js), 'il router deve usare la classe .on');

// 7) §52 — nessun residuo del tab Straordinari in Report & Statistiche
assert.equal(/class="rep-tab"[^>]*>\s*⏱️?\s*Straordinari/i.test(html), false, 'tab Straordinari ancora presente nel Report');
assert.equal(countId('rep-straord-moved'), 0, 'placeholder del vecchio tab ancora nel DOM');
const repBlock = html.slice(html.indexOf('id="rep-tabs"'), html.indexOf('id="rep-tab-turni"'));
assert.equal(/straord/i.test(repBlock), false, 'la tab bar del Report cita ancora straordinari');
assert.ok(/tab === 'straord'[\s\S]{0,160}apriSubpagStraord/.test(js),
  'switchRepTab non reindirizza più a apriSubpagStraord');
assert.equal(/rep-straord-moved/.test(js), false, 'app.js cita ancora il placeholder rimosso');

console.log('Test struttura schermate dedicate (§50/§51/§52): OK');
