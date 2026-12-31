// Fails when shop data comes back to the code. It holds no shop's data itself: it looks for the SHAPE of a price, a phone, an address or an embedded photo.
// It can't see a barber's or a service's name by its shape, unless it is given the server's answer (`datos`).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// What is still written in the code, by file and kind. It may only go DOWN: a new one fails, and after removing one its number is lowered here.
// No price is allowed in any page, so prices have no line.
export const QUEDAN = {
  "agenda.html": {"la dirección":4,"un teléfono":1},
  "barber.html": {"la dirección":1,"el cliente escrito a mano":1},
  "checkin.html": {"la dirección":4,"una foto pegada en el código":5,"un teléfono":2,"un id de servicio":12},
  "index.html": {"la dirección":9,"un teléfono":5,"una foto pegada en el código":16},
};
const HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'www.w3.org', 'wa.me'];
const FORMAS = [
  ['un precio', /\b(?:price|precio(?:_activo)?|valor|monto)["']?\s*[:=]\s*["']?\d{3,}|\$\s?\d{1,3}(?:\.\d{3})+/i],
  ['un teléfono', /(?<![\w#.-])\+?\d{8,15}(?![\w.-])/],
  ['una foto pegada en el código', /data:image\/[a-z+]+;base64,[A-Za-z0-9+/]{40}/],
  ['un id de servicio', /["'`]?\bs\d{2}\b["'`]?\s*:/],
  ['el cliente escrito a mano', /tenant(?:_id)?["']?\s*[:=]\s*["'][a-z]/i],
];
const plano = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const literal = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function archivos(raiz, d = raiz) {
  return readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (['.git', '.github', 'node_modules', 'scripts', 'tests', '_sitio'].includes(n)) return [];
    if (statSync(p).isDirectory()) return archivos(raiz, p);
    return /\.(html|js|css|json|svg)$/.test(n) && n !== 'entorno.js' ? [relative(raiz, p)] : [];
  });
}
export function revisarTexto(texto, datos) {
  const halla = [];
  const nombres = datos ? [
    ...(datos.barberos || []).map((b) => ['un barbero', new RegExp(`(?<![\\w])${literal(plano(b.nombre))}(?![\\w])`)]),
    ...(datos.servicios || []).map((s) => ['un servicio', new RegExp(`["'\`>]${literal(plano(s.nombre_canonico))}["'\`<]`)]),
    ...[datos.sitio?.nombre, ...(datos.sitio?.direccion || [])].filter(Boolean).map((t) => ['un dato del local', new RegExp(literal(plano(t)))]),
  ] : [];
  texto.split('\n').forEach((l, i) => {
    const corta = l.replace(/https?:\/\/www\.w3\.org\S*/g, '');
    for (const [que, re] of FORMAS) if (re.test(corta)) halla.push([i + 1, que]);
    for (const [, h] of corta.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) if (!HOSTS.includes(h)) halla.push([i + 1, 'la dirección ' + h]);
    const p = plano(corta);
    for (const [que, re] of nombres) if (re.test(p)) halla.push([i + 1, que]);
  });
  return halla;
}
export function contar(raiz, datos) {
  const c = {};
  for (const f of archivos(raiz)) for (const [n, q] of revisarTexto(readFileSync(join(raiz, f), 'utf8'), datos)) { const k = q.replace(/ [a-z0-9-]+(\.[a-z0-9-]+)+$/i, ''); ((c[f] ??= {})[k] ??= []).push(n); }
  return c;
}
export function revisar(raiz, permitido = QUEDAN) {
  const c = contar(raiz), mal = [];
  for (const [f, k] of Object.entries(c)) for (const [q, l] of Object.entries(k)) if (l.length > (permitido[f]?.[q] ?? 0)) mal.push(`${f}: ${l.length} veces ${q} (se permiten ${permitido[f]?.[q] ?? 0}), líneas ${l.join(', ')}`);
  for (const [f, k] of Object.entries(permitido)) for (const [q, n] of Object.entries(k)) if ((c[f]?.[q]?.length ?? 0) < n) mal.push(`${f}: ya hay menos de "${q}"; baja el número a ${c[f]?.[q]?.length ?? 0} en scripts/revisar.mjs`);
  return mal;
}
