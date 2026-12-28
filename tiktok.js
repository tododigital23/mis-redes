'use strict';
// TikTok en Mis redes: conectar Buffer, poner nombre a cada cuenta y montar vídeos con fotos. Se carga antes que app.js y usa sus funciones.
// El vídeo se hace en este mismo navegador; a internet solo sale el resultado, cuando pulsas publicar.
const API_BUFFER = 'https://publish.buffer.com/settings/api', BUFFER = 'https://publish.buffer.com/';
const pideT = (cuerpo) => pide(centro(), '', cuerpo, 'tiktok');
const NOT = { clave_mala: 'Buffer no acepta esa clave. Cópiala entera o crea otra.', buffer: 'Buffer no responde bien. Prueba dentro de un rato.', cambio: 'Esta cuenta ha cambiado. Pulsa Actualizar.' };
const malT = (x, t) => toast(NOT[x.message] || NO[x.message] || t);

// ---------- conectar ----------
let claveT = '', encontrados = [];
const fila = (c, i) => `<div class="tk"><label class="pag"><input type="checkbox" name="c${i}" ${encontrados.filter((x) => !x.ya).length <= 3 && !c.ya ? 'checked' : ''}><span>@${e(c.usuario)}${c.ya ? '<br><span class="sv">Ya está en la app</span>' : ''}</span></label><label>¿Qué nombre le pones?<input name="n${i}" maxlength="40" value="${e(C().find((x) => x.tt && x.usuario === c.usuario)?.corto || c.nombre || c.usuario)}" placeholder="Por ejemplo: Taller el buda"></label></div>`;
const elige = () => `<form class="tk-elige">${encontrados.map(fila).join('')}<button class="bot p">Guardar en la app</button></form>`;
const pasos = (abierto) => `<details ${abierto ? 'open' : ''}><summary>${abierto ? 'Conectar con una clave de Buffer' : '¿Es otra cuenta de Buffer? Usa otra clave'}</summary><ol class="pasos">
<li>En Buffer, conecta tu TikTok en <b>Channels</b>.<br><a class="bot" href="${BUFFER}" target="_blank" rel="noopener noreferrer">Abrir Buffer</a></li>
<li>Crea una clave en la página de la API y marca todos los permisos de cuenta, publicaciones, archivos (assets) y estadísticas.<br><a class="bot p" href="${API_BUFFER}" target="_blank" rel="noopener noreferrer">Ir directo a la API de Buffer</a></li>
<li><form class="tk-clave"><label>Pega aquí la clave<input type="password" name="clave" autocomplete="off" required minlength="16" maxlength="600"></label><p class="sv">Se guarda cifrada en tu servidor. Nadie puede volver a verla, tampoco en la app.</p><button class="bot p">Buscar mis TikTok</button></form></li></ol></details>`;
const altaElige = () => caja(`<p>¿Qué quieres añadir?</p><button class="bot p" data-a="alta-meta">Instagram y Facebook</button><button class="bot p" data-a="alta-tiktok">TikTok</button>`);
async function altaTiktok() {
  claveT = ''; encontrados = []; caja('<p class="sv" role="status">Buscando tus TikTok en Buffer…</p>', 'Añadir TikTok'); const m = $('#alta .dentro');
  try { encontrados = (await pideT({ accion: 'buscar' })).canales; } catch { /* sin clave guardada o Buffer no responde: se puede pegar una */ }
  if (!m.isConnected || !$('#alta').open) return;
  const nuevos = encontrados.some((c) => !c.ya);
  caja(`${nuevos ? `<p>Estos TikTok están conectados en tu Buffer. Ponles nombre para saber cuál es cada uno.</p>${elige()}` : encontrados.length ? `<p>En tu Buffer solo ${encontrados.length === 1 ? 'está' : 'están'} ${encontrados.map((c) => `<b>@${e(c.usuario)}</b>`).join(', ')}, y ya ${encontrados.length === 1 ? 'lo tienes' : 'los tienes'} aquí.</p><p class="sv">Para añadir otro, conéctalo en Buffer (Channels, Connect, TikTok) y vuelve a buscar. Cierra antes la sesión del TikTok anterior en tiktok.com, o Buffer cogerá el mismo.</p><div class="acc"><a class="bot" href="${BUFFER}" target="_blank" rel="noopener noreferrer">Abrir Buffer</a><button class="bot p" data-a="alta-tiktok">Buscar otra vez</button></div>` : ''}${pasos(!encontrados.length)}`, 'Añadir TikTok');
}
async function enviaTiktok(form) {
  const b = form.querySelector('.bot.p:not(a)'), d = new FormData(form); b.disabled = true;
  try {
    if (form.classList.contains('tk-clave')) {
      claveT = d.get('clave').trim(); encontrados = (await pideT({ accion: 'buscar', clave: claveT })).canales;
      if (!encontrados.length) { claveT = ''; toast('La clave funciona, pero en ese Buffer no hay ningún TikTok conectado.'); b.disabled = false; return; }
      return caja(`<p>Clave correcta. Ponles nombre para saber cuál es cada uno.</p>${elige()}`, 'Añadir TikTok');
    }
    if (form.classList.contains('tk-nombre')) {
      await pideT({ accion: 'nombre', cuenta: +form.dataset.id, nombre: d.get('nombre') }); $('#alta').close(); cambios++; await carga(); return toast('Nombre guardado.');
    }
    const canales = encontrados.map((c, i) => d.has(`c${i}`) && { canal: c.canal, nombre: d.get(`n${i}`).trim() }).filter(Boolean);
    if (!canales.length || canales.some((c) => !c.nombre)) { b.disabled = false; return toast(canales.length ? 'Escribe un nombre para cada cuenta.' : 'Marca al menos una cuenta.'); }
    await pideT({ accion: 'guardar', canales, ...(claveT ? { clave: claveT } : {}) }); claveT = ''; $('#alta').close(); cambios++; vista = 'cuentas'; await carga();
    toast(canales.length === 1 ? `${canales[0].nombre} está conectada.` : 'Cuentas conectadas.');
  } catch (x) { b.disabled = false; malT(x, 'No se ha podido conectar. Prueba otra vez.'); }
}
const renombra = (c) => caja(`<form class="tk-nombre dentro0" data-id="${c.tt}"><label>Nombre<input name="nombre" maxlength="40" required value="${e(c.corto)}"></label><p class="sv">Solo cambia en esta app. En TikTok sigue siendo @${e(c.usuario)}.</p><button class="bot p">Guardar</button></form>`, 'Cambiar nombre');
document.addEventListener('submit', (ev) => { if (/\btk-/.test(ev.target.className)) { ev.preventDefault(); ev.stopImmediatePropagation(); enviaTiktok(ev.target); } }, true);
const filaCuenta = (c) => { const d = datos[c.id] || {}, l = d.publicaciones || [], n = l.filter((p) => p.estado === 'approved').length, mal = d.avisos?.length;
  return `<article class="cuenta"><div class="ini" style="background:#111">TT</div><div><h2>${e(c.corto)}</h2><p class="sv">TikTok, @${e(c.usuario)}. ${n ? `${n} ${n === 1 ? 'aprobada' : 'aprobadas'}.` : 'Nada programado.'}</p></div><span class="estado ${mal ? 'draft' : 'approved'}">${mal ? 'Revisar' : 'Conectada'}</span><div class="acc quita"><button class="bot p" data-a="crear" data-c="${c.id}">Crear vídeo</button><button class="bot" data-a="renombrar" data-c="${c.id}">Nombre</button><button class="bot" data-a="quitar" data-c="${c.id}">Quitar</button></div></article>`; };

