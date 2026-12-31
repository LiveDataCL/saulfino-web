// Fails when shop data comes back to the code. It holds no shop's data itself: it looks for the SHAPE of a price, a phone, an address or an embedded
// photo, and, given what the shop's server answered (at publish time), for the shop's real names too.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// Not cleaned yet: the barbers' portal still has its own list, commissions and names. Take it off this list when it is.
export const PENDIENTES = ['barber.html', 'manifest.json'];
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
export function revisar(raiz, datos) {
  return archivos(raiz).filter((f) => !PENDIENTES.includes(f)).flatMap((f) => revisarTexto(readFileSync(join(raiz, f), 'utf8'), datos).map(([n, q]) => `${f}:${n} tiene ${q}`));
}
