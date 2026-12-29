'use strict';
const P = window.PROYECTOS, $ = (s) => document.querySelector(s);
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const web = (u) => (/^https?:\/\//.test(u || '') ? e(u) : '');
const EST = { approved: 'Aprobada', draft: 'Borrador', published: 'Publicada', publishing: 'Publicándose', failed: 'Ha fallado' };
const TIPO = { reel: 'Reel', story: 'Historia' };
const zona = 'Europe/Madrid', f = (d, o) => new Intl.DateTimeFormat('es-ES', { timeZone: zona, ...o }).format(new Date(d));
const hora = (d) => f(d, { hour: '2-digit', minute: '2-digit' });
const clave = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(new Date(d));
let vista = 'proximas', filtro = '', tipoR = '', datos = {}, cargando = false, cuando = 0, cambios = 0;

// Cuentas de config.js más las añadidas con Facebook, que se leen a través del Supabase que hace de centro
const C = () => P.concat(P.flatMap((p) => (datos[p.id]?.otras || []).map((o) => ({ id: `${p.id}-${o.id}`, num: o.id, nombre: o.nombre, ini: o.nombre.trim().slice(0, 2).toUpperCase(), color: '#5b4b8a', pagina: o.page_id, url: p.url, anon: p.anon, proy: p.id }))), P.flatMap((p) => (datos[p.id]?.tiktok || []).map((o) => ({ id: `tt-${o.id}`, tt: o.id, corto: o.nombre, nombre: `${o.nombre} · TikTok`, usuario: o.usuario, datos: o.datos, proy: p.id }))));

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
const renueva = {}; // una sola renovación a la vez por proyecto
async function pide(c, q = '', cuerpo, fn = c.tt ? 'tiktok' : 'panel') {
  const p = c.proy ? cta(c.proy) : c; if ((c.num || c.tt) && cuerpo) cuerpo = { ...cuerpo, cuenta: c.num || c.tt }; if (c.num) q = `?cuenta=${c.num}${q.replace('?', '&')}`;
  for (let i = 0; i < 2; i++) {
    if (!ses[p.id]) throw new Error('sesion');
    if (ses[p.id].x < Date.now()) try { await (renueva[p.id] ??= auth(p, 'refresh_token', { refresh_token: ses[p.id].r }).finally(() => { delete renueva[p.id]; })); } catch (x) {
      if (x.estado >= 400 && x.estado < 500 && x.estado !== 429) { delete ses[p.id]; guarda(); throw new Error('sesion'); } throw x;
    }
    const r = await fetch(`${p.url}/functions/v1/${fn}${q}`, { headers: { Authorization: `Bearer ${p.anon}`, apikey: p.anon, 'x-usuario': ses[p.id].t, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) }, ...(cuerpo ? { method: 'POST', body: JSON.stringify(cuerpo) } : {}) });
    if (r.ok) return r.json();
    if (r.status === 409) { const j = await r.json(); throw Object.assign(new Error(j.error), { datos: j }); }
    if (r.status !== 401) throw new Error('servidor');
    if (i) throw new Error('permiso');
    ses[p.id].x = 0;
  }
}
const FALLO = { sesion: 'hay que cerrar sesión y volver a entrar.', permiso: 'tu usuario no tiene acceso a esta cuenta.', servidor: 'el servidor no responde bien. Prueba dentro de un rato.' };

