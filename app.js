'use strict';
const P = window.PROYECTOS, $ = (s) => document.querySelector(s);
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const web = (u) => (/^https?:\/\//.test(u || '') ? e(u) : '');
const EST = { approved: 'Aprobada', draft: 'Borrador', published: 'Publicada', publishing: 'Publicándose', failed: 'Ha fallado' };
const TIPO = { reel: 'Reel', story: 'Historia' };
const zona = 'Europe/Madrid', f = (d, o) => new Intl.DateTimeFormat('es-ES', { timeZone: zona, ...o }).format(new Date(d));
const hora = (d) => f(d, { hour: '2-digit', minute: '2-digit' });
const clave = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(new Date(d));
let vista = 'proximas', filtro = '', datos = {}, cargando = false, cuando = 0;

// ---------- sesión: el mismo correo y contraseña en cada proyecto ----------
const K = 'mis-redes-sesion';
let ses = {}; try { ses = JSON.parse(localStorage.getItem(K)) || {}; } catch { /* sesión ilegible: se pide entrar */ }
const guarda = () => localStorage.setItem(K, JSON.stringify(ses));
async function auth(p, tipo, cuerpo) {
  const r = await fetch(`${p.url}/auth/v1/token?grant_type=${tipo}`, { method: 'POST', headers: { apikey: p.anon, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw Object.assign(new Error('auth'), { estado: r.status });
  const j = await r.json();
  ses[p.id] = { t: j.access_token, r: j.refresh_token, x: Date.now() + (j.expires_in - 60) * 1000 }; guarda();
}
async function pide(p, q = '') {
  for (let i = 0; i < 2; i++) {
    if (!ses[p.id]) throw new Error('sesion');
    if (ses[p.id].x < Date.now()) try { await auth(p, 'refresh_token', { refresh_token: ses[p.id].r }); } catch (x) {
      if (x.estado >= 400 && x.estado < 500 && x.estado !== 429) { delete ses[p.id]; guarda(); throw new Error('sesion'); } throw x;
    }
    const r = await fetch(`${p.url}/functions/v1/panel${q}`, { headers: { Authorization: `Bearer ${p.anon}`, apikey: p.anon, 'x-usuario': ses[p.id].t } });
    if (r.ok) return r.json();
    if (r.status !== 401) throw new Error('servidor');
    if (i) throw new Error('permiso');
    ses[p.id].x = 0;
  }
}
const FALLO = { sesion: 'hay que cerrar sesión y volver a entrar.', permiso: 'tu usuario no tiene acceso a esta cuenta.', servidor: 'el servidor no responde bien. Prueba dentro de un rato.' };

async function carga() {
  if (cargando) return; cargando = true; pinta();
  await Promise.all(P.map(async (p) => {
    try { const j = await pide(p); datos[p.id] = { ...j, fallo: '' }; } catch (x) { datos[p.id] = { publicaciones: [], mas: {}, avisos: [], ...datos[p.id], fallo: FALLO[x.message] || 'no hay conexión. Revisa internet y pulsa Actualizar.' }; }
  }));
  cargando = false; cuando = Date.now();
  if (!Object.keys(ses).length) return entrada();
  pinta();
}
async function mas(b) {
  b.disabled = true; b.textContent = 'Cargando…'; let mal = false;
  await Promise.all(P.filter((p) => (!filtro || p.id === filtro) && hayMas(p)).map(async (p) => {
    const d = datos[p.id];
    try {
      const q = new URLSearchParams(); for (const r of ['ig', 'fb']) if (d.mas[r]) q.set(r, d.mas[r]);
      const j = await pide(p, `?${q}`), ya = new Set(d.publicaciones.map((x) => x.id));
      d.publicaciones.push(...j.publicaciones.filter((x) => !ya.has(x.id))); d.mas = j.mas;
      if (j.avisos.length) d.avisos = j.avisos;
    } catch { mal = true; }
  }));
  pinta(); if (mal) toast('No se han podido cargar todas. Prueba otra vez.');
}
const hayMas = (p) => datos[p.id]?.mas?.ig || datos[p.id]?.mas?.fb;

// ---------- pantallas ----------
const toast = (t) => { const x = $('#toast'); x.textContent = t; if (x.matches(':popover-open')) x.hidePopover(); x.showPopover(); clearTimeout(toast.t); toast.t = setTimeout(() => x.hidePopover(), 3600); };
const cta = (id) => P.find((p) => p.id === id);
const todas = () => P.filter((p) => !filtro || p.id === filtro).flatMap((p) => (datos[p.id]?.publicaciones || []).map((x) => ({ ...x, cuenta: p.id })));
const titulo = (p) => e(p.texto.trim().split('\n')[0] || TIPO[p.tipo] || 'Sin texto');
const est = (p) => `<span class="estado ${e(p.estado)}">${EST[p.estado] || e(p.estado)}</span>`;
const redes = (p) => p.redes.map((r) => (r === 'ig' ? 'Instagram' : 'Facebook')).join(' y ');
const mini = (p, x = '') => { const u = web(p.fotos[0]); return `<button class="mini ${u ? '' : 'sin'}" data-a="ver" data-id="${e(p.id)}" data-c="${p.cuenta}" aria-label="Ver publicación">${u ? `<img src="${u}" alt="" loading="lazy">` : ''}${x}</button>`; };
const filtros = () => `<div class="filtro" role="group" aria-label="Filtrar por cuenta"><button data-f="" aria-pressed="${!filtro}">Todas</button>${P.map((c) => `<button data-f="${c.id}" aria-pressed="${filtro === c.id}">${e(c.nombre)}</button>`).join('')}</div>`;
const cab = (t, x) => `<div class="cab"><h1>${t}</h1>${x}</div>`;
const avisos = () => P.filter((p) => !filtro || p.id === filtro).flatMap((p) => { const d = datos[p.id]; if (!d) return []; return d.fallo ? [`${p.nombre}: ${d.fallo}`] : d.avisos.length ? [`${p.nombre}: Meta no ha dejado leer todo. ${d.avisos.join('. ')}`] : []; }).map((t) => `<p class="nota">${e(t)}</p>`).join('');
const enlaces = (p) => [[p.ig_url, 'Instagram'], [p.fb_url, 'Facebook']].filter(([u]) => web(u)).map(([u, t]) => `<a href="${web(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`).join('');
const PEND = (p) => p.estado !== 'published';
const V = {
  proximas() {
    const g = {}; todas().filter(PEND).sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).forEach((p) => (g[clave(p.fecha)] ??= []).push(p));
    const sin = P.filter((p) => (!filtro || p.id === filtro) && datos[p.id] && !datos[p.id].fallo && !datos[p.id].publicaciones.some(PEND));
    return cab('Próximas', filtros()) + avisos() + sin.map((c) => `<p class="nota">${e(c.nombre)} no tiene nada programado.</p>`).join('')
      + Object.entries(g).map(([d, ps]) => `<section class="dia"><div class="fecha"><b>${+d.slice(8)}</b><span>${f(ps[0].fecha, { weekday: 'long' })}, ${f(ps[0].fecha, { month: 'long' })}</span></div><div>${ps.map((p) => `<article class="fila">${mini(p)}<div><p class="meta"><span>${e(cta(p.cuenta).nombre)}</span><span>${hora(p.fecha)}</span></p><h2 class="tit">${titulo(p)}</h2><p class="meta">${est(p)}<span>${redes(p)}</span></p></div><div class="acc"><button class="bot" data-a="ver" data-id="${e(p.id)}" data-c="${p.cuenta}">Ver</button></div></article>`).join('')}</div></section>`).join('');
  },
  publicadas() {
    const l = todas().filter((p) => !PEND(p)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)), m = P.some((p) => (!filtro || p.id === filtro) && hayMas(p));
    return cab('Publicadas', filtros()) + avisos() + (l.length ? `<div class="rejilla">${l.map((p) => `<article>${mini(p, p.fotos.length > 1 ? `<span class="n">${p.fotos.length} fotos</span>` : TIPO[p.tipo] ? `<span class="n">${TIPO[p.tipo]}</span>` : '')}<p class="meta" style="margin-top:10px"><span>${e(cta(p.cuenta).nombre)}</span></p><h2 class="tit">${titulo(p)}</h2><p class="meta">${f(p.fecha, { day: 'numeric', month: 'short', year: 'numeric' })}, ${hora(p.fecha)}</p><p class="meta">${enlaces(p)}</p></article>`).join('')}</div>` : '<p class="vacio">No hay publicaciones que mostrar.</p>')
      + (m ? '<button class="bot mas" data-a="mas">Ver más antiguas</button>' : '');
  },
  cuentas() {
    return cab('Cuentas', '<button class="bot" data-a="actualizar">Actualizar</button>') + avisos() + P.map((c) => {
      const d = datos[c.id] || {}, n = (d.publicaciones || []).filter((p) => p.estado === 'approved').length, foto = web(d.cuenta?.foto), mal = d.fallo || d.avisos?.length;
      return `<article class="cuenta"><div class="ini" style="background:${c.color}">${foto ? `<img src="${foto}" alt="">` : e(c.ini)}</div><div><h2>${e(d.cuenta?.nombre || c.nombre)}</h2><p class="sv">${d.cuenta?.ig ? `@${e(d.cuenta.ig)}. ` : ''}${n ? `${n} ${n === 1 ? 'aprobada' : 'aprobadas'}.` : 'Nada aprobado.'}</p></div><span class="estado ${mal ? 'draft' : 'approved'}">${mal ? 'Revisar' : 'Conectada'}</span></article>`;
    }).join('') + '<button class="bot mas solo-movil" data-a="salir">Cerrar sesión</button>';
  },
};
function pinta() {
  $('#entrada').hidden = true; $('#app').hidden = false;
  $('#v').innerHTML = cargando && !Object.keys(datos).length ? '<p class="carga" role="status">Cargando tus publicaciones…</p>' : V[vista]();
  document.querySelectorAll('nav [data-v]').forEach((b) => (b.dataset.v === vista ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}
function entrada() { datos = {}; vista = 'proximas'; filtro = ''; $('#v').textContent = ''; $('#app').hidden = true; $('#entrada').hidden = false; if ($('#ficha').open) $('#ficha').close(); }
function ficha(p) {
  const d = $('#ficha'), l = enlaces(p), fotos = p.fotos.map(web).filter(Boolean);
  d.innerHTML = `<div class="dentro"><div class="arriba"><p class="meta"><b style="color:var(--tinta)">${e(cta(p.cuenta).nombre)}</b>${est(p)}</p><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>${fotos.length ? `<div class="pase" tabindex="0" aria-label="Fotos">${fotos.map((x, i) => `<img src="${x}" alt="Foto ${i + 1} de ${fotos.length}">`).join('')}</div>` : ''}<p class="sv">${p.estado === 'published' ? 'Salió el' : p.estado === 'approved' ? 'Saldrá el' : 'Prevista para el'} ${f(p.fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} a las ${hora(p.fecha)} (hora de España), en ${redes(p)}.</p>${p.error && p.estado !== 'published' ? `<p class="nota" style="margin:0">Último error: ${e(p.error)}</p>` : ''}${l ? `<p class="meta">${l}</p>` : ''}<p class="texto">${e(p.texto)}</p></div>`;
  d.showModal(); d.scrollTop = 0;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) { if (ev.target.tagName === 'DIALOG') ev.target.close(); return; }
  if (b.dataset.v) { vista = b.dataset.v; pinta(); scrollTo(0, 0); return; }
  if ('f' in b.dataset) { filtro = b.dataset.f; pinta(); return; }
  const a = b.dataset.a;
  if (a === 'ver') { const p = datos[b.dataset.c]?.publicaciones.find((x) => x.id === b.dataset.id); if (p) ficha({ ...p, cuenta: b.dataset.c }); }
  if (a === 'cerrar') b.closest('dialog').close();
  if (a === 'mas') mas(b);
  if (a === 'actualizar') { b.disabled = true; b.textContent = 'Actualizando…'; carga(); }
  if (a === 'salir') { for (const p of P) if (ses[p.id]) fetch(`${p.url}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: p.anon, Authorization: `Bearer ${ses[p.id].t}` } }).catch(() => {}); ses = {}; localStorage.removeItem(K); entrada(); }
});
// Una foto que ya no se puede cargar deja un hueco con texto, no un icono roto
document.addEventListener('error', (ev) => { const i = ev.target; if (i.tagName !== 'IMG') return; const m = i.closest('.mini'); if (m) m.classList.add('sin'); i.remove(); }, true);
$('#entrada form').addEventListener('submit', async (ev) => {
  ev.preventDefault(); const b = ev.target.querySelector('button'), d = new FormData(ev.target), m = $('#mal'); b.disabled = true; m.hidden = true; ses = {};
  const r = await Promise.allSettled(P.map((p) => auth(p, 'password', { email: d.get('correo').trim(), password: d.get('clave') })));
  b.disabled = false;
  if (r.some((x) => x.status === 'fulfilled')) { ev.target.reset(); return carga(); }
  m.textContent = r.some((x) => x.reason?.estado === 400) ? 'El correo o la contraseña no son correctos.' : r.some((x) => x.reason?.estado === 429) ? 'Demasiados intentos. Espera unos minutos.' : 'No se ha podido conectar. Revisa internet y prueba otra vez.'; m.hidden = false;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && cuando && Object.keys(ses).length && Date.now() - cuando > 3e5) carga(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (Object.keys(ses).length) carga(); else entrada();
