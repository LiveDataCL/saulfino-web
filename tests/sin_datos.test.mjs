// node --test tests/   (no packages needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QUEDAN, revisar, revisarTexto } from '../scripts/revisar.mjs';
const RAIZ = fileURLToPath(new URL('..', import.meta.url));

test('no new shop data in the code', () => assert.deepEqual(revisar(RAIZ), []));
test('no price is on the allowed list', () => assert.ok(!Object.values(QUEDAN).some((k) => 'un precio' in k)));
test('sees each kind of data', () => {
  for (const t of ["{name:'X', price:13000}", '<b>$13.000</b>', "const WA = '56900000000'", "f('https://otra.example/x')", 'src="data:image/png;base64,' + 'A'.repeat(60) + '"', "s01: {time:''}", "tenant: 'uno'"]) assert.ok(revisarTexto(t).length, t);
});
test('a price or one more phone fails; one fewer asks to lower the number', () => {
  const d = mkdtempSync(join(tmpdir(), 'web-')); cpSync(RAIZ, d, { recursive: true, filter: (f) => !/[\\/](\.git|node_modules)$/.test(f) });
  appendFileSync(join(d, 'index.html'), "\n<script>var x={price:9999}, y='56900000000'</script>\n");
  const m = revisar(d).join('\n'); assert.match(m, /index\.html: 1 veces un precio/); assert.match(m, /index\.html: \d+ veces un teléfono/);
  assert.match(revisar(RAIZ, { ...QUEDAN, 'agenda.html': { ...QUEDAN['agenda.html'], 'un teléfono': 9 } }).join(), /baja el número/);
});