// ---------- editor: estado ----------
const W = 1080, H = 1920, FPS = 30, MAX_F = 10;
const ESTILOS = { limpio: 'Limpio', cartel: 'Cartel', revista: 'Revista', marco: 'Marco', papel: 'Papel', franja: 'Franja' };
const MOVER = { acercar: 'Acercar', alejar: 'Alejar', lado: 'De lado', quieto: 'Quieta' }, PASOS = { fundido: 'Fundido', desliza: 'Deslizar', cortina: 'Cortina', corte: 'Corte' }, RITMO = { 2: 'Rápido', 3: 'Normal', 4.5: 'Tranquilo' };
const VER = { c: 'Centro', a: 'Arriba o izquierda', b: 'Abajo o derecha', todo: 'Entera' };
const nuevoEd = () => ({ cuenta: '', modo: 'fotos', fotos: [], estilo: '', mover: 'acercar', paso: 'fundido', ritmo: 3, color: '#1f4e5f', cierre: '', texto: '', ia: false, cuando: 'ya', dia: clave(Date.now() + 864e5), hora: 16, clip: null });
let ed = null, tocando = 0, tVista = 0, haciendo = false;
const cuentasT = () => C().filter((c) => c.tt);
const usados = (c) => (datos[c]?.publicaciones || []).filter((p) => p.estilo).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).map((p) => p.estilo);
// Propone el estilo que hace más tiempo que no usa esa cuenta
const propone = (c) => { const u = usados(c), l = Object.keys(ESTILOS), v = (x) => (u.indexOf(x) < 0 ? 1e9 : u.indexOf(x)); return l.reduce((a, x) => (v(x) > v(a) ? x : a)); };

