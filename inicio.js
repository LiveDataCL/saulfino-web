// Home page: pick a barber and a service, in any order; the bar at the bottom keeps the choice and opens the booking.
'use strict';
let bid = null, sid = null;
const wa = () => SITIO.whatsapp && 'https://wa.me/' + String(SITIO.whatsapp).replace(/\D/g, '');
function pintarEleccion() { $('#barberos').innerHTML = tarjetasBarberos(bid); fotosBarberos(); }
function pintarServicios() { $('#servicios').innerHTML = listaServicios(sid); }
function barra() {
  const b = SITIO.barberos.find((x) => x.bid === bid), s = SITIO.servicios.find((x) => x.id === sid);
  $('#abajo').classList.toggle('fuera', !b && !s);
  if (!b && !s) return;
  $('#abajo div').innerHTML = `<b>${esc([b && b.nombre, s && s.nombre].filter(Boolean).join(' · '))}</b><span>${s ? `${s.min} min · ${dinero(s.precio)}` : 'Falta el servicio'}${b ? '' : ' · falta el barbero'}</span>`;
  $('#seguir').textContent = !b ? 'Elegir barbero' : !s ? 'Elegir servicio' : 'Ver horas';
}
function seguir() {
  if (!bid) return $('#con').scrollIntoView({ behavior: 'smooth' });
  if (!sid) return $('#que').scrollIntoView({ behavior: 'smooth' });
  location.href = 'agenda.html?' + new URLSearchParams({ bid, svc_id: sid });
}
function pintar() {
  const s = SITIO, hoy = diaDe(ahora().fecha).getUTCDay(), enlace = (u, t, c) => u ? `<a class="boton ${c || 'otro'}" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : '';
  cabecera();
  $('#portada').innerHTML = `${s.portada ? `<div class="foto"><img src="${esc(s.portada)}" alt="" fetchpriority="high"></div>` : ''}<div class="ancho"><div class="caja"><h1>${esc(s.nombre)}</h1><p>${esc(s.lema || '')}</p></div><div class="fondo">${pieza('poste', 'pieza')}</div><div class="acciones"><a class="boton" href="#con">Agendar hora</a>${enlace(wa(), 'WhatsApp')}</div></div>`;
  pintarEleccion(); pintarServicios();
  const dias = [1, 2, 3, 4, 5, 6, 0], nom = (d) => decir('2024-01-0' + (d + 7 > 9 ? d : d + 7), { weekday: 'long' });
  $('#donde').innerHTML = `<div class="ficha"><h3>Dirección</h3>${(s.direccion || []).map((l) => `<p>${esc(l)}</p>`).join('')}<div class="enlaces">${enlace(s.maps_url, 'Cómo llegar')}${enlace(s.instagram_url, 'Instagram')}<a class="boton otro" href="checkin.html">Ya llegué</a></div></div>
  <div class="ficha"><h3>Horario</h3><dl>${dias.map((d) => { const h = s.horario[d], c = d === hoy ? ' class="hoy"' : ''; return `<dt${c}>${esc(nom(d).replace(/^./, (x) => x.toUpperCase()))}</dt><dd${c}>${h ? h.open + ' a ' + h.close : 'Cerrado'}</dd>`; }).join('')}</dl></div>`;
  const r = s.resenas || []; $('#dicen').hidden = !r.length;
  $('#resenas').innerHTML = r.map((x) => `<div class="ficha"><div class="estrellas" role="img" aria-label="${x.estrellas} de 5 estrellas">${'★'.repeat(x.estrellas)}</div><p>${esc(x.texto)}</p><b>${esc(x.autor)}</b></div>`).join('');
  $('#pie').innerHTML = `${s.logo ? `<img src="${esc(s.logo)}" alt="">` : ''}${esc(s.nombre)}${s.credito ? '<br>' + esc(s.credito) : ''}`;
  for (const n of document.querySelectorAll('main>section:not(#dicen)')) n.hidden = false;
}
async function empezar() {
  $('#portada').innerHTML = '<div class="ancho"><div class="espera"></div></div>';
  try { await cargarSitio(); pintar(); } catch (e) { console.error(e); avisoSinServidor($('#portada'), empezar); }
}
escuchar($('main'), (que, id) => {
  if (que === 'barbero') { bid = id; for (const n of document.querySelectorAll('[data-bid]')) n.setAttribute('aria-pressed', n.dataset.bid === bid); }
  if (que === 'servicio') sid = id;
  if (que !== 'barbero') { const y = $('.grupos').scrollLeft, x = $('.servicios').scrollLeft; pintarServicios(); $('.grupos').scrollLeft = y; if (que === 'servicio') $('.servicios').scrollLeft = x; }
  barra();
});
$('#seguir').onclick = seguir;
empezar();