async function carga() {
  if (cargando) return; cargando = true; const antes = cambios; pinta();
  const lee = async (p) => {
    try { const j = await pide(p); datos[p.id] = { ...j, tiktok: datos[p.id]?.tiktok, ia: datos[p.id]?.ia, fallo: '' }; } catch (x) { datos[p.id] = { publicaciones: [], mas: {}, avisos: [], ...datos[p.id], fallo: FALLO[x.message] || 'no hay conexión. Revisa internet y pulsa Actualizar.' }; }
  };
  await Promise.all(P.map(lee)); await Promise.all([...C().filter((c) => c.proy && !c.tt).map(lee), leeT()]);
  cargando = false; cuando = Date.now();
  if (antes !== cambios) return carga(); // se cambió algo mientras se leía
  if (!Object.keys(ses).length) return entrada();
  pinta(); vuelta(); sigueIA();
}
// Todas las cuentas de TikTok llegan juntas. Si falla, se queda lo que ya se veía
async function leeT() {
  const p = centro(); if (!p) return; const d = datos[p.id], antes = d.tiktok;
  try { const r = await pide(p, '', undefined, 'tiktok'), l = r.cuentas; d.sinT = false; d.ia = r.ia || null; d.tiktok = l.map(({ id, nombre, usuario, datos: x }) => ({ id, nombre, usuario, datos: x })); for (const c of l) datos[`tt-${c.id}`] = { publicaciones: c.publicaciones, avisos: c.avisos, mas: {}, fallo: '' }; } catch (x) {
    if (antes) for (const c of antes) Object.assign(datos[`tt-${c.id}`], { fallo: FALLO[x.message] || 'no hay conexión. Revisa internet y pulsa Actualizar.' }); else d.sinT = true; }
}
async function mas(b) {
  b.disabled = true; b.textContent = 'Cargando…'; let mal = false;
  await Promise.all(C().filter((p) => (!filtro || p.id === filtro) && hayMas(p)).map(async (p) => {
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
  muchas_fotos: 'Ya hay 20 fotos. Quita alguna antes de añadir otra.', publicando: 'Se está publicando algo ahora mismo. Prueba dentro de media hora.', hora_pasada: 'Esa hora ya ha pasado. Elige otra.', sesion: 'Tu sesión ha caducado. Cierra sesión y vuelve a entrar.', permiso: 'Tu usuario no tiene acceso a esta cuenta.',
};
// Manda el cambio de una publicación tal como se ve y guarda aquí cómo queda
async function aplica(c, p, accion, nueva) {
  const n = (await pide(cta(c), '', { accion, id: p.id, estado: p.estado, fecha: p.fecha, texto: p.texto, fotos: p.fotos, nueva })).publicacion;
  cambios++; const l = datos[c].publicaciones, i = l.findIndex((x) => x.id === p.id); if (i >= 0) accion === 'descartar' ? l.splice(i, 1) : l[i] = n; return n;
}
async function cambia(b, accion, nueva) {
  const id = b.dataset.id, c = b.dataset.c, d = datos[c], p = d?.publicaciones.find((x) => x.id === id); if (!p) return;
  const todos = document.querySelectorAll(`[data-id="${id}"][data-c="${c}"]:not(.mini)`); todos.forEach((x) => { x.disabled = true; });
  try {
    const n = await aplica(c, p, accion, nueva);
    pinta(); if ($('#ficha').open) ficha({ ...n, cuenta: c });
    const cuandoSale = `${f(n.fecha, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${hora(n.fecha)}`;
    toast(accion === 'aprobar' ? `Aprobada. Saldrá el ${cuandoSale}.` : accion === 'pausar' ? 'Pausada. No saldrá hasta que la apruebes.' : accion === 'pedir' ? (nueva ? 'Pedido guardado. No saldrá hasta que apruebes la versión nueva.' : 'Pedido anulado. Falta aprobarla.') : accion === 'texto' ? (n.estado === 'approved' ? `Texto guardado. Sigue aprobada para el ${cuandoSale}.` : 'Texto guardado. Falta aprobarla.') : `Cambiada al ${cuandoSale}.${n.estado === 'draft' ? ' Falta aprobarla.' : ''}`);
  } catch (x) {
    todos.forEach((y) => { y.disabled = false; });
    toast(NO[x.message] || 'No sé si se ha guardado. Mira cómo ha quedado antes de repetir.');
    if (x.message !== 'hora_pasada') { if ($('#ficha').open) $('#ficha').close(); cambios++; carga(); }
  }
}
// Pausar o borrar una o varias. Borrar pausa primero: mientras decides, ninguna sale. elegidas = las marcadas en Próximas (null = sin elegir)
let elegidas = null, porBorrar = [], ocupado = false;
const deClave = (k) => { const [c, id] = k.split('|'), p = datos[c]?.publicaciones.find((x) => x.id === id); return p && editable(p) ? { c, p } : null; };
const cuantas = (n, una, varias) => (n === 1 ? `1 ${una}` : `${n} ${varias}`);
async function enTanda(claves, accion) {
  const bien = [], mal = []; ocupado = true; for (const x of document.querySelectorAll('.tanda button,#alta .bot')) x.disabled = true;
  for (const k of claves) { const x = deClave(k); if (!x) { mal.push('cambio'); continue; } if (accion === 'pausar' && x.p.estado === 'draft') { bien.push(k); continue; } try { await aplica(x.c, x.p, accion); bien.push(k); } catch (er) { mal.push(er.message); } }
  ocupado = false; pinta(); if (mal.length) { cambios++; carga(); } return { bien, mal };
}
const noHechas = (mal) => (mal.length === 1 ? ` Una no se ha podido cambiar: ${(NO[mal[0]] || 'no sé si se ha guardado. Mira cómo ha quedado.').replace(/^./, (x) => x.toLowerCase())}` : mal.length ? ` ${mal.length} no se han podido cambiar. Mira cómo han quedado.` : '');
async function pausaVarias() {
  const l = [...elegidas].filter((k) => deClave(k)?.p.estado === 'approved'); if (!l.length) return toast('Las que has elegido ya están en pausa.');
  const { bien, mal } = await enTanda(l, 'pausar'); elegidas = null; pinta(); toast(`${bien.length ? `${cuantas(bien.length, 'pausada. No saldrá', 'pausadas. No saldrán')} hasta que ${bien.length === 1 ? 'la' : 'las'} apruebes.` : ''}${noHechas(mal)}`.trim());
}
async function borra(claves) {
  const antes = claves.filter((k) => deClave(k)?.p.estado === 'approved').length, { bien, mal } = await enTanda(claves, 'pausar'); if ($('#ficha').open) $('#ficha').close();
  if (!bien.length) return toast(noHechas(mal).trim()); porBorrar = bien; const n = bien.length, una = n === 1, dice = antes > mal.length;
  caja(`<p>${una ? `«${titulo(deClave(bien[0]).p)}».` : `Son ${n} publicaciones.`} ${dice ? `Ya ${una ? 'está en pausa: no saldrá' : 'están en pausa: no saldrán'}.` : una ? 'Está en borrador: no saldrá si no la apruebas.' : 'Están en borrador: no saldrán si no las apruebas.'}${e(noHechas(mal))}</p><p class="sv">Si ${una ? 'la borras, desaparece' : 'las borras, desaparecen'} de la app y no se ${una ? 'puede' : 'pueden'} recuperar desde aquí.</p><div class="acc"><button class="bot peligro" data-a="borrar-si">${una ? 'Sí, borrarla' : `Sí, borrar las ${n}`}</button><button class="bot" data-a="cerrar">${dice ? 'Dejar en pausa' : 'No borrar'}</button></div>`, una ? '¿Borrar esta publicación?' : `¿Borrar ${n} publicaciones?`);
}
async function borraSi() {
  const { bien, mal } = await enTanda(porBorrar, 'descartar'); porBorrar = []; elegidas = null; $('#alta').close(); pinta();
  toast(`${bien.length ? `${cuantas(bien.length, 'borrada. No se publicará.', 'borradas. No se publicarán.')}` : ''}${noHechas(mal)}`.trim());
}
const tanda = (l) => { const q = l.filter(editable); if (!q.length) return ''; if (!elegidas) return '<div class="tanda"><button class="bot" data-a="elegir">Elegir varias</button></div>';
  const n = q.filter((p) => elegidas.has(`${p.cuenta}|${p.id}`)).length; return `<div class="tanda on"><b>${n ? cuantas(n, 'elegida', 'elegidas') : 'Marca las que quieras'}</b><button class="bot" data-a="pausar-varias" ${n ? '' : 'disabled'}>Pausar</button><button class="bot peligro" data-a="borrar-varias" ${n ? '' : 'disabled'}>Borrar</button><button class="bot" data-a="elegir-todas">${n === q.length ? 'Ninguna' : 'Todas'}</button><button class="bot" data-a="elegir-no">Cancelar</button></div>`; };
// Si has escrito en el texto y no lo has guardado, no se aprueba el texto antiguo por error
const sinGuardar = (n = 'texto') => { const t = $(`#ficha [name=${n}]`); return $('#ficha').open && t && t.value.trim() !== t.defaultValue.trim(); };
// Hora de España -> fecha exacta. Devuelve null si esa hora no existe (cambio de hora de marzo).
function deMadrid(dia, h) {
  const v = (t) => `${clave(t)} ${f(t, { hour: '2-digit', hourCycle: 'h23' }).slice(0, 2)}`, q = `${dia} ${String(h).padStart(2, '0')}`, base = Date.parse(`${dia}T00:00:00Z`) + h * 36e5;
  const t = [1, 2].map((o) => base - o * 36e5).find((x) => v(x) === q); return t ? new Date(t).toISOString() : null;
}

// ---------- pantallas ----------
const toast = (t) => { const x = $('#toast'); x.textContent = t; if (x.matches(':popover-open')) x.hidePopover(); x.showPopover(); clearTimeout(toast.t); toast.t = setTimeout(() => x.hidePopover(), 3600); };
const cta = (id) => C().find((p) => p.id === id);
const todas = () => C().filter((p) => !filtro || p.id === filtro).flatMap((p) => (datos[p.id]?.publicaciones || []).map((x) => ({ ...x, cuenta: p.id })));
const titulo = (p) => e(p.texto.trim().split('\n')[0] || TIPO[p.tipo] || 'Sin texto');
// La portada y el vídeo de un reel preparado por el sistema se llaman igual
const video = (p) => (/^https:\/\/[a-z]{20}\.supabase\.co\/storage\/v1\/object\/public\/social\/[a-z0-9-]+\.mp4$/.test(p.video || '') ? p.video : p.tipo === 'reel' && /^https:\/\/[a-z]{20}\.supabase\.co\/storage\/v1\/object\/public\/social\/[a-z0-9-]+-reel-[0-9a-f]{8}\.jpg$/.test(p.fotos[0] || '') ? p.fotos[0].replace(/jpg$/, 'mp4') : '');
const est = (p) => `<span class="estado ${e(p.estado)}">${EST[p.estado] || e(p.estado)}</span>`;
const RED = { ig: 'Instagram', fb: 'Facebook', tt: 'TikTok' }, redes = (p) => p.redes.map((r) => RED[r]).join(' y '), esT = (p) => p.redes[0] === 'tt';
const mini = (p, x = '') => { const u = web(p.fotos[0]); return `<button class="mini ${u ? '' : 'sin'}" data-a="ver" data-id="${e(p.id)}" data-c="${p.cuenta}" aria-label="Ver publicación">${u ? `<img src="${u}" alt="" loading="lazy">` : ''}${x}</button>`; };
const filtros = () => `<div class="filtro" role="group" aria-label="Filtrar por cuenta"><button data-f="" aria-pressed="${!filtro}">Todas</button>${C().map((c) => `<button data-f="${c.id}" aria-pressed="${filtro === c.id}">${e(c.nombre)}</button>`).join('')}</div>`;
const cab = (t, x) => `<div class="cab"><h1>${t}</h1>${x}</div>`;
const avisos = () => C().filter((p) => !filtro || p.id === filtro).flatMap((p) => { const d = datos[p.id]; if (!d) return []; return d.fallo ? [`${p.nombre}: ${d.fallo}`] : d.avisos.length ? [`${p.nombre}: ${p.tt ? '' : 'Meta no ha dejado leer todo. '}${d.avisos.join('. ')}`] : []; }).concat(!filtro && C().some((p) => datos[p.id]?.sinT) ? ['No se ha podido leer TikTok. Pulsa Actualizar dentro de un rato.'] : []).map((t) => `<p class="nota">${e(t)}</p>`).join('');
const enlaces = (p) => [[p.ig_url, 'Instagram'], [p.fb_url, 'Facebook'], [p.tt_url, 'TikTok']].filter(([u]) => web(u)).map(([u, t]) => `<a href="${web(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`).join('');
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
// ---------- resultados: lo que da Meta. Un dato que falta se deja fuera, no se cuenta como cero ----------
const num = (x) => new Intl.NumberFormat('es-ES').format(x), esVideo = (p) => p.tipo === 'reel', plural = (x, a, b) => `${num(x)} ${x === 1 ? a : b}`;
const RP = (p) => p.resultados?.tt || p.resultados?.ig, vis = (p) => RP(p)?.visualizaciones; // cada publicación, con los datos de su red principal
const NOMBRE = { visualizaciones: ['visualización', 'visualizaciones'], alcance: ['persona alcanzada', 'personas alcanzadas'], me_gusta: ['me gusta', 'me gusta'], comentarios: ['comentario', 'comentarios'], guardados: ['guardado', 'guardados'], compartidos: ['compartido', 'compartidos'], visitas_perfil: ['visita al perfil', 'visitas al perfil'], seguidores_nuevos: ['seguidor nuevo', 'seguidores nuevos'] };
const datosDe = (d, sin = []) => Object.entries(NOMBRE).filter(([k]) => typeof d?.[k] === 'number' && !sin.includes(k)).map(([k, n]) => plural(d[k], ...n)).concat(typeof d?.ms_vistos_de_media === 'number' ? [`${num(Math.round(d.ms_vistos_de_media / 100) / 10)} s vistos de media`] : []);
const barra = (v, max) => `<span class="barra" aria-hidden="true"><i style="width:${max ? Math.max(1, v / max * 100) : 0}%"></i></span>`;
const suma = (l, k) => { const x = l.map((p) => RP(p)?.[k]).filter((y) => typeof y === 'number'); return x.length ? num(x.reduce((a, y) => a + y, 0)) : '–'; };
const MIN = 4; // con menos publicaciones de cada tipo no se compara
// Porcentaje de alcance: personas alcanzadas frente a los seguidores que tiene hoy la cuenta. Puede pasar del 100 % porque también llega a quien no la sigue
const alc = (p) => RP(p)?.alcance, porc = (x) => `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: x < 10 ? 1 : 0 }).format(x)} %`;
const pAlc = (p) => { const s = datos[p.cuenta]?.cuenta?.seguidores; return typeof alc(p) === 'number' && s > 0 ? alc(p) / s * 100 : null; };
const pInt = (p) => { const d = RP(p), x = ['me_gusta', 'comentarios', 'guardados', 'compartidos'].map((k) => d?.[k]).filter((y) => typeof y === 'number'); return alc(p) > 0 && x.length ? x.reduce((a, y) => a + y, 0) / alc(p) * 100 : null; };
// Ha triunfado: llega al menos a un 50 % más de personas que lo habitual (la mediana) de las otras publicaciones de su cuenta
const TRIUNFO = 1.5, FLOJA = 0.75, CRECE = 3;
function nota(p) {
  const alc = esT(p) ? vis : (x) => RP(x)?.alcance; // TikTok no siempre da las personas alcanzadas: se comparan las visualizaciones
  if (typeof alc(p) !== 'number') return null;
  const o = todas().filter((x) => x.cuenta === p.cuenta && x.id !== p.id && x.estado === 'published' && typeof alc(x) === 'number').map(alc).sort((a, b) => a - b), n = o.length;
  if (n < MIN) return ['espera', 'Aún sin comparar'];
  const m = (o[(n - 1) >> 1] + o[n >> 1]) / 2, v = m ? alc(p) / m : alc(p) ? TRIUNFO : 1;
  if (v >= TRIUNFO) return ['bien', '¡Has triunfado!']; if (Date.now() - new Date(p.fecha) < CRECE * 864e5) return ['espera', 'Todavía creciendo'];
  return v >= FLOJA ? ['media', 'Como siempre'] : ['floja', 'Menos de lo habitual'];
}
const sello = (p) => { const x = nota(p); return x ? `<span class="sello ${x[0]}">${x[1]}</span>` : ''; };
const tasas = (p) => [[pAlc(p), 'de alcance'], [pInt(p), 'de interacción']].filter(([x]) => x !== null).map(([x, t]) => `<span><b>${porc(x)}</b> ${t}</span>`).join('');
function compara(todo) {
  const l = todo.filter((p) => !esT(p)); if (!l.length) return '';
  const g = [['Vídeos', l.filter(esVideo)], ['Fotos', l.filter((p) => !esVideo(p))]].map(([t, x]) => [t, x.map(vis).filter((y) => typeof y === 'number')]), m = g.map(([, x]) => (x.length ? x.reduce((a, y) => a + y, 0) / x.length : 0)), max = Math.max(...m);
  return `<section class="compara"><h2>¿Funcionan mejor los vídeos o las fotos?</h2>${g.every(([, x]) => x.length >= MIN) ? g.map(([t, x], i) => `<div class="par"><span>${t}</span>${barra(m[i], max)}<b>${num(Math.round(m[i]))}</b></div>`).join('') + `<p class="sv">Visualizaciones de media por publicación en Instagram, con ${g.map(([t, x]) => plural(x.length, t === 'Vídeos' ? 'vídeo' : 'publicación con fotos', t === 'Vídeos' ? 'vídeos' : 'publicaciones con fotos')).join(' y ')}.</p>` : `<p class="sv">Todavía no hay datos suficientes. Hacen falta ${MIN} de cada tipo y hay ${g.map(([t, x]) => plural(x.length, t === 'Vídeos' ? 'vídeo' : 'publicación con fotos', t === 'Vídeos' ? 'vídeos' : 'publicaciones con fotos')).join(' y ')}.</p>`}</section>`;
}
const medido = (r) => (r.medido ? `Medido el ${f(r.medido, { day: 'numeric', month: 'long' })} a las ${hora(r.medido)}${typeof r.dias === 'number' ? `, ${plural(Math.round(r.dias), 'día', 'días')} después de salir` : ''}.` : 'Datos de este momento.');
const bloqueR = (p) => { if (p.estado !== 'published') return ''; const r = p.resultados, l = r ? [['Instagram', r.ig], ['Facebook', r.fb], ['TikTok', r.tt]].map(([t, d]) => [t, datosDe(d)]).filter(([, d]) => d.length) : [];
  return `<section class="res"><h3>Resultados</h3>${l.length ? (sello(p) || tasas(p) ? `<p class="tasas">${sello(p)}${tasas(p)}</p>` : '') + l.map(([t, d]) => `<p><b>${t}</b><br>${d.join(' · ')}</p>`).join('') + `<p class="sv">${medido(r)}</p>` : '<p class="sv">Todavía no hay datos.</p>'}</section>`; };
const V = {
  crear: () => vistaCrear(),
  resultados() {
    const todo = todas().filter((p) => p.estado === 'published'), l = todo.filter((p) => p.resultados?.ig || p.resultados?.fb || p.resultados?.tt), v = l.filter((p) => !tipoR || (tipoR === 'reel') === esVideo(p)).sort((a, b) => (vis(b) ?? -1) - (vis(a) ?? -1) || new Date(b.fecha) - new Date(a.fecha)), max = Math.max(0, ...v.map((p) => vis(p) ?? 0));
    const que = { '': 'publicaciones', reel: 'vídeos', foto: 'publicaciones con fotos' }[tipoR];
    return cab('Resultados', filtros()) + avisos() + `<div class="filtro tipos" role="group" aria-label="Filtrar por tipo">${[['', 'Todo'], ['reel', 'Vídeos'], ['foto', 'Fotos']].map(([k, t]) => `<button data-t="${k}" aria-pressed="${tipoR === k}">${t}</button>`).join('')}</div>`
      + (v.length ? `<dl class="cifras">${[['Visualizaciones', 'visualizaciones'], ['Me gusta', 'me_gusta'], ['Comentarios', 'comentarios'], ['Guardados', 'guardados'], ['Compartidos', 'compartidos']].map(([t, k]) => `<div><dt>${t}</dt><dd>${suma(v, k)}</dd></div>`).join('')}${[['Alcance medio', pAlc], ['Interacción media', pInt]].map(([t, g]) => { const x = v.map(g).filter((y) => y !== null); return `<div><dt>${t}</dt><dd>${x.length ? porc(x.reduce((a, y) => a + y, 0) / x.length) : '–'}</dd></div>`; }).join('')}<div><dt>Han triunfado</dt><dd>${v.some((p) => ['bien', 'media', 'floja'].includes(nota(p)?.[0])) ? num(v.filter((p) => nota(p)?.[0] === 'bien').length) : '–'}</dd></div></dl><p class="sv">En ${[v.some((p) => !esT(p)) && 'Instagram', v.some(esT) && 'TikTok'].filter(Boolean).join(' y ')}, sumando ${v.length === 1 ? '1 publicación' : `${v.length} ${que}`}. ${v.some(esT) ? ' TikTok se actualiza una vez al día.' : ''}${v.some((p) => !esT(p) && p.resultados.medido) ? ' Las de tus cuentas fijas se miden a diario durante los 8 primeros días.' : ''}${v.some((p) => !p.resultados.medido && !esT(p)) ? ' Las demás son de este momento.' : ''}</p>${tipoR ? '' : compara(v)}<details class="como"><summary>Cómo se calculan los porcentajes</summary><p class="sv"><b>Alcance:</b> personas a las que llegó, comparadas con los seguidores que tienes hoy. Puede pasar del 100 % porque también llega a gente que no te sigue.</p><p class="sv"><b>Interacción:</b> me gusta, comentarios, guardados y compartidos por cada 100 personas alcanzadas.</p><p class="sv"><b>¡Has triunfado!:</b> llegó al menos a un 50 % más de personas que lo habitual en esa cuenta. En TikTok se comparan las visualizaciones. Hacen falta otras ${MIN} publicaciones con datos para comparar.</p></details><h2 class="sub">De más a menos vistas</h2>${v.map((p) => { const n = vis(p), x = datosDe(RP(p), ['visualizaciones']), y = datosDe(p.resultados.fb); return `<article class="rfila">${mini(p, TIPO[p.tipo] ? `<span class="n">${TIPO[p.tipo]}</span>` : '')}<div><p class="meta"><span>${e(cta(p.cuenta).nombre)}</span><span>${f(p.fecha, { day: 'numeric', month: 'short', year: 'numeric' })}</span>${sello(p)}</p><h3 class="tit">${titulo(p)}</h3>${typeof n === 'number' ? `<p class="valor">${barra(n, max)}<span><b>${num(n)}</b> ${n === 1 ? 'visualización' : 'visualizaciones'}</span></p>` : '<p class="sv">Sin dato de visualizaciones</p>'}${tasas(p) ? `<p class="tasas">${tasas(p)}</p>` : ''}${x.length ? `<p class="meta">${x.map((t) => `<span>${t}</span>`).join('')}</p>` : ''}${y.length ? `<p class="meta"><span>En Facebook: ${y.join(', ')}</span></p>` : ''}</div></article>`; }).join('')}`
        : `<p class="vacio">${tipoR === 'reel' ? 'Todavía no hay ningún vídeo con datos. Se miden cada tarde desde el día en que salen.' : 'Todavía no hay datos. Se miden cada tarde desde el día en que sale cada publicación.'}</p>`);
  },
  proximas() {
    const g = {}; todas().filter(PEND).sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).forEach((p) => (g[clave(p.fecha)] ??= []).push(p));
    if (elegidas) elegidas = new Set([...elegidas].filter(deClave));
    const sin = C().filter((p) => (!filtro || p.id === filtro) && datos[p.id] && !datos[p.id].fallo && !datos[p.id].publicaciones.some(PEND));
    return cab('Próximas', filtros()) + avisos() + sin.map((c) => `<p class="nota">${e(c.nombre)} ${c.tt ? 'no tiene nada programado. Hazlo en Crear.' : c.proy && !datos[c.id].negocio?.ficha ? 'aún no tiene los datos del negocio. Ábrela en Cuentas y pulsa Negocio.' : c.proy && !datos[c.id].negocio.ficha.activa ? 'tiene la preparación automática apagada.' : c.proy ? 'no tiene nada programado. Se prepara solo cada mañana.' : 'no tiene nada programado.'}</p>`).join('')
      + tanda(todas().filter(PEND)) + Object.entries(g).map(([d, ps]) => `<section class="dia"><div class="fecha"><b>${+d.slice(8)}</b><span>${f(ps[0].fecha, { weekday: 'long' })}, ${f(ps[0].fecha, { month: 'long' })}</span></div><div>${ps.map((p) => `<article class="fila">${mini(p, TIPO[p.tipo] ? `<span class="n">${TIPO[p.tipo]}</span>` : '')}<div><p class="meta"><span>${e(cta(p.cuenta).nombre)}</span><span>${hora(p.fecha)}</span></p><h2 class="tit">${titulo(p)}</h2><p class="meta">${est(p)}<span>${redes(p)}</span>${p.pedido ? '<span>Cambio pedido</span>' : ''}${p.estado === 'draft' && pasada(p) ? '<span>Su hora ya pasó</span>' : ''}</p></div>${elegidas && editable(p) ? `<label class="marcar"><input type="checkbox" data-sel="${p.cuenta}|${e(p.id)}" ${elegidas.has(`${p.cuenta}|${p.id}`) ? 'checked' : ''}><span>Elegir<span class="oculto"> ${titulo(p)}</span></span></label>` : `<div class="acc">${boton(p)}<button class="bot" data-a="ver" data-id="${e(p.id)}" data-c="${p.cuenta}">${editable(p) ? 'Ver y cambiar' : 'Ver'}</button>${editable(p) ? `<button class="bot peligro" data-a="borrar" ${ids(p)}>Borrar</button>` : ''}</div>`}</article>`).join('')}</div></section>`).join('');
  },
  publicadas() {
    const l = todas().filter((p) => !PEND(p)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)), m = C().some((p) => (!filtro || p.id === filtro) && hayMas(p));
    return cab('Publicadas', filtros()) + avisos() + (l.length ? `<div class="rejilla">${l.map((p) => `<article>${mini(p, TIPO[p.tipo] ? `<span class="n">${TIPO[p.tipo]}</span>` : p.fotos.length > 1 ? `<span class="n">${p.fotos.length} fotos</span>` : '')}<p class="meta" style="margin-top:10px"><span>${e(cta(p.cuenta).nombre)}</span></p><h2 class="tit">${titulo(p)}</h2><p class="meta">${f(p.fecha, { day: 'numeric', month: 'short', year: 'numeric' })}, ${hora(p.fecha)}</p>${typeof vis(p) === 'number' ? `<p class="meta">${plural(vis(p), ...NOMBRE.visualizaciones)}</p>` : ''}<p class="meta">${enlaces(p)}</p></article>`).join('')}</div>` : '<p class="vacio">No hay publicaciones que mostrar.</p>')
      + (m ? '<button class="bot mas" data-a="mas">Ver más antiguas</button>' : '');
  },
  cuentas() {
    return cab('Cuentas', `<div class="acc"><button class="bot" data-a="actualizar">Actualizar</button>${centro() ? '<button class="bot p" data-a="alta">Añadir cuenta</button>' : ''}</div>`) + avisos() + filaIA() + C().map((c) => {
      if (c.tt) return filaCuenta(c);
      const d = datos[c.id] || {}, n = (d.publicaciones || []).filter((p) => p.estado === 'approved').length, foto = web(d.cuenta?.foto), [perm, pronto] = permiso(d), mal = d.fallo || d.avisos?.length || pronto;
      return `<article class="cuenta"><div class="ini" style="background:${c.color}">${foto ? `<img src="${foto}" alt="">` : e(c.ini)}</div><div><h2>${e(d.cuenta?.nombre || c.nombre)}</h2><p class="sv">${d.cuenta?.ig ? `@${e(d.cuenta.ig)}. ` : ''}${n ? `${n} ${n === 1 ? 'aprobada' : 'aprobadas'}.` : c.proy && d.negocio && !d.negocio.ficha ? 'Faltan los datos del negocio.' : 'Nada aprobado.'}</p>${perm ? `<p class="sv">${perm}</p>` : ''}</div><span class="estado ${mal ? 'draft' : 'approved'}">${mal ? 'Revisar' : 'Conectada'}</span><div class="acc quita"><button class="bot" data-a="comprobar" data-c="${c.id}">Comprobar</button>${c.proy ? `${d.negocio ? `<button class="bot ${d.negocio.ficha ? '' : 'p'}" data-a="negocio" data-c="${c.id}">Negocio</button>` : ''}<button class="bot" data-a="quitar" data-c="${c.id}">Quitar</button>` : ''}</div></article>`;
    }).join('') + '<button class="bot mas solo-movil" data-a="salir">Cerrar sesión</button>';
  },
};
function pinta() {
  if (haciendo) return; // se está haciendo un vídeo: no se toca la pantalla
  $('#entrada').hidden = true; $('#app').hidden = false;
  if (vista !== 'crear' && typeof para === 'function') para();
  if (!(vista === 'crear' && $('#editor') && cuentasT().length)) $('#v').innerHTML = cargando && !Object.keys(datos).length ? '<p class="carga" role="status">Cargando tus publicaciones…</p>' : V[vista]();
  document.querySelectorAll('nav [data-v]').forEach((b) => (b.dataset.v === vista ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (vista === 'crear') muestra();
}
// ---------- añadir cuenta ----------
const KV = 'mis-redes-vuelta', centro = () => P.find((p) => datos[p.id]?.puede_anadir);
const NOA = {
  alta_caducada: 'Ha pasado demasiado tiempo o esta entrada ya se usó. Empieza otra vez.', facebook: 'Facebook no ha completado la entrada. Empieza otra vez.',
  sin_instagram: 'Esa página no tiene un Instagram profesional unido.', sin_rol: 'No tienes permiso para publicar en esa página.', ya_esta: 'Esa cuenta ya está en la app.',
  sesion: NO.sesion, permiso: NO.permiso, cambio: 'Esa página ya no aparece. Empieza otra vez.',
};
let alta = null;
const caja = (h, t = 'Añadir cuenta') => { const d = $('#alta'); d.innerHTML = `<div class="dentro"><div class="arriba"><h2>${e(t)}</h2><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>${h}</div>`; if (!d.open) d.showModal(); };
const altaMal = (x) => caja(`<p class="nota" style="margin:0">${e(x.message === 'faltan_permisos' ? 'Faltan permisos. Empieza otra vez y deja activados todos los que pide Facebook.' : NOA[x.message] || 'No se ha podido conectar. Revisa internet y prueba otra vez.')}</p><button class="bot p" data-a="alta-meta">Empezar otra vez</button>`);
function altaInicio() {
  caja(`<p>Entra con tu Facebook y da permiso. Tu contraseña solo la ve Facebook.</p>
<p class="nota" style="margin:0">Deja marcadas también las páginas que ya usas: ${C().filter((c) => !c.tt).map((c) => e(c.nombre)).join(', ')}. Si quitas alguna, dejará de publicarse.</p>
<p class="sv">Si Facebook dice que ya diste acceso, elige editarlo para marcar la página nueva y su Instagram. El Instagram tiene que ser profesional y estar unido a la página.</p><button class="bot p" data-a="facebook">Continuar con Facebook</button>
<details><summary>¿Facebook dice que un permiso no es válido?</summary><p class="sv">Entra sin estadísticas. Podrás publicar igual, pero solo verás me gusta y comentarios.</p><button class="bot" data-a="facebook" data-basico="1">Entrar sin estadísticas</button></details>`);
}
function altaLista() {
  const ya = new Set(C().filter((c) => !c.proy).map((c) => c.pagina)), otras = new Set(C().filter((c) => c.proy).map((c) => c.pagina)), hay = new Set(alta.paginas.map((x) => x.id));
  const faltan = C().filter((c) => c.pagina && !hay.has(c.pagina));
  const por = (x) => (ya.has(x.id) ? 'Ya está en la app' : !x.ig ? 'Sin Instagram profesional unido' : !x.puede ? 'No puedes publicar en ella' : ''), libres = alta.paginas.filter((x) => !por(x));
  caja(`${faltan.length ? `<p class="nota" style="margin:0"><b>Atención:</b> en Facebook no has marcado ${faltan.map((c) => e(c.nombre)).join(', ')}. Puede dejar de publicarse. Entra otra vez y márcala.</p><button class="bot" data-a="facebook">Entrar otra vez</button>` : ''}
${alta.paginas.length ? `<form class="lista-pag">${alta.paginas.map((x) => { const m = por(x); return `<label class="pag"><input type="radio" name="pagina" value="${e(x.id)}" ${m ? 'disabled' : ''} ${x === libres[0] ? 'checked' : ''}><span>${e(x.nombre)}<br><span class="sv">${x.ig ? `@${e(x.ig)}` : ''}${x.ig && (m || otras.has(x.id)) ? '. ' : ''}${m || (otras.has(x.id) ? 'Ya añadida: renueva su permiso' : '')}</span></span></label>`; }).join('')}${libres.length ? '<button class="bot p">Conectar</button>' : '<p class="sv">No hay ninguna página nueva que se pueda conectar.</p>'}</form>` : '<p>Facebook no ha enseñado ninguna página. Entra otra vez y marca la que quieras añadir.</p><button class="bot p" data-a="facebook">Entrar otra vez</button>'}`);
}
// Al volver de Facebook: la respuesta se guarda un momento, por si antes hay que iniciar sesión en la app
function recoge() {
  const q = new URLSearchParams(location.search); if (!q.has('state') && !q.has('error')) return;
  sessionStorage.setItem(KV, JSON.stringify({ codigo: q.get('code') || '', estado: q.get('state') || '', no: q.has('error') }));
  history.replaceState(null, '', location.pathname);
}
async function vuelta() {
  let v; try { v = JSON.parse(sessionStorage.getItem(KV)); } catch { /* nada que recoger */ }
  if (!v) return; const p = centro(); if (!p) return; sessionStorage.removeItem(KV);
  vista = 'cuentas'; pinta();
  if (v.no || !v.codigo) return toast('No se ha añadido ninguna cuenta: has cancelado en Facebook.');
  caja('<p class="sv" role="status">Leyendo tus páginas…</p>');
  try { alta = { estado: v.estado, paginas: (await pide(p, '', { accion: 'volver', codigo: v.codigo, estado: v.estado })).paginas }; altaLista(); } catch (x) { altaMal(x); }
}
async function aFacebook(b) {
  b.disabled = true;
  try { const u = (await pide(centro(), '', { accion: 'empezar', ...(b.dataset.basico ? { basico: true } : {}) })).url; if (!u.startsWith('https://www.facebook.com/')) throw new Error('url'); location.href = u; } catch (x) { altaMal(x); }
}
$('#alta').addEventListener('submit', async (ev) => {
  ev.preventDefault(); if (ev.target.classList.contains('negocio')) return guardaNegocio(ev.target); const pagina = new FormData(ev.target).get('pagina'), b = ev.target.querySelector('.bot.p'); if (!pagina) return; b.disabled = true; b.textContent = 'Conectando…';
  try {
    await pide(centro(), '', { accion: 'elegir', estado: alta.estado, pagina }); const n = alta.paginas.find((x) => x.id === pagina).nombre;
    alta = null; $('#alta').close(); cambios++; await carga(); toast(`${n} está conectada.`);
    const c = C().find((x) => x.proy && x.pagina === pagina); if (c) comprueba(c.id);
  } catch (x) { altaMal(x); }
});
// ---------- comprobar la conexión ----------
const PRUEBAS = {
  conexion: ['Facebook reconoce el permiso', 'El permiso ya no sirve.'], unido: ['Instagram está unido a la página', 'El Instagram ya no está unido a esta página. Únelos en Meta Business Suite.'],
  ig: ['Puede publicar en Instagram', 'Meta no deja publicar en este Instagram.'], fb: ['Puede publicar en Facebook', 'Falta el permiso para publicar en la página.'], resultados: ['Puede leer los resultados', 'Se publica igual, pero solo verás me gusta y comentarios.'],
};
const SIGNO = { si: ['✓', 'Bien'], no: ['✗', 'Falla'], nose: ['?', 'Sin comprobar'] };
async function comprueba(id) {
  const c = cta(id); if (!c) return; caja('<p class="sv" role="status">Comprobando con Meta…</p>', c.nombre); const m = $('#alta .dentro'); let h;
  try {
    const l = (await pide(c, '', { accion: 'comprobar' })).puntos, mal = l.filter((x) => x.estado === 'no'), falta = c.proy && datos[id]?.negocio && !datos[id].negocio.ficha;
    h = `<p><b>${!mal.length ? (l.some((x) => x.estado === 'nose') ? 'Conectada. Hay algo que Meta no ha dejado comprobar.' : 'Todo bien: la conexión funciona.') : mal.every((x) => x.que === 'resultados') ? 'Conectada, pero sin estadísticas completas.' : 'Hay que arreglar la conexión.'}</b></p><ul class="pruebas">${l.filter((x) => PRUEBAS[x.que]).map((x) => { const [s, t] = SIGNO[x.estado] || SIGNO.nose; return `<li class="${x.estado === 'si' ? 'si' : 'no'}"><span role="img" aria-label="${t}">${s}</span><div>${PRUEBAS[x.que][0]}${x.estado === 'no' ? `<p class="sv">${PRUEBAS[x.que][1]}${x.detalle ? ` Meta dice: ${e(x.detalle)}` : ''}</p>` : x.estado === 'nose' ? '<p class="sv">Meta no ha dado una respuesta clara.</p>' : ''}</div></li>`; }).join('')}</ul>
${mal.length ? `<p class="sv">${c.proy ? 'Para arreglarlo, entra otra vez con Facebook y deja activados todos los permisos. No se pierde nada de la cuenta.' : 'Es una cuenta fija: su permiso se renueva en Supabase. Pídeselo a Claude.'}</p>` : ''}<div class="acc">${mal.length && c.proy ? '<button class="bot" data-a="alta-meta">Entrar otra vez</button>' : ''}${falta ? `<button class="bot p" data-a="negocio" data-c="${c.id}">Seguir con los datos del negocio</button>` : ''}</div>`;
  } catch (x) { h = `<p class="nota" style="margin:0">${e(x.message === 'sesion' || x.message === 'permiso' ? NO[x.message] : 'No se ha podido comprobar. Prueba otra vez dentro de un rato.')}</p><button class="bot" data-a="comprobar" data-c="${c.id}">Comprobar otra vez</button>`; }
  if (m.isConnected && $('#alta').open) caja(h, c.nombre); // si se ha cerrado mientras tanto, no vuelve a aparecer
}
function quitar(b) {
  const c = cta(b.dataset.c), d = $('#alta'); if (!c) return;
  d.innerHTML = `<div class="dentro"><h2>¿Quitar ${e(c.nombre)}?</h2><p>${c.tt ? 'Lo programado no saldrá. Lo ya publicado sigue en TikTok. Tu Buffer no se toca.' : 'Se borran su permiso, su calendario, los datos del negocio y las fotos que has subido aquí. Lo aprobado no saldrá. Lo ya publicado sigue en Instagram y Facebook.'}</p><div class="acc"><button class="bot p" data-a="quitar-si" data-c="${c.id}">Quitar</button><button class="bot" data-a="cerrar">Cancelar</button></div></div>`; d.showModal();
}
async function quitarSi(b) {
  const c = cta(b.dataset.c); b.disabled = true;
  try { await pide(cta(c.proy), '', { accion: 'quitar', cuenta: c.num || c.tt }, c.tt ? 'tiktok' : 'panel'); $('#alta').close(); if (filtro === c.id) filtro = ''; delete datos[c.id]; cambios++; await carga(); toast(`${c.nombre} ya no está en la app.`); } catch (x) { $('#alta').close(); toast(NO[x.message] && x.message !== 'cambio' ? NO[x.message] : 'No se ha podido quitar. Pulsa Actualizar y prueba otra vez.'); }
}
// ---------- datos del negocio ----------
const SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const CAMPOS = [
  ['que', '¿Qué hace el negocio y dónde está?', 600, 2, 1], ['datos', 'Precios, horarios y condiciones que se pueden publicar', 4000, 6, 1, 'Solo se publicará lo que escribas aquí. Mantenlo al día.'],
  ['contacto', '¿Cómo se reserva o se compra?', 400, 2, 1, 'Teléfono, web, WhatsApp… Será público.'], ['clientes', '¿A quién va dirigido?', 400, 2], ['tono', 'Tono', 200, 1, 0, 'Por ejemplo: cercano y alegre.'], ['nunca', '¿Qué no se debe publicar nunca?', 1000, 2],
];
const tiraFotos = (c) => { const l = datos[c].negocio.fotos; return `${l.map((x) => `<div class="mifoto"><img src="${web(x.url)}" alt="Foto del negocio"><button type="button" class="x" data-a="quitar-foto" data-c="${c}" data-foto="${+x.id}" aria-label="Quitar foto">×</button></div>`).join('')}${l.length ? '' : '<p class="sv">Sin fotos: se harán diseños solo con texto.</p>'}`; };
function negocio(c) {
  const n = datos[c].negocio, v = n.ficha || {}, d = $('#alta');
  d.innerHTML = `<form class="dentro negocio" data-c="${c}"><div class="arriba"><h2>${e(cta(c).nombre)}</h2><button type="button" class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>
${CAMPOS.map(([k, t, max, filas, ob, nota]) => `<label>${t}${ob ? '' : ' (opcional)'}<textarea name="${k}" rows="${filas}" maxlength="${max}" ${ob ? 'required' : ''}>${e(v[k])}</textarea>${nota ? `<span class="sv">${nota}</span>` : ''}</label>`).join('')}
<fieldset><legend>Días en que se publica (cuatro como máximo)</legend><div class="dias">${SEMANA.map((x, i) => `<label><input type="checkbox" name="dias" value="${i + 1}" ${(v.dias || [2, 6]).includes(i + 1) ? 'checked' : ''}>${x}</label>`).join('')}</div></fieldset>
<div class="tres"><label>Hora de España<select name="hora">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === (v.hora ?? 16) ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('')}</select></label><label>Español de<select name="espanol">${['España', 'Latinoamérica'].map((x) => `<option ${x === v.espanol ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>Color<input type="color" name="color" value="${/^#[0-9a-f]{6}$/i.test(v.color) ? v.color : '#1f4e5f'}"></label></div>
<fieldset><legend>Fotos del negocio</legend><p class="sv">Sube solo fotos tuyas o con permiso, sin caras de menores. Quedan en una carpeta con enlace público.</p><div class="misfotos">${tiraFotos(c)}</div><label class="bot subir">Añadir fotos<input type="file" accept="image/*" multiple data-c="${c}"></label></fieldset>
<label class="pag"><input type="checkbox" name="activa" ${v.activa === false ? '' : 'checked'}><span>Preparar borradores automáticamente<br><span class="sv">No se publica nada sin que lo apruebes.</span></span></label><button class="bot p">Guardar</button></form>`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
async function guardaNegocio(form) {
  const c = form.dataset.c, d = new FormData(form), b = form.querySelector('.bot.p'), dias = d.getAll('dias').map(Number); if (!dias.length) return toast('Marca al menos un día.'); if (dias.length > 4) return toast('Marca cuatro días como máximo.');
  const ficha = Object.fromEntries(['que', 'datos', 'contacto', 'clientes', 'tono', 'nunca', 'espanol', 'color'].map((k) => [k, d.get(k).trim()])); Object.assign(ficha, { dias, hora: +d.get('hora'), activa: d.has('activa') });
  if (!ficha.que || !ficha.datos || !ficha.contacto) return toast('Rellena los tres campos obligatorios.');
  const antes = datos[c].negocio.ficha, aprob = datos[c].publicaciones.some((p) => p.estado === 'approved'); b.disabled = true;
  try {
    datos[c].negocio.ficha = (await pide(cta(c), '', { accion: 'ficha', ficha })).ficha; cambios++; $('#alta').close(); pinta();
    toast(aprob && antes?.datos !== ficha.datos ? 'Guardado. Revisa lo que ya tienes aprobado: conserva los datos anteriores.' : ficha.activa ? 'Guardado. Los borradores se preparan cada mañana.' : 'Guardado. La preparación automática está apagada.');
  } catch (x) { b.disabled = false; toast(NO[x.message] && x.message !== 'cambio' ? NO[x.message] : 'No se ha podido guardar. Prueba otra vez.'); }
}
// La foto se reduce aquí mismo; al rehacerla se pierden la ubicación y los demás datos ocultos
async function reduce(archivo) {
  const i = await createImageBitmap(archivo), k = Math.min(1, 1920 / Math.max(i.width, i.height)), x = document.createElement('canvas'); x.width = Math.round(i.width * k); x.height = Math.round(i.height * k);
  const t = x.getContext('2d'); t.fillStyle = '#fff'; t.fillRect(0, 0, x.width, x.height); t.drawImage(i, 0, 0, x.width, x.height); return x.toDataURL('image/jpeg', .86).split(',')[1];
}
async function fotos(c, tarea) {
  try { datos[c].negocio.fotos = (await tarea()).fotos; } finally { const m = $(`#alta form[data-c="${c}"] .misfotos`); if (m) m.innerHTML = tiraFotos(c); }
}
$('#alta').addEventListener('change', async (ev) => {
  if (ev.target.type !== 'file' || !ev.target.dataset.c) return; const i = ev.target, c = i.dataset.c, l = [...i.files]; i.disabled = true; let mal = '';
  for (const a of l) { try { const data = await reduce(a); await fotos(c, () => pide(cta(c), '', { accion: 'foto', data })); } catch (x) { mal = NO[x.message] || 'Alguna foto no se ha podido subir. Prueba con otra o en JPG.'; if (x.message === 'muchas_fotos') break; } }
  i.disabled = false; i.value = ''; toast(mal || (l.length === 1 ? 'Foto añadida.' : 'Fotos añadidas.'));
});
function entrada() { elegidas = null; datos = {}; vista = 'proximas'; filtro = ''; $('#v').textContent = ''; $('#app').hidden = true; $('#entrada').hidden = false; for (const d of document.querySelectorAll('dialog[open]')) d.close(); $('#seguir').hidden = !sessionStorage.getItem(KV); }
function ficha(p) {
  const d = $('#ficha'), dejado = d.open && $('#ficha [name=pedido]')?.value, l = enlaces(p), // lo escrito y no pedido no se pierde al guardar otra cosa
    ed = editable(p), fotos = p.fotos.map(web).filter(Boolean);
  const cuando = cta(p.cuenta).proy ? '9:00' : '12:00', suya = ed, sinPedir = !ed || esT(p), que = p.tipo === 'reel' ? 'el vídeo' : p.fotos.length > 1 ? 'las imágenes' : 'la imagen';
  const pide = sinPedir ? '' : p.pedido ? `<section class="res"><h3>Cambio pedido</h3><p class="texto">${e(p.pedido)}</p><p class="sv">Se prepara cada día a las ${cuando}, hora de España. Después verás aquí la versión nueva para aprobarla. Si la apruebas ahora, saldrá sin el cambio.</p><div class="acc"><button class="bot" data-a="anular" ${ids(p)}>Anular el pedido</button></div></section>`
    : `<form class="redacta pide" ${ids(p)}><label>¿Quieres cambiar ${que}?<textarea name="pedido" rows="3" maxlength="600" placeholder="Por ejemplo: pon otra foto en la portada"></textarea></label><p class="sv">Claude prepara la versión nueva a las ${cuando}, hora de España.${p.estado === 'approved' ? ' Mientras tanto queda en borrador y no sale.' : ''} Tendrás que aprobarla.</p><div class="acc"><button class="bot" ${ids(p)}>Pedir el cambio</button></div></form>`;
  d.innerHTML = `<div class="dentro"><div class="arriba"><p class="meta"><b style="color:var(--tinta)">${e(cta(p.cuenta).nombre)}</b>${est(p)}</p><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>${video(p) ? `<video class="clip" src="${video(p)}" poster="${fotos[0]}" controls playsinline preload="metadata" aria-label="Vídeo"></video>` : fotos.length ? `<div class="pase" tabindex="0" aria-label="Fotos">${fotos.map((x, i) => `<img src="${x}" alt="Foto ${i + 1} de ${fotos.length}">`).join('')}</div>` : ''}<p class="sv">${p.estado === 'published' ? 'Salió el' : p.estado === 'approved' ? 'Saldrá el' : 'Prevista para el'} ${f(p.fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} a las ${hora(p.fecha)} (hora de España), en ${redes(p)}.</p>${ed ? `${p.estado === 'draft' && pasada(p) ? '<p class="nota" style="margin:0">Su hora ya pasó. Elige otra para poder aprobarla.</p>' : ''}${boton(p) ? `<div class="acc">${boton(p)}</div>` : ''}${horas(p)}` : ''}${p.estado === 'failed' ? '<p class="sv">No se repite sola, por si llegó a salir en alguna red. Míralo antes en ${redes(p)}.</p>' : ''}${p.error && p.estado !== 'published' ? `<p class="nota" style="margin:0">Último error: ${e(p.error)}</p>` : ''}${l ? `<p class="meta">${l}</p>` : ''}${bloqueR(p)}${suya ? `<form class="redacta" ${ids(p)}><label>Texto<textarea name="texto" rows="12" maxlength="2200" required>${e(p.texto)}</textarea></label><div class="acc"><button class="bot" ${ids(p)}>${p.estado === 'approved' ? 'Guardar y mantener aprobada' : 'Guardar texto'}</button><button type="button" class="bot peligro" data-a="borrar" ${ids(p)}>Borrar</button></div></form>${pide}` : `<p class="texto">${e(p.texto)}</p>`}</div>`;
  if (dejado) $('#ficha [name=pedido]')?.setRangeText(dejado);
  if (!d.open) { d.showModal(); d.scrollTop = 0; }
}
document.addEventListener('change', (ev) => { const t = ev.target, k = t.dataset?.sel; if (!k || !elegidas) return; if (ocupado) { t.checked = !t.checked; return; } t.checked ? elegidas.add(k) : elegidas.delete(k); $('.tanda').outerHTML = tanda(todas().filter(PEND)); });
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) { if (ev.target.tagName === 'DIALOG') ev.target.close(); return; }
  if (b.dataset.e) return; if (ocupado) return; if (haciendo) return toast('Se está haciendo el vídeo. Espera un momento.');
  if (b.dataset.v) { elegidas = null; vista = b.dataset.v; pinta(); scrollTo(0, 0); return; }
  if ('t' in b.dataset) { tipoR = b.dataset.t; pinta(); return; }
  if ('f' in b.dataset) { elegidas &&= new Set(); filtro = b.dataset.f; pinta(); return; }
  const a = b.dataset.a;
  if (a === 'ver') { const p = datos[b.dataset.c]?.publicaciones.find((x) => x.id === b.dataset.id); if (p) ficha({ ...p, cuenta: b.dataset.c }); }
  if (a === 'cerrar') b.closest('dialog').close();
  if (a === 'mas') mas(b);
  if (a === 'alta') altaElige();
  if (a === 'alta-meta') altaInicio();
  if (a === 'alta-tiktok') altaTiktok();
  if (a === 'alta-ia') altaIA();
  if (a === 'ia-salir') salirIA(b);
  if (a === 'ia-otra') otraIA(b.dataset.x);
  if (a === 'ia-parte') parteIA(b);
  if (a === 'datos-ia') altaDatos(cta(b.dataset.c));
  if (a === 'renombrar') renombra(cta(b.dataset.c));
  if (a === 'crear') { ed ??= nuevoEd(); if (!haciendo) { ed.cuenta = b.dataset.c; propon(); } vista = 'crear'; $('#v').textContent = ''; pinta(); scrollTo(0, 0); }
  if (a === 'facebook') aFacebook(b);
  if (a === 'comprobar') comprueba(b.dataset.c);
  if (a === 'quitar') quitar(b);
  if (a === 'quitar-si') quitarSi(b);
  if (a === 'negocio') negocio(b.dataset.c);
  if (a === 'quitar-foto') { b.disabled = true; fotos(b.dataset.c, () => pide(cta(b.dataset.c), '', { accion: 'quitar_foto', foto: +b.dataset.foto })).catch(() => toast('No se ha podido quitar la foto. Prueba otra vez.')); }
  if (a === 'elegir') { elegidas = new Set(); pinta(); }
  if (a === 'elegir-no') { elegidas = null; pinta(); }
  if (a === 'elegir-todas') { const l = todas().filter((p) => PEND(p) && editable(p)).map((p) => `${p.cuenta}|${p.id}`); elegidas = new Set(l.every((k) => elegidas.has(k)) ? [] : l); pinta(); }
  if (a === 'pausar-varias') pausaVarias();
  if (a === 'borrar-varias') borra([...elegidas]);
  if (a === 'borrar') { if (sinGuardar()) toast('Has cambiado el texto. Guárdalo o cierra antes de borrar.'); else if (sinGuardar('pedido')) toast('Has escrito un cambio. Pídelo o bórralo antes.'); else { b.disabled = true; borra([`${b.dataset.c}|${b.dataset.id}`]); } }
  if (a === 'borrar-si') borraSi();
  if (a === 'aprobar' || a === 'pausar') { if (sinGuardar()) toast(`Has cambiado el texto. Guárdalo antes de ${a}.`); else if (sinGuardar('pedido')) toast('Has escrito un cambio. Pídelo o bórralo antes.'); else cambia(b, a); }
  if (a === 'anular') { if (sinGuardar()) toast('Has cambiado el texto. Guárdalo primero.'); else cambia(b, 'pedir', ''); }
  if (a === 'actualizar') { b.disabled = true; b.textContent = 'Actualizando…'; carga(); }
  if (a === 'salir') { for (const p of P) if (ses[p.id]) fetch(`${p.url}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: p.anon, Authorization: `Bearer ${ses[p.id].t}` } }).catch(() => {}); ses = {}; localStorage.removeItem(K); entrada(); }
});
$('#ficha').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (ev.target.classList.contains('pide')) { const t = ev.target.pedido.value.trim(); return !t ? toast('Escribe qué quieres cambiar.') : sinGuardar() ? toast('Has cambiado el texto. Guárdalo primero.') : cambia(ev.target.querySelector('button'), 'pedir', t); }
  if (ev.target.classList.contains('redacta')) { const t = ev.target.texto.value.trim(); return t ? cambia(ev.target.querySelector('button'), 'texto', t) : toast('Escribe el texto.'); }
  if (sinGuardar()) return toast('Has cambiado el texto. Guárdalo primero.'); const d = new FormData(ev.target), nueva = deMadrid(d.get('dia'), +d.get('hora')), p = datos[ev.target.dataset.c]?.publicaciones.find((x) => x.id === ev.target.dataset.id);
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
recoge();
if (Object.keys(ses).length) carga(); else entrada();
