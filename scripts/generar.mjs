// Builds the published copy in _sitio/. Which server and which tenant come from environment variables; every word about the shop comes from that server.
//   API_URL=… TENANT_ID=… SITE_URL=… node scripts/generar.mjs
// It stops, and the site already online stays as it is, when a variable is missing, the server does not answer or shop data is found in the code.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { archivos, revisar } from './revisar.mjs';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function generar({ raiz = '.', env = process.env, pedir = fetch } = {}) {
  const v = {};
  for (const n of ['API_URL', 'TENANT_ID', 'SITE_URL']) { v[n] = (env[n] || '').trim().replace(/\/+$/, ''); if (!v[n]) throw new Error(`Falta la variable ${n}`); }
  for (const n of ['API_URL', 'SITE_URL']) if (!/^https:\/\/[^\s"'<>]+$/.test(v[n])) throw new Error(`${n} debe empezar con https://`);
  const r = await pedir(`${v.API_URL}/config/negocio/publico?tenant=${encodeURIComponent(v.TENANT_ID)}`, { signal: AbortSignal.timeout(20000) });
  const datos = r.ok ? await r.json() : null, s = datos?.sitio;
  if (!datos?.ok || !s?.nombre || !datos.servicios?.length || !datos.barberos?.length) throw new Error(`El servidor no entregó los datos del local (${r.status})`);
  const mal = revisar(raiz, datos);
  if (mal.length) throw new Error('Hay datos del local escritos en el código:\n' + mal.join('\n'));
  const campos = { nombre: s.nombre, descripcion: s.lema || '', url: v.SITE_URL, imagen: s.imagen_compartir || 'icon-512.png' };
  const sale = join(raiz, '_sitio');
  rmSync(sale, { recursive: true, force: true }); mkdirSync(sale);
  for (const f of [...archivos(raiz), 'CNAME', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'og-fachada.jpg']) {
    mkdirSync(dirname(join(sale, f)), { recursive: true });
    if (f.endsWith('.html')) writeFileSync(join(sale, f), readFileSync(join(raiz, f), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in campos)) throw new Error(`${f}: no conozco ${m}`); return esc(campos[k]); }));
    else cpSync(join(raiz, f), join(sale, f));
  }
  cpSync(join(raiz, 'piezas'), join(sale, 'piezas'), { recursive: true });
  // JSON inside a script: "<" is escaped so no value can close the tag.
  writeFileSync(join(sale, 'entorno.js'), `window.ENTORNO=${JSON.stringify({ api: v.API_URL, tenant: v.TENANT_ID }).replace(/</g, '\\u003c')};\n`);
  return sale;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) generar().then((d) => console.log('Listo en ' + d)).catch((e) => { console.error(e.message); process.exit(1); });
