// node --test tests/   (no packages needed). The shop here is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { revisar, revisarTexto } from '../scripts/revisar.mjs';
import { generar } from '../scripts/generar.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const DATOS = { ok: true, servicios: [{ servicio_id: 'x', nombre_canonico: 'Rasurado Zeta' }], barberos: [{ bid: 'z1', nombre: 'Zoquete' }], sitio: { nombre: 'Tienda "Q" <b>', lema: 'Hola', direccion: ['Calle Inventada'] } };
const ENV = { API_URL: 'https://api.example/', TENANT_ID: 'inventado', SITE_URL: 'https://tienda.example' };
const responde = (d, estado = 200) => async (u) => { responde.url = u; return { ok: estado < 400, status: estado, json: async () => d }; };
const copia = () => { const d = mkdtempSync(join(tmpdir(), 'sitio-')); cpSync(RAIZ, d, { recursive: true, filter: (f) => !/[\\/](\.git|node_modules|_sitio)$/.test(f) }); return d; };

test('no shop data in the code', () => assert.deepEqual(revisar(RAIZ), []));
test('the check sees each kind of data', () => {
  for (const t of ["{name:'X', price:13000}", '<b>$13.000</b>', "const WA = '56900000000'", "f('https://otra.example/x')", 'src="data:image/png;base64,' + 'A'.repeat(60) + '"', "s01: {time:''}", "tenant: 'uno'", "tenant_id = 'uno'"]) assert.ok(revisarTexto(t).length, t);
  for (const t of ["['Zoquete']", '<b>Zoquete</b>', "'Rasurado zeta'", 'en calle inventada']) assert.ok(revisarTexto(t, DATOS).length, t);
});
test('builds the site from the variables and the server', async () => {
  const d = copia(), sale = await generar({ raiz: d, env: ENV, pedir: responde(DATOS) }), lee = (f) => readFileSync(join(sale, f), 'utf8');
  assert.equal(responde.url, 'https://api.example/config/negocio/publico?tenant=inventado');
  assert.equal(lee('entorno.js'), 'window.ENTORNO={"api":"https://api.example","tenant":"inventado"};\n');
  for (const f of ['index.html', 'agenda.html', 'checkin.html']) { assert.ok(!/\{\{\w/.test(lee(f)), f); assert.ok(lee(f).includes('Tienda &#34;Q&#34; &#60;b&#62;'), f); }
  assert.ok(!existsSync(join(sale, 'scripts')) && !existsSync(join(sale, 'tests')) && existsSync(join(sale, 'piezas')));
});
test('stops instead of publishing something wrong', async () => {
  const d = copia();
  await assert.rejects(generar({ raiz: d, env: { ...ENV, TENANT_ID: '' }, pedir: responde(DATOS) }), /TENANT_ID/);
  await assert.rejects(generar({ raiz: d, env: { ...ENV, API_URL: 'http://x' }, pedir: responde(DATOS) }), /https/);
  await assert.rejects(generar({ raiz: d, env: ENV, pedir: responde({}, 503) }), /503/);
  await assert.rejects(generar({ raiz: d, env: ENV, pedir: responde({ ...DATOS, sitio: undefined }) }), /no entregó/);
  appendFileSync(join(d, 'inicio.js'), "\nconst B = ['Zoquete'];\n");
  await assert.rejects(generar({ raiz: d, env: ENV, pedir: responde(DATOS) }), /inicio\.js:\d+ tiene un barbero/);
});
