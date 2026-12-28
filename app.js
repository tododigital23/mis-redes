'use strict';
const P = window.PROYECTOS, $ = (s) => document.querySelector(s);
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const web = (u) => (/^https?:\/\//.test(u || '') ? e(u) : '');
const EST = { approved: 'Aprobada', draft: 'Borrador', published: 'Publicada', publishing: 'Publicándose', failed: 'Ha fallado' };
const TIPO = { reel: 'Reel', story: 'Historia' };
const zona = 'Europe/Madrid', f = (d, o) => new Intl.DateTimeFormat('es-ES', { timeZone: zona, ...o }).format(new Date(d));
const hora = (d) => f(d, { hour: '2-digit', minute: '2-digit' });
const clave = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(new Date(d));
let vista = 'proximas', filtro = '', datos = {}, cargando = false, cuando = 0, cambios = 0;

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
async function pide(p, q = '', cuerpo) {
  for (let i = 0; i < 2; i++) {
    if (!ses[p.id]) throw new Error('sesion');
    if (ses[p.id].x < Date.now()) try { await auth(p, 'refresh_token', { refresh_token: ses[p.id].r }); } catch (x) {
      if (x.estado >= 400 && x.estado < 500 && x.estado !== 429) { delete ses[p.id]; guarda(); throw new Error('sesion'); } throw x;
    }
    const r = await fetch(`${p.url}/functions/v1/panel${q}`, { headers: { Authorization: `Bearer ${p.anon}`, apikey: p.anon, 'x-usuario': ses[p.id].t, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) }, ...(cuerpo ? { method: 'POST', body: JSON.stringify(cuerpo) } : {}) });
    if (r.ok) return r.json();
    if (r.status === 409) throw new Error((await r.json()).error);
    if (r.status !== 401) throw new Error('servidor');
    if (i) throw new Error('permiso');
    ses[p.id].x = 0;
  }
}
const FALLO = { sesion: 'hay que cerrar sesión y volver a entrar.', permiso: 'tu usuario no tiene acceso a esta cuenta.', servidor: 'el servidor no responde bien. Prueba dentro de un rato.' };