// ---------- editor: dibujo. Cada fotograma depende solo del instante ----------
const suave = (x) => { const t = Math.min(1, Math.max(0, x)); return 1 - (1 - t) ** 3; };
const claro = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 150; };
function foto(x, f, a, o, w, h, k) {
  const i = f.img, m = ed.mover, z = f.ver === 'todo' ? 1 : m === 'acercar' ? 1 + .12 * k : m === 'alejar' ? 1.12 - .12 * k : m === 'lado' ? 1.14 : 1;
  x.save(); x.beginPath(); x.rect(a, o, w, h); x.clip();
  const cubre = (im, s, px, py) => { const e0 = Math.max(w / im.width, h / im.height) * s; x.drawImage(im, a + (w - im.width * e0) * px, o + (h - im.height * e0) * py, im.width * e0, im.height * e0); };
  if (f.ver === 'todo') { cubre(f.fondo, 1.1, .5, .5); x.fillStyle = '#0006'; x.fillRect(a, o, w, h); const e1 = Math.min(w / i.width, h / i.height); x.drawImage(i, a + (w - i.width * e1) / 2, o + (h - i.height * e1) / 2, i.width * e1, i.height * e1); } else {
    const q = f.ver === 'a' ? 0 : f.ver === 'b' ? 1 : .5; cubre(i, z, m === 'lado' ? Math.min(1, Math.max(0, q + (k - .5) * .3)) : q, q);
  }
  x.restore();
}
// Parte el texto en líneas y baja la letra hasta que quepa
function lineas(x, t, letra, w, h, tam, min = 44) {
  for (let s = tam; ; s -= 4) {
    x.font = letra(s); const l = []; let y = '';
    for (const p of t.split(/\s+/)) { if (y && x.measureText(`${y} ${p}`).width > w) { l.push(y); y = p; } else y = y ? `${y} ${p}` : p; } l.push(y);
    if (s <= min || (l.length * s * 1.15 <= h && l.every((q) => x.measureText(q).width <= w))) return { l, s, alto: l.length * s * 1.15 };
  }
}
const SANS = '"Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif', SERIF = 'Georgia,"Times New Roman",serif';
const L = { limpio: (s) => `800 ${s}px ${SANS}`, cartel: (s) => `900 ${s}px ${SANS}`, revista: (s) => `700 ${s}px ${SERIF}`, marco: (s) => `800 ${s}px ${SANS}`, papel: (s) => `italic 700 ${s}px ${SERIF}`, franja: (s) => `900 ${s}px ${SANS}` };
// Zona segura de TikTok: los botones tapan la derecha y el texto de la publicación, la parte de abajo
const X0 = 80, ANCHO = 820;
function escribe(x, t, v, color, { y, alto, tam, centro: ce, caja: cj, abajo, medio = ce }) {
  if (!t) return; const est = ed.estilo, r = lineas(x, est === 'cartel' ? t.toLocaleUpperCase('es') : t, L[est], ANCHO, alto, tam), y0 = abajo ? y + alto - r.alto : medio ? y + (alto - r.alto) / 2 : y;
  x.save(); x.globalAlpha *= v; x.translate(0, (1 - v) * 50); x.textBaseline = 'middle'; x.textAlign = ce ? 'center' : 'left'; const px = ce ? X0 + ANCHO / 2 : X0;
  r.l.forEach((q, i) => { const cy = y0 + (i + .5) * r.s * 1.15; if (cj) { const w = x.measureText(q).width + 48; x.fillStyle = cj; x.fillRect(ce ? px - w / 2 : px - 24, cy - r.s * .58, w, r.s * 1.16); } x.fillStyle = color; x.fillText(q, px, cy); }); x.restore();
}
function escena(x, i, t, dur) {
  const f = ed.fotos[i], k = Math.min(1, t / dur), v = i ? suave((t - .25) / .45) : 1, c = ed.color, sobre = claro(c) ? '#14181b' : '#fff', S = ed.estilo;
  if (!f) { x.fillStyle = c; x.fillRect(0, 0, W, H); const g = S === 'cartel' ? 150 : 118; x.fillStyle = sobre; x.globalAlpha *= .14; x.beginPath(); x.arc(W * .9, H * .14, 260 + 30 * k, 0, 7); x.arc(0, H * .86, 340 + 30 * k, 0, 7); x.fill(); x.globalAlpha = 1; return escribe(x, ed.cierre, v, sobre, { y: 420, alto: 900, tam: g, centro: S !== 'revista' && S !== 'limpio' }); }
  if (S === 'limpio') { foto(x, f, 0, 0, W, H, k); const g = x.createLinearGradient(0, 700, 0, H); g.addColorStop(0, '#0000'); g.addColorStop(.6, '#000b'); g.addColorStop(1, '#000d'); if (f.texto) { x.fillStyle = g; x.fillRect(0, 700, W, H - 700); } escribe(x, f.texto, v, '#fff', { y: 900, alto: 560, tam: 104, abajo: 1 }); }
  if (S === 'cartel') { foto(x, f, 0, 0, W, H, k); if (f.texto) { x.fillStyle = '#0005'; x.fillRect(0, 0, W, H); } escribe(x, f.texto, v, sobre, { y: 460, alto: 820, tam: 136, centro: 1, caja: c }); }
  if (S === 'revista') { x.fillStyle = '#f5f1e8'; x.fillRect(0, 0, W, H); foto(x, f, 0, 0, W, f.texto ? 1060 : H, k); if (f.texto) { x.fillStyle = c; x.fillRect(X0, 1110, 150 * v, 10); } escribe(x, f.texto, v, '#1b1a17', { y: 1145, alto: 340, tam: 96 }); }
  if (S === 'marco') { x.fillStyle = c; x.fillRect(0, 0, W, H); const h = f.texto ? 1000 : 1240; x.fillStyle = '#fff'; x.fillRect(80, 200, 920, h + 40); foto(x, f, 100, 220, 880, h, k); escribe(x, f.texto, v, sobre, { y: 1280, alto: 230, tam: 92 }); }
  if (S === 'papel') { x.fillStyle = '#ece4d4'; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, 760); x.rotate((i % 2 ? 1 : -1) * .035); x.shadowColor = '#0005'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.fillStyle = '#fff'; x.fillRect(-440, -540, 880, 1080); x.shadowColor = 'transparent'; foto(x, f, -400, -500, 800, 930, k); x.fillStyle = c; x.globalAlpha *= .75; x.fillRect(-120, -575, 240, 70); x.restore(); escribe(x, f.texto, v, '#2a251d', { y: 1340, alto: 200, tam: 88, centro: 1 }); }
  if (S === 'franja') { foto(x, f, 0, 0, W, H, k); if (f.texto) { x.save(); x.fillStyle = c; x.translate(-(1 - v) * W, 0); x.beginPath(); x.moveTo(0, 1010); x.lineTo(W, 930); x.lineTo(W, 1440); x.lineTo(0, 1520); x.fill(); x.restore(); } escribe(x, f.texto, v, sobre, { y: 1055, alto: 350, tam: 104, medio: 1 }); }
}
// Tiempo de cada escena: el ritmo elegido, o más si el texto necesita más para leerse
function tiempos() {
  const l = ed.fotos.map((f) => f.texto).concat(ed.cierre.trim() ? [ed.cierre] : []).map((t) => Math.max(ed.ritmo, t ? 1.1 + t.trim().split(/\s+/).length * .3 : 0)), s = l.reduce((a, b) => a + b, 0); return s && s < 3 ? l.map((x) => x * 3 / s) : l;
}
const total = () => tiempos().reduce((a, b) => a + b, 0);
let aux = null;
function dibuja(x, t) {
  const T = tiempos(); let i = 0, a = 0; while (i < T.length - 1 && t >= a + T[i]) a += T[i++]; const u = t - a, p = ed.paso === 'corte' ? 1 : suave(u / .5);
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; if (!T.length) { x.fillStyle = '#222'; x.fillRect(0, 0, W, H); return; }
  if (!i || p >= 1) return escena(x, i, u, T[i]);
  escena(x, i - 1, T[i - 1], T[i - 1]); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
  if (!aux) { aux = document.createElement('canvas'); aux.width = W; aux.height = H; } const y = aux.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.globalAlpha = 1; escena(y, i, u, T[i]);
  if (ed.paso === 'fundido') { x.globalAlpha = p; x.drawImage(aux, 0, 0); x.globalAlpha = 1; } else if (ed.paso === 'desliza') x.drawImage(aux, W * (1 - p), 0); else { x.save(); x.beginPath(); x.rect(0, H * (1 - p), W, H * p); x.clip(); x.drawImage(aux, 0, 0); x.restore(); }
}

