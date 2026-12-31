// Booking: barber, service, day and hour, contact. Only what is still missing is asked; what was chosen on the home page is never asked again.
'use strict';
const DIAS = 30;
let bid = null, sid = null, fecha = null, hora = null, paso = 0, pedido = 0;   // `pedido`: only the last request for hours paints
const datos = { nombre: '', tel: '' };
const barbero = () => SITIO.barberos.find((b) => b.bid === bid), servicio = () => SITIO.servicios.find((s) => s.id === sid);
const falta = () => !barbero() ? 1 : !servicio() ? 2 : !hora ? 3 : 4;

function ir(n) {
  paso = n;
  cabecera(n === 5 ? '' : `<a class="atras" href="./" aria-label="Volver">${ICONO.atras}</a>`);
  if (n < 5) $('.atras').onclick = (e) => { if (paso === 4) { e.preventDefault(); hora = null; ir(3); } };
  $('#pasos').hidden = n === 5; $('#pasos').innerHTML = [1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'si' : ''}"></i>`).join('');
  const b = barbero(), s = servicio(), chip = (k, img, t) => `<button type="button" data-ir="${k}" aria-label="Cambiar ${esc(t)}">${pieza(img)}${esc(t)}${ICONO.lapiz}</button>`;
  $('#eleccion').hidden = n > 3 || (!b && !s); $('#eleccion').innerHTML = (b && n !== 1 ? chip(1, b.silla, b.nombre) : '') + (s && n !== 2 ? chip(2, s.pieza, s.nombre) : '');
  const c = $('#paso'); c.className = 'paso'; void c.offsetWidth; c.className = 'paso entra';
  [, pasoBarbero, pasoServicio, pasoHora, pasoDatos, listo][n](c);
  scrollTo(0, 0);
}
function pasoBarbero(c) { c.innerHTML = '<h2>¿Con quién?</h2>' + tarjetasBarberos(bid); fotosBarberos(); }
function pasoServicio(c) { c.innerHTML = '<h2>¿Qué te vas a hacer?</h2>' + listaServicios(sid); }

