// Scheiben-Skripte (ui#77): Ein nicht ersetztes {{SLICE}} gilt wie leer – die Vorlage bleibt dann ganz,
// statt Kopf und Rahmen zu verlieren. Aufruf: node tests/slice.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const VORLAGEN = [
  ['templates/buecherregal.html', 'gw-regal'],
  ['templates/kapitelansicht.html', 'gw-kapitel'],
  ['templates/projektuebersicht.html', 'gw-frame']
];

/* Das Scheiben-Skript einer Vorlage: der Block, der `data-slice` auswertet. */
function scheibenSkript(datei){
  const text = fs.readFileSync(path.join(__dirname, '..', datei), 'utf8');
  const bloecke = text.match(/<script>[\s\S]*?<\/script>/g) || [];
  const block = bloecke.find(b => b.includes('dataset.slice'));
  assert.ok(block, 'Scheiben-Skript in ' + datei + ' gefunden');
  const ab = block.indexOf('// Scheiben');
  assert.ok(ab > 0, 'Scheiben-Abschnitt in ' + datei + ' gefunden');
  const rest = block.slice(ab), ende = rest.indexOf('\n})();');
  assert.ok(ende > 0, 'Ende des Scheiben-Abschnitts in ' + datei + ' gefunden');
  return rest.slice(0, ende + 5);
}

/* Nachgestellte Seite: Rahmen mit Scheibe, Kopfknoten und Elternknoten. */
function seite(id, slice){
  const entfernt = [];
  const knoten = name => ({name, remove(){ entfernt.push(name); }});
  const rahmen = {
    dataset: {slice},
    style: {},
    parentNode: {style: {}},
    querySelectorAll(sel){
      if (sel.includes('data-gw-head')) return [knoten('kopf')];
      if (sel.includes('data-gw-sections')) return [knoten('abschnitte')];
      if (sel.includes('data-gw-tail')) return [knoten('ende')];
      if (sel.includes('border-top')) return [{style:{}}];
      return [];
    }
  };
  const ctx = {document: {getElementById: id2 => id2 === id ? rahmen : null}};
  return {ctx, rahmen, entfernt};
}

for (const [datei, id] of VORLAGEN){
  const skript = scheibenSkript(datei);

  // 1. Nicht ersetztes {{SLICE}}: wie leer, nichts wird entfernt oder umgestellt
  let s = seite(id, '{{SLICE}}');
  vm.runInNewContext(skript, s.ctx);
  assert.deepEqual(s.entfernt, [], datei + ': ohne Wert bleibt die Vorlage ganz');
  assert.deepEqual(Object.keys(s.rahmen.style), [], datei + ': ohne Wert bleibt der Rahmen unverändert');
  assert.deepEqual(Object.keys(s.rahmen.parentNode.style), [], datei + ': ohne Wert bleibt der Rand unverändert');

  // 2. Leere Scheibe verhält sich genauso
  s = seite(id, '');
  vm.runInNewContext(skript, s.ctx);
  assert.deepEqual(s.entfernt, [], datei + ': leere Scheibe entfernt nichts');

  // 3. Eine echte Scheibe wirkt weiter: Kopf und Rahmen fallen weg
  s = seite(id, 'ende');
  vm.runInNewContext(skript, s.ctx);
  assert.ok(s.entfernt.includes('kopf'), datei + ': die Endscheibe entfernt den Kopf');
  assert.equal(s.rahmen.style.cssText, 'display:flex;flex-direction:column;gap:var(--gap-md)',
    datei + ': die Endscheibe stellt den Rahmen um');
}

console.log('slice.test.cjs: ok');
