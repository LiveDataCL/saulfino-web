// Everything these pages say about a shop (its name, services, prices, durations, barbers, hours, address, links and photos) comes from that shop's
// server. window.ENTORNO only says WHICH server and WHICH tenant, and is written at publish time from the repository's variables (scripts/generar.mjs).
// Do not add a fallback list here: when the server does not answer, the page says so. tests/sin_datos.test.mjs fails if shop data comes back to the code.
'use strict';
const $ = (s, d = document) => d.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ICONO = {
  atras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/></svg>',
  lapiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>',
};

// ── Data ─────────────────────────────────────────────────────────────────────────────────────────
let SITIO = null;   // what the server answered, already checked
async function pedir(ruta, opciones) {
  const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 15000);
  try {
    const r = await fetch(ENTORNO.api + ruta, { ...opciones, signal: corte.signal });
    return { estado: r.status, json: await r.json() };
  } finally { clearTimeout(reloj); }
}
async function cargarSitio() {
  const { json } = await pedir('/config/negocio/publico?tenant=' + encodeURIComponent(ENTORNO.tenant));
  if (!json.ok || !json.sitio || !Array.isArray(json.servicios) || !json.servicios.length || !Array.isArray(json.barberos) || !json.barberos.length) throw new Error('datos_incompletos');
  const s = json.sitio, extra = s.servicios || {};
  SITIO = {
    ...s, horario: json.horario || {},
    // A service without a current price or duration is not offered: never a guessed or an old value.
    servicios: json.servicios.filter((x) => x.precio_activo != null && x.duracion_min > 0)
      .map((x) => ({ id: x.servicio_id, nombre: x.nombre_canonico, precio: Number(x.precio_activo), min: x.duracion_min, ...grupoYPieza(x.nombre_canonico), ...(extra[x.servicio_id] || {}) })),
    barberos: json.barberos.map((b, i) => ({ bid: b.bid, nombre: b.nombre, detalle: b.spec, ...TINTES[i % TINTES.length] })),
  };
  if (/^#[0-9a-f]{6}$/i.test(s.acento || '')) document.documentElement.style.setProperty('--acento', s.acento);
  return SITIO;
}
const TINTES = [{ color: '#f2b33d', silla: 'silla-oro' }, { color: '#7da7ff', silla: 'silla-azul' }, { color: '#4fcf98', silla: 'silla-verde' }, { color: '#c5d2cc', silla: 'silla-gris' }];
// The picture that goes with a service, by the words of its name (each shop writes its own catalogue). The first rule that fits wins.
const PIEZAS = [[/tinte|matiz|color|mechas|canas/, 'tinte'], [/cort.*barb|barb.*cort/, 'combo'], [/cort.*cej|cej.*cort/, 'tijeras'], [/perfilad.*barb|afeitad|navaja/, 'navaja'], [/barb/, 'brocha'], [/ceja/, 'pinza'], [/perfilad|maquina|fade/, 'maquina'], [/cort|cabello|pelo/, 'tijeras']];
function grupoYPieza(nombre) {
  const n = plano(nombre), p = PIEZAS.find(([re]) => re.test(n));
  return { grupo: n.includes('+') ? 'Combos' : /tinte|matiz|color|mechas|canas/.test(n) ? 'Color' : 'Individuales', pieza: p ? p[1] : 'poste' };
}
const dinero = (n) => new Intl.NumberFormat(SITIO.locale, { style: 'currency', currency: SITIO.moneda, maximumFractionDigits: 0 }).format(n).replace(/\s/g, '');
const pieza = (n, c = '') => `<img class="${c}" src="piezas/${n}.webp" alt="" width="240" height="240">`;

// ── Dates and hours, in the shop's time zone ─────────────────────────────────────────────────────
function ahora() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: SITIO.zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
const diaDe = (f) => new Date(f + 'T12:00:00Z');
const sumar = (f, n) => { const d = diaDe(f); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const decir = (f, o) => new Intl.DateTimeFormat(SITIO.locale, { timeZone: 'UTC', ...o }).format(diaDe(f)).replace('.', '');
const horarioDe = (f) => SITIO.horario[diaDe(f).getUTCDay()] || null;
function estadoLocal() {
  const { fecha, hora } = ahora(), h = horarioDe(fecha);
  if (h && hora < h.open) return [false, 'Abre a las ' + h.open];
  if (h && hora < h.close) return [true, 'Cierra a las ' + h.close];
  for (let i = 1; i < 8; i++) { const f = sumar(fecha, i), x = horarioDe(f); if (x) return [false, (i === 1 ? 'Abre mañana ' : 'Abre el ' + decir(f, { weekday: 'long' }) + ' ') + x.open]; }
  return [false, 'Cerrado'];
}

// ── Pieces both pages use ────────────────────────────────────────────────────────────────────────
function cabecera(atras) {
  const [abre, texto] = estadoLocal();
  $('#arriba').innerHTML = (atras || '') + (SITIO.logo ? `<img src="${esc(SITIO.logo)}" alt="">` : '') + `<b>${esc(SITIO.nombre)}</b><span class="estado${abre ? ' abre' : ''}"><i></i>${esc(texto)}</span>`;
}
const tarjetasBarberos = (sel) => `<div class="barberos">${SITIO.barberos.map((b) => `<button type="button" class="barbero" data-bid="${esc(b.bid)}" style="--c:${b.color}" aria-pressed="${b.bid === sel}">${pieza('visto', 'marca')}<div class="cara">${pieza(b.silla)}</div><b>${esc(b.nombre)}</b><span>${esc(b.detalle)}</span></button>`).join('')}</div>`;
// The photos are the ones the panel keeps for each barber. They arrive after the names; without one, the chair stays.
async function fotosBarberos() {
  await Promise.all(SITIO.barberos.map(async (b) => {
    if (b.foto === undefined) { try { const { json } = await pedir('/barbero/' + encodeURIComponent(b.bid) + '/avatar'); b.foto = json.ok && /^image\/(png|jpeg|webp)$/.test(json.mime_type) ? `data:${json.mime_type};base64,${String(json.imagen).replace(/^data:[^,]*,/, '')}` : null; } catch { b.foto = null; } }
    const c = b.foto && document.querySelector(`[data-bid="${CSS.escape(b.bid)}"] .cara`);
    if (c) { c.classList.add('foto'); c.innerHTML = `<img src="${esc(b.foto)}" alt="">`; }
  }));
}
let grupoVisto = null;
function listaServicios(sel) {
  const grupos = [...new Set(SITIO.servicios.map((s) => s.grupo))];
  if (!grupos.includes(grupoVisto)) grupoVisto = (SITIO.servicios.find((s) => s.id === sel) || SITIO.servicios[0]).grupo;
  return `<div class="grupos" role="group" aria-label="Tipo de servicio">${grupos.map((g) => `<button type="button" data-grupo="${esc(g)}" aria-pressed="${g === grupoVisto}">${esc(g)}</button>`).join('')}</div>
  <div class="servicios">${SITIO.servicios.filter((s) => s.grupo === grupoVisto).map((s) => `<div class="srv${s.id === sel ? ' si' : ''}" data-srv="${esc(s.id)}"><button type="button" class="elige" aria-pressed="${s.id === sel}">${s.foto ? `<img class="ft" src="${esc(s.foto)}" alt="" loading="lazy">` : ''}${pieza(s.pieza, 'pz')}<span class="tx"><b>${esc(s.nombre)}</b><small>${s.min} min</small></span><em>${dinero(s.precio)}</em></button>${(s.incluye || []).length ? `<button type="button" class="mas" aria-label="Qué incluye ${esc(s.nombre)}">${ICONO.info}</button>` : ''}${pieza('visto', 'marca')}</div>`).join('')}</div>`;
}
// One listener for a list of barbers and services: `al` is told what was picked.
function escuchar(caja, al) {
  caja.addEventListener('click', (e) => {
    const g = e.target.closest('[data-grupo]'), b = e.target.closest('[data-bid]'), s = e.target.closest('[data-srv]');
    if (g) { grupoVisto = g.dataset.grupo; al('grupo'); }
    else if (b) al('barbero', b.dataset.bid);
    else if (s && e.target.closest('.mas')) verIncluye(s.dataset.srv, () => al('servicio', s.dataset.srv));
    else if (s) al('servicio', s.dataset.srv);
  });
}
function verIncluye(id, elegir) {
  const s = SITIO.servicios.find((x) => x.id === id), h = $('#hoja');
  h.innerHTML = `${s.foto ? `<img src="${esc(s.foto)}" alt="">` : ''}<div class="int"><h2 id="hojaT">${esc(s.nombre)}</h2><p class="suave">${s.min} min · ${dinero(s.precio)}</p><ul>${s.incluye.map((i) => `<li>${esc(i)}</li>`).join('')}</ul><div class="fila"><button class="boton otro" type="button" data-c>Cerrar</button><button class="boton" type="button" data-e>Elegir</button></div></div>`;
  h.onclick = (e) => { if (e.target === h || e.target.closest('[data-c]')) h.close(); if (e.target.closest('[data-e]')) { h.close(); elegir(); } };
  h.showModal();
}
function avisoSinServidor(caja, reintentar) {
  caja.innerHTML = '<div class="aviso" role="alert"><b>No pudimos cargar los servicios ni los horarios.</b><br>Revisa tu conexión e intenta de nuevo.<br><button class="boton" type="button">Reintentar</button></div>';
  $('button', caja).onclick = reintentar;
}