// ---------- editor: hacer el MP4 ----------
const carga1 = (src) => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => mal(new Error('mp4')); document.head.append(s); });
async function haceVideo(aviso) {
  if (!window.VideoEncoder) throw new Error('navegador');
  if (!window.Mp4Muxer) await carga1('mp4.js');
  let config = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const c = { codec, width: W, height: H, framerate: FPS, bitrate: 5e6 }; if ((await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported) { config = c; break; } }
  if (!config) throw new Error('navegador');
  const s = total(), n = Math.round(s * FPS), destino = new Mp4Muxer.ArrayBufferTarget(); let mal = null;
  const mux = new Mp4Muxer.Muxer({ target: destino, video: { codec: 'avc', width: W, height: H, frameRate: FPS }, audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 }, fastStart: 'in-memory' });
  const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (x) => { mal = x; } }); enc.configure(config);
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H; const x = lienzo.getContext('2d', { alpha: false });
  for (let i = 0; i < n; i++) {
    if (mal) throw mal; dibuja(x, i / FPS); const f = new VideoFrame(lienzo, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
    while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4)); if (i % 10 === 0) { aviso(i / n); await new Promise((r) => setTimeout(r)); }
  }
  await enc.flush(); enc.close(); if (mal) throw mal;
  // pista de sonido en silencio: algunos reproductores y redes rechazan un vídeo sin ella
  const mudo = new Uint8Array([0x21, 0x00, 0x49, 0x90, 0x02, 0x19, 0x00, 0x23, 0x80]), meta = { decoderConfig: { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, description: new Uint8Array([0x11, 0x90]) } };
  for (let i = 0, d = 1024 / 48000 * 1e6; i * d < s * 1e6; i++) mux.addAudioChunkRaw(mudo, 'key', Math.round(i * d), Math.round(d), i ? undefined : meta);
  mux.finalize(); dibuja(x, Math.min(1, s / 2));
  return { video: new Blob([destino.buffer], { type: 'video/mp4' }), portada: await new Promise((r) => lienzo.toBlob(r, 'image/jpeg', .86)) };
}
// Un vídeo ya hecho: se sube tal cual y la portada es un fotograma
async function clipHecho() {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = ed.clip.url;
  await new Promise((ok, mal) => { v.onloadeddata = ok; v.onerror = () => mal(new Error('clip')); setTimeout(() => mal(new Error('clip')), 15000); });
  await new Promise((ok) => { v.onseeked = ok; v.currentTime = Math.min(1, v.duration / 2); setTimeout(ok, 5000); });
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  return { video: ed.clip.archivo, portada: await new Promise((r) => c.toBlob(r, 'image/jpeg', .86)) };
}