async function carga() {
  if (cargando) return; cargando = true; const antes = cambios; pinta();
  await Promise.all(P.map(async (p) => {
    try { const j = await pide(p); datos[p.id] = { ...j, fallo: '' }; } catch (x) { datos[p.id] = { publicaciones: [], mas: {}, avisos: [], ...datos[p.id], fallo: FALLO[x.message] || 'no hay conexión. Revisa internet y pulsa Actualizar.' }; }
  }));
  cargando = false; cuando = Date.now();
  if (antes !== cambios) return carga(); // se cambió algo mientras se leía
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

// ---------- cambios: aprobar, pausar y mover ----------
const NO = {
  cambio: 'Esta publicación ha cambiado mientras la mirabas. Revísala otra vez.', ya_salio: 'Ya ha empezado a publicarse y no se puede cambiar.',
  hora_pasada: 'Esa hora ya ha pasado. Elige otra.', sesion: 'Tu sesión ha caducado. Cierra sesión y vuelve a entrar.', permiso: 'Tu usuario no tiene acceso a esta cuenta.',
};
async function cambia(b, accion, nueva) {
  const id = b.dataset.id, c = b.dataset.c, d = datos[c], p = d?.publicaciones.find((x) => x.id === id); if (!p) return;
  const todos = document.querySelectorAll(`[data-id="${id}"][data-c="${c}"]:not(.mini)`); todos.forEach((x) => { x.disabled = true; });
  try {
    const n = (await pide(cta(c), '', { accion, id, estado: p.estado, fecha: p.fecha, texto: p.texto, fotos: p.fotos, nueva })).publicacion;
    cambios++; const l = datos[c].publicaciones, i = l.findIndex((x) => x.id === id); if (i >= 0) l[i] = n;
    pinta(); if ($('#ficha').open) ficha({ ...n, cuenta: c });
    const cuandoSale = `${f(n.fecha, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${hora(n.fecha)}`;
    toast(accion === 'aprobar' ? `Aprobada. Saldrá el ${cuandoSale}.` : accion === 'pausar' ? 'Pausada. No saldrá hasta que la apruebes.' : `Cambiada al ${cuandoSale}.${n.estado === 'draft' ? ' Falta aprobarla.' : ''}`);
  } catch (x) {
    todos.forEach((y) => { y.disabled = false; });
    toast(NO[x.message] || 'No sé si se ha guardado. Mira cómo ha quedado antes de repetir.');
    if (x.message !== 'hora_pasada') { if ($('#ficha').open) $('#ficha').close(); cambios++; carga(); }
  }
}
// Hora de España -> fecha exacta. Devuelve null si esa hora no existe (cambio de hora de marzo).
function deMadrid(dia, h) {
  const v = (t) => `${clave(t)} ${f(t, { hour: '2-digit', hourCycle: 'h23' }).slice(0, 2)}`, q = `${dia} ${String(h).padStart(2, '0')}`, base = Date.parse(`${dia}T00:00:00Z`) + h * 36e5;
  const t = [1, 2].map((o) => base - o * 36e5).find((x) => v(x) === q); return t ? new Date(t).toISOString() : null;
}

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
const ids = (p) => `data-id="${e(p.id)}" data-c="${p.cuenta}"`;
const pasada = (p) => new Date(p.fecha) <= Date.now();
const editable = (p) => p.estado === 'draft' || p.estado === 'approved';
const boton = (p) => (p.estado === 'approved' ? `<button class="bot" data-a="pausar" ${ids(p)}>Pausar</button>` : p.estado === 'draft' && !pasada(p) ? `<button class="bot p" data-a="aprobar" ${ids(p)}>Aprobar</button>` : '');
const horas = (p) => { const h = +f(p.fecha, { hour: '2-digit', hourCycle: 'h23' }).slice(0, 2); return `<form class="cuando" ${ids(p)}><label>Día<input type="date" name="dia" required min="${clave(Date.now())}" value="${clave(p.fecha)}"></label><label>Hora de España<select name="hora">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === h ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('')}</select></label><button class="bot" ${ids(p)}>Guardar hora</button></form>`; };
const DIAS = (s) => Math.floor((s * 1000 - Date.now()) / 864e5), fechaS = (s) => f(s * 1000, { day: 'numeric', month: 'long', year: 'numeric' });
// Aviso si el permiso de Meta caduca pronto; texto normal si no
const permiso = (d) => { const p = d.cuenta?.permiso; if (!d.cuenta) return ['', 0]; if (!p) return ['No se ha podido comprobar si el permiso de Meta caduca.', 0];
  if (p.caduca) return [`El permiso de Meta caduca el ${fechaS(p.caduca)}.${DIAS(p.caduca) < 21 ? ' Hay que renovarlo antes.' : ''}`, DIAS(p.caduca) < 21];
  return p.datos && DIAS(p.datos) < 21 ? [`Meta pide renovar el acceso a los datos antes del ${fechaS(p.datos)}.`, 1] : ['El permiso de Meta no caduca.', 0]; };
const V = {
  proximas() {
    const g = {}; todas().filter(PEND).sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).forEach((p) => (g[clave(p.fecha)] ??= []).push(p));
    const sin = P.filter((p) => (!filtro || p.id === filtro) && datos[p.id] && !datos[p.id].fallo && !datos[p.id].publicaciones.some(PEND));
    return cab('Próximas', filtros()) + avisos() + sin.map((c) => `<p class="nota">${e(c.nombre)} no tiene nada programado.</p>`).join('')
      + Object.entries(g).map(([d, ps]) => `<section class="dia"><div class="fecha"><b>${+d.slice(8)}</b><span>${f(ps[0].fecha, { weekday: 'long' })}, ${f(ps[0].fecha, { month: 'long' })}</span></div><div>${ps.map((p) => `<article class="fila">${mini(p)}<div><p class="meta"><span>${e(cta(p.cuenta).nombre)}</span><span>${hora(p.fecha)}</span></p><h2 class="tit">${titulo(p)}</h2><p class="meta">${est(p)}<span>${redes(p)}</span>${p.estado === 'draft' && pasada(p) ? '<span>Su hora ya pasó</span>' : ''}</p></div><div class="acc">${boton(p)}<button class="bot" data-a="ver" data-id="${e(p.id)}" data-c="${p.cuenta}">Ver</button></div></article>`).join('')}</div></section>`).join('');
  },
  publicadas() {
    const l = todas().filter((p) => !PEND(p)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)), m = P.some((p) => (!filtro || p.id === filtro) && hayMas(p));
    return cab('Publicadas', filtros()) + avisos() + (l.length ? `<div class="rejilla">${l.map((p) => `<article>${mini(p, p.fotos.length > 1 ? `<span class="n">${p.fotos.length} fotos</span>` : TIPO[p.tipo] ? `<span class="n">${TIPO[p.tipo]}</span>` : '')}<p class="meta" style="margin-top:10px"><span>${e(cta(p.cuenta).nombre)}</span></p><h2 class="tit">${titulo(p)}</h2><p class="meta">${f(p.fecha, { day: 'numeric', month: 'short', year: 'numeric' })}, ${hora(p.fecha)}</p><p class="meta">${enlaces(p)}</p></article>`).join('')}</div>` : '<p class="vacio">No hay publicaciones que mostrar.</p>')
      + (m ? '<button class="bot mas" data-a="mas">Ver más antiguas</button>' : '');
  },
  cuentas() {
    return cab('Cuentas', '<button class="bot" data-a="actualizar">Actualizar</button>') + avisos() + P.map((c) => {
      const d = datos[c.id] || {}, n = (d.publicaciones || []).filter((p) => p.estado === 'approved').length, foto = web(d.cuenta?.foto), [perm, pronto] = permiso(d), mal = d.fallo || d.avisos?.length || pronto;
      return `<article class="cuenta"><div class="ini" style="background:${c.color}">${foto ? `<img src="${foto}" alt="">` : e(c.ini)}</div><div><h2>${e(d.cuenta?.nombre || c.nombre)}</h2><p class="sv">${d.cuenta?.ig ? `@${e(d.cuenta.ig)}. ` : ''}${n ? `${n} ${n === 1 ? 'aprobada' : 'aprobadas'}.` : 'Nada aprobado.'}</p>${perm ? `<p class="sv">${perm}</p>` : ''}</div><span class="estado ${mal ? 'draft' : 'approved'}">${mal ? 'Revisar' : 'Conectada'}</span></article>`;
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
  const d = $('#ficha'), l = enlaces(p), ed = editable(p), fotos = p.fotos.map(web).filter(Boolean);
  d.innerHTML = `<div class="dentro"><div class="arriba"><p class="meta"><b style="color:var(--tinta)">${e(cta(p.cuenta).nombre)}</b>${est(p)}</p><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>${fotos.length ? `<div class="pase" tabindex="0" aria-label="Fotos">${fotos.map((x, i) => `<img src="${x}" alt="Foto ${i + 1} de ${fotos.length}">`).join('')}</div>` : ''}<p class="sv">${p.estado === 'published' ? 'Salió el' : p.estado === 'approved' ? 'Saldrá el' : 'Prevista para el'} ${f(p.fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} a las ${hora(p.fecha)} (hora de España), en ${redes(p)}.</p>${ed ? `${p.estado === 'draft' && pasada(p) ? '<p class="nota" style="margin:0">Su hora ya pasó. Elige otra para poder aprobarla.</p>' : ''}${boton(p) ? `<div class="acc">${boton(p)}</div>` : ''}${horas(p)}` : ''}${p.estado === 'failed' ? '<p class="sv">No se repite sola, por si llegó a salir en alguna red. Míralo antes en Instagram y Facebook.</p>' : ''}${p.error && p.estado !== 'published' ? `<p class="nota" style="margin:0">Último error: ${e(p.error)}</p>` : ''}${l ? `<p class="meta">${l}</p>` : ''}<p class="texto">${e(p.texto)}</p></div>`;
  if (!d.open) { d.showModal(); d.scrollTop = 0; }
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) { if (ev.target.tagName === 'DIALOG') ev.target.close(); return; }
  if (b.dataset.v) { vista = b.dataset.v; pinta(); scrollTo(0, 0); return; }
  if ('f' in b.dataset) { filtro = b.dataset.f; pinta(); return; }
  const a = b.dataset.a;
  if (a === 'ver') { const p = datos[b.dataset.c]?.publicaciones.find((x) => x.id === b.dataset.id); if (p) ficha({ ...p, cuenta: b.dataset.c }); }
  if (a === 'cerrar') b.closest('dialog').close();
  if (a === 'mas') mas(b);
  if (a === 'aprobar' || a === 'pausar') cambia(b, a);
  if (a === 'actualizar') { b.disabled = true; b.textContent = 'Actualizando…'; carga(); }
  if (a === 'salir') { for (const p of P) if (ses[p.id]) fetch(`${p.url}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: p.anon, Authorization: `Bearer ${ses[p.id].t}` } }).catch(() => {}); ses = {}; localStorage.removeItem(K); entrada(); }
});
$('#ficha').addEventListener('submit', (ev) => {
  ev.preventDefault(); const d = new FormData(ev.target), nueva = deMadrid(d.get('dia'), +d.get('hora')), p = datos[ev.target.dataset.c]?.publicaciones.find((x) => x.id === ev.target.dataset.id);
  if (!nueva) return toast('Esa hora no existe ese día por el cambio de hora. Elige otra.');
  if (new Date(nueva) <= Date.now()) return toast(NO.hora_pasada);
  if (p && +new Date(p.fecha) === +new Date(nueva)) return toast('Ya está a esa hora.');
  cambia(ev.target.querySelector('button'), 'mover', nueva);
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