function pasoHora(c) {
  const hoy = ahora().fecha; let f = Array.from({ length: DIAS }, (_, i) => sumar(hoy, i));
  if (!fecha || !horarioDe(fecha)) fecha = f.find(horarioDe);
  c.innerHTML = `<h2>¿Cuándo?</h2><div class="dias" role="group" aria-label="Día">${f.map((d) => `<button type="button" data-dia="${d}" aria-pressed="${d === fecha}"${horarioDe(d) ? '' : ' disabled'}><small>${d === hoy ? 'hoy' : decir(d, { weekday: 'short' })}</small><b>${Number(d.slice(8))}</b><small>${horarioDe(d) ? decir(d, { month: 'short' }) : 'cerrado'}</small></button>`).join('')}</div><div id="horas" aria-live="polite"></div>`;
  verHoras();
}
async function verHoras() {
  const caja = $('#horas'), yo = ++pedido;
  caja.innerHTML = '<div class="espera" style="margin-top:20px"></div>';
  let libres;
  try {
    const { json } = await pedir('/appointments/slots?' + new URLSearchParams({ bid, date: fecha, svc_id: sid }));
    if (!json.ok) throw new Error(json.error);
    libres = json.slots.filter((x) => x.disponible);
  } catch (e) {
    if (yo !== pedido) return;
    caja.innerHTML = '<div class="aviso" role="alert">No pudimos ver las horas de ese día.<br><button class="boton" type="button">Reintentar</button></div>'; $('button', caja).onclick = verHoras; return;
  }
  if (yo !== pedido) return;
  const parte = (t, l) => l.length ? `<h3 class="parte">${t}</h3><div class="horas">${l.map((x) => `<button type="button" data-hora="${esc(x.hora)}" data-fin="${esc(x.hora_fin)}">${esc(x.hora)}</button>`).join('')}</div>` : '';
  caja.innerHTML = libres.length ? parte('Mañana', libres.filter((x) => x.hora < '13:00')) + parte('Tarde', libres.filter((x) => x.hora >= '13:00'))
    : `<div class="aviso">${esc(barbero().nombre)} no tiene horas libres el ${esc(decir(fecha, { weekday: 'long', day: 'numeric' }))}. Prueba con otro día.</div>`;
}
const resumen = () => `<div class="resumen vidrio">${pieza('calendario')}<div><b>${esc(decir(fecha, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (x) => x.toUpperCase()))}, ${esc(hora.de)}</b><span>${esc(servicio().nombre)} con ${esc(barbero().nombre)}<br>${dinero(servicio().precio)}</span></div></div>`;
function pasoDatos(c) {
  const t = SITIO.telefono;
  c.innerHTML = `<h2>Confirma tu hora</h2>${resumen()}<form novalidate><label for="nombre">Tu nombre<span class="campo"><input id="nombre" autocomplete="name" maxlength="80"></span></label><label for="tel">Tu teléfono<span class="campo"><span>${esc(t.prefijo)}</span><input id="tel" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="${t.digitos + 6}" placeholder="${'0'.repeat(t.digitos)}"></span></label><p class="error" role="alert" hidden></p><button class="boton" id="confirmar">Confirmar hora</button></form>`;
  $('#nombre').value = datos.nombre; $('#tel').value = datos.tel;
  $('form').onsubmit = confirmar;
}
async function confirmar(e) {
  e.preventDefault();
  const t = SITIO.telefono, b = $('#confirmar'), error = $('.error'), mal = (txt, campo) => { error.textContent = txt; error.hidden = false; if (campo) campo.focus(); };
  datos.nombre = $('#nombre').value.trim(); datos.tel = $('#tel').value;
  const num = datos.tel.replace(/\D/g, '').slice(-t.digitos);
  if (datos.nombre.length < 2) return mal('Escribe tu nombre.', $('#nombre'));
  if (num.length !== t.digitos) return mal(`El teléfono lleva ${t.digitos} números después de ${t.prefijo}.`, $('#tel'));
  b.disabled = true; b.textContent = 'Confirmando...'; error.hidden = true;
  try {
    const { estado, json } = await pedir('/appointments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bid, svc_id: sid, fecha, hora_inicio: hora.de, client_name: datos.nombre, client_phone: t.prefijo.replace(/\s/g, '') + num }) });
    if (estado === 409) { hora = null; ir(3); $('#horas').insertAdjacentHTML('beforebegin', '<div class="aviso" role="alert">Esa hora se acaba de ocupar. Elige otra.</div>'); return; }
    if (!json.ok) throw Object.assign(new Error(json.error), { mensaje: json.mensaje });
    ir(5);
  } catch (err) { b.disabled = false; b.textContent = 'Confirmar hora'; mal(err.mensaje || 'No pudimos confirmar tu hora. Intenta de nuevo.'); }
}
function listo(c) { c.innerHTML = `<div class="fin">${pieza('visto')}<h2>Tu hora está reservada</h2><p class="suave">Te esperamos, ${esc(datos.nombre.split(' ')[0])}.</p>${resumen()}<a class="boton otro" href="./">Volver al inicio</a></div>`; }

escuchar($('main'), (que, id) => {
  if (que === 'grupo') return pasoServicio($('#paso'));
  if (que === 'barbero') bid = id; else sid = id;
  hora = null; ir(falta());
});
$('main').addEventListener('click', (e) => {
  const c = e.target.closest('[data-ir]'), d = e.target.closest('[data-dia]'), h = e.target.closest('[data-hora]');
  if (c) ir(Number(c.dataset.ir));
  if (d) { fecha = d.dataset.dia; for (const n of document.querySelectorAll('[data-dia]')) n.setAttribute('aria-pressed', n === d); verHoras(); }
  if (h) { hora = { de: h.dataset.hora, a: h.dataset.fin }; ir(4); }
});
async function empezar() {
  $('#paso').innerHTML = '<div class="espera"></div>';
  try { await cargarSitio(); } catch (e) { console.error(e); return avisoSinServidor($('#paso'), empezar); }
  const p = new URLSearchParams(location.search);
  bid = p.get('bid'); sid = p.get('svc_id');
  ir(falta());
}
empezar();