// ---------- editor: pantalla ----------
const chips = (k, o) => `<div class="filtro chips" role="group">${Object.entries(o).map(([v, t]) => `<button type="button" data-e="${k}" data-x="${v}" aria-pressed="${String(ed[k]) === v}">${t}</button>`).join('')}</div>`;
const tira = () => ed.fotos.map((f, i) => `<li class="ef"><img src="${f.mini}" alt="Foto ${i + 1}"><div><label><span class="sv">Texto sobre la foto ${i + 1} (opcional)</span><textarea rows="2" maxlength="90" data-t1="${i}">${e(f.texto)}</textarea></label><label><span class="sv">Parte que se ve</span><select data-ver="${i}">${Object.entries(VER).map(([k, t]) => `<option value="${k}" ${f.ver === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><div class="acc fila-f"><button type="button" class="bot" data-e="sube" data-x="${i}" ${i ? '' : 'disabled'} aria-label="Poner antes la foto ${i + 1}">↑</button><button type="button" class="bot" data-e="baja" data-x="${i}" ${i < ed.fotos.length - 1 ? '' : 'disabled'} aria-label="Poner después la foto ${i + 1}">↓</button><button type="button" class="bot" data-e="fuera" data-x="${i}">Quitar</button></div></div></li>`).join('');
const repe = () => (ed.modo === 'fotos' && usados(ed.cuenta)[0] === ed.estilo ? 'El último vídeo de esta cuenta ya usa este estilo. Elige otro para no repetir.' : '');
function vistaCrear() {
  const l = cuentasT(); if (!l.length) return cab('Crear vídeo', '') + (centro() ? '<p class="vacio">Primero añade tu TikTok.</p><button class="bot p" data-a="alta-tiktok">Añadir TikTok</button>' : '<p class="vacio">Aquí harás vídeos para TikTok. Ahora no se puede leer tu cuenta: pulsa Actualizar en Cuentas.</p>');
  if (!ed) ed = nuevoEd(); if (!l.some((c) => c.id === ed.cuenta)) ed.cuenta = l.some((c) => c.id === filtro) ? filtro : l[0].id; if (!ed.estilo) ed.estilo = propone(ed.cuenta);
  const f = ed.modo === 'fotos';
  return cab('Crear vídeo', '') + `<form id="editor"><div class="ed-datos">
<label>¿Para qué TikTok?<select data-k="cuenta">${l.map((c) => `<option value="${c.id}" ${c.id === ed.cuenta ? 'selected' : ''}>${e(c.corto)} (@${e(c.usuario)})</option>`).join('')}</select></label>
<fieldset><legend>¿Con qué lo haces?</legend>${chips('modo', { fotos: 'Con fotos', video: 'Subir un vídeo mío' })}</fieldset>
${f ? `<fieldset><legend>Fotos</legend><p class="sv">Hasta ${MAX_F}. Usa solo fotos tuyas o con permiso, sin caras de menores.</p><ol class="efs">${tira()}</ol><label class="bot subir">Añadir fotos<input type="file" accept="image/*" multiple data-sube="fotos"></label></fieldset>
<fieldset><legend>Estilo</legend>${chips('estilo', ESTILOS)}<p class="nota repe" style="margin:0" ${repe() ? '' : 'hidden'}>${repe()}</p></fieldset>
<fieldset><legend>Movimiento de las fotos</legend>${chips('mover', MOVER)}</fieldset><fieldset><legend>Cambio entre fotos</legend>${chips('paso', PASOS)}</fieldset><fieldset><legend>Ritmo</legend>${chips('ritmo', RITMO)}</fieldset>
<div class="dos"><label>Frase final (opcional)<input data-k="cierre" maxlength="90" value="${e(ed.cierre)}" placeholder="Por ejemplo: Escríbenos y te contamos"></label><label>Color<input type="color" data-k="color" value="${ed.color}"></label></div>
<p class="sv">TikTok no admite logos ni marcas puestos encima del vídeo.</p>`
    : `<fieldset><legend>Tu vídeo</legend><p class="sv">MP4 en vertical, de 50 MB como máximo. Tiene que ser tuyo, y también la música.</p><label class="bot subir">${ed.clip ? 'Cambiar vídeo' : 'Elegir vídeo'}<input type="file" accept="video/mp4" data-sube="clip"></label></fieldset>`}
<label>Texto de la publicación<textarea data-k="texto" rows="6" maxlength="2200" placeholder="Lo que se lee debajo del vídeo, con sus hashtags">${e(ed.texto)}</textarea></label>
<label class="pag"><input type="checkbox" data-k="ia" ${ed.ia ? 'checked' : ''}><span>Lleva imágenes hechas con IA<br><span class="sv">TikTok lo indicará en el vídeo.</span></span></label>
<fieldset><legend>¿Cuándo sale?</legend>${chips('cuando', { ya: 'Ahora', fecha: 'Otro día', borrador: 'Guardar borrador' })}<div class="cuando ed-cuando" ${ed.cuando === 'ya' ? 'hidden' : ''}><label>Día<input type="date" data-k="dia" min="${clave(Date.now())}" value="${ed.dia}"></label><label>Hora de España<select data-k="hora">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === ed.hora ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('')}</select></label></div></fieldset>
<button class="bot p" id="ed-ya">${BOTON[ed.cuando]}</button><p class="sv" id="ed-aviso" role="status"></p></div>
<div class="ed-vista">${f ? `<canvas id="lienzo" width="${W}" height="${H}" role="img" aria-label="Vista previa del vídeo"></canvas><div class="acc fila-f"><button type="button" class="bot" data-e="tocar">Ver vídeo</button><input type="range" id="ed-t" min="0" max="1000" value="0" aria-label="Momento del vídeo"></div><p class="sv" id="ed-dura"></p>` : ed.clip ? `<video class="clip" src="${ed.clip.url}" controls playsinline></video>` : '<div class="hueco sv">Aquí verás tu vídeo</div>'}</div></form>`;
}
const BOTON = { ya: 'Crear y publicar en TikTok', fecha: 'Crear y programar', borrador: 'Crear y guardar borrador' };
function muestra() {
  const c = $('#lienzo'); if (!c) return; const s = total(); dibuja(c.getContext('2d', { alpha: false }), Math.min(tVista, Math.max(0, s - .01)));
  $('#ed-dura').textContent = ed.fotos.length ? `Dura ${num(Math.round(s))} segundos, sin sonido.` : 'Añade fotos para ver el vídeo.'; if (tocando) $('#ed-t').value = s ? tVista / s * 1000 : 0;
}
function para() { cancelAnimationFrame(tocando); tocando = 0; const b = $('#editor [data-e=tocar]'); if (b) b.textContent = 'Ver vídeo'; }
function toca() {
  if (tocando) return para(); if (!ed.fotos.length) return toast('Añade alguna foto primero.'); const ini = performance.now(); tVista = 0; $('#editor [data-e=tocar]').textContent = 'Parar';
  const paso = (t) => { tVista = Math.max(0, t - ini) / 1000; if (!$('#lienzo') || tVista >= total()) { tVista = 0; para(); return muestra(); } muestra(); tocando = requestAnimationFrame(paso); }; tocando = requestAnimationFrame(paso);
}
const repinta = () => { para(); const y = scrollY; $('#v').innerHTML = vistaCrear(); muestra(); scrollTo(0, y); };
const irA = (i) => { const T = tiempos(); tVista = T.slice(0, i).reduce((a, b) => a + b, 0) + Math.min(1, T[i] || 0); };
async function leeFoto(a) {
  const i = await createImageBitmap(a), k = Math.min(1, 2160 / Math.max(i.width, i.height)), haz = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c; };
  const m = 160 / Math.max(i.width, i.height), z = 24 / Math.max(i.width, i.height), o = { img: haz(i.width * k, i.height * k), fondo: haz(i.width * z, i.height * z), mini: haz(i.width * m, i.height * m).toDataURL('image/jpeg', .8), texto: '', ver: 'c' }; i.close(); return o;
}
async function crea() {
  if (haciendo) return; const f = ed.modo === 'fotos', c = cta(ed.cuenta), texto = ed.texto.trim();
  if (f ? !ed.fotos.length : !ed.clip) return toast(f ? 'Añade alguna foto.' : 'Elige un vídeo.'); if (!texto) return toast('Escribe el texto de la publicación.'); if (f && total() > 60) return toast('El vídeo pasa de un minuto. Quita fotos o texto.');
  const fecha = ed.cuando === 'ya' ? null : ed.dia ? deMadrid(ed.dia, ed.hora) : null; if (ed.cuando !== 'ya' && !fecha) return toast('Elige otro día u otra hora.'); if (fecha && new Date(fecha) <= Date.now()) return toast(NO.hora_pasada);
  const di = (t) => { const x = $('#ed-aviso'); if (x) x.textContent = t; }, cuando = ed.cuando, ia = ed.ia, estilo = f ? ed.estilo : ''; let bloqueo = null; haciendo = true; para(); $('#editor').inert = true;
  try {
    di('Haciendo el vídeo… No cierres la app.'); bloqueo = await navigator.wakeLock?.request('screen').catch(() => null);
    const r = f ? await haceVideo((p) => di(`Haciendo el vídeo… ${Math.round(p * 100)} %. No cierres la app.`)) : await clipHecho();
    if (r.video.size > 5e7) throw new Error('grande'); di('Subiendo el vídeo…'); const s = await pide(c, '', { accion: 'subida' });
    await Promise.all([[s.video, r.video, 'video/mp4'], [s.portada, r.portada, 'image/jpeg']].map(async ([u, body, tipo]) => { const q = await fetch(u, { method: 'PUT', headers: { 'Content-Type': tipo }, body }); if (!q.ok) throw new Error('subida'); }));
    di('Guardando…'); await pide(c, '', { accion: 'crear', archivo: s.archivo, texto, con_ia: ia, fecha, aprobar: cuando !== 'borrador', estilo });
    if (ed.clip) URL.revokeObjectURL(ed.clip.url); ed = null; tVista = 0; haciendo = false; cambios++; vista = 'proximas'; filtro = c.id; scrollTo(0, 0); await carga();
    toast(cuando === 'ya' ? `Enviado a ${c.corto}. TikTok tarda unos minutos en enseñarlo.` : cuando === 'fecha' ? 'Programado. Saldrá solo a su hora.' : 'Borrador guardado. No sale hasta que lo apruebes.');
  } catch (x) {
    di(''); toast({ navegador: 'Este navegador no puede hacer vídeos. Usa Chrome, Edge o Safari al día.', clip: 'No se puede leer ese vídeo. Prueba con otro MP4.', grande: 'El vídeo pasa de 50 MB.', subida: 'No se ha podido subir el vídeo. No se ha publicado nada. Prueba otra vez.' }[x.message] || NOT[x.message] || NO[x.message] || 'No sé si se ha guardado. Mira en Próximas antes de repetir.');
  } finally { haciendo = false; bloqueo?.release?.().catch(() => {}); const q = $('#editor'); if (q) q.inert = false; }
}
document.addEventListener('submit', (ev) => { if (ev.target.id === 'editor') { ev.preventDefault(); crea(); } });
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('#editor [data-e]'); if (!b) return; const k = b.dataset.e, x = b.dataset.x, i = +x, l = ed.fotos;
  if (k === 'tocar') return toca();
  if (k === 'fuera') { l.splice(i, 1); tVista = 0; return repinta(); }
  if (k === 'sube' || k === 'baja') { const j = k === 'sube' ? i - 1 : i + 1; [l[i], l[j]] = [l[j], l[i]]; return repinta(); }
  ed[k] = k === 'ritmo' ? +x : x; if (k === 'modo') return repinta();
  b.parentElement.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', y === b));
  if (k === 'cuando') { $('.ed-cuando').hidden = x === 'ya'; $('#ed-ya').textContent = BOTON[x]; } if (k === 'estilo') { const r = $('.repe'); r.textContent = repe(); r.hidden = !repe(); } muestra();
});
document.addEventListener('input', (ev) => {
  const t = ev.target; if (!ed || !t.closest?.('#editor')) return;
  if (t.id === 'ed-t') { para(); tVista = t.value / 1000 * total(); return muestra(); }
  if (t.dataset.t1) { ed.fotos[t.dataset.t1].texto = t.value.trim(); irA(+t.dataset.t1); return muestra(); }
  if (t.dataset.ver) { ed.fotos[t.dataset.ver].ver = t.value; irA(+t.dataset.ver); return muestra(); }
  const k = t.dataset.k; if (!k) return; ed[k] = t.type === 'checkbox' ? t.checked : k === 'hora' ? +t.value : t.value; if (k === 'cuenta') { ed.estilo = propone(ed.cuenta); return repinta(); } if (k === 'cierre') irA(ed.fotos.length); if (k === 'cierre' || k === 'color') muestra();
});
document.addEventListener('change', async (ev) => {
  const t = ev.target, k = t.dataset?.sube; if (!k) return; const l = [...t.files]; t.value = ''; if (!l.length) return;
  if (k === 'clip') { const a = l[0]; if (a.type !== 'video/mp4') return toast('Tiene que ser un MP4.'); if (a.size > 5e7) return toast('El vídeo pasa de 50 MB.'); if (ed.clip) URL.revokeObjectURL(ed.clip.url); ed.clip = { archivo: a, url: URL.createObjectURL(a) }; return repinta(); }
  let mal = l.length > MAX_F - ed.fotos.length ? `Como máximo ${MAX_F} fotos.` : ''; for (const a of l.slice(0, MAX_F - ed.fotos.length)) try { ed.fotos.push(await leeFoto(a)); } catch { mal = 'Alguna foto no se puede leer. Prueba con ella en JPG.'; }
  repinta(); if (mal) toast(mal);
});
