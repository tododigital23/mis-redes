'use strict';
// Crear: subes fotos y vídeos, la app enseña varias propuestas ya montadas (o las prepara la IA), eliges, retocas y publicas.
// El vídeo se hace en este mismo navegador. A internet solo sale el resultado al publicar y, si pides ayuda a la IA, copias pequeñas de las fotos.
const W = 1080, H = 1920, FPS = 30, MAX_F = 10, MB = 1e6;
const ESTILOS = { limpio: 'Limpio', cartel: 'Cartel', revista: 'Revista', marco: 'Marco', papel: 'Papel', franja: 'Franja' };
const MOVER = { acercar: 'Acercar', alejar: 'Alejar', lado: 'De lado', quieto: 'Quieta' }, PASOS = { fundido: 'Fundido', desliza: 'Deslizar', cortina: 'Cortina', corte: 'Corte' }, RITMO = { 2: 'Rápido', 3: 'Normal', 4.5: 'Tranquilo' };
const VER = { c: 'Centro', a: 'Arriba o izquierda', b: 'Abajo o derecha', todo: 'Entera' }, RIA = { rapido: 2, normal: 3, tranquilo: 4.5 };
// g = guion (escenas, frase final y texto). Las propuestas de la app comparten guion; cada una de la IA trae el suyo
const nuevoEd = () => ({ cuenta: '', medios: [], base: { esc: [], cierre: '', texto: '' }, ops: [], sel: 0, vuelta: 0, idea: '', ia: false, sonido: true, orden: false, cuando: 'ya', dia: clave(Date.now() + 864e5), hora: 16 });
let ed = null, op = null, tocando = 0, tVista = 0, haciendo = false, bucle = 0, turno = 0;
const cuentasT = () => C().filter((c) => c.tt), act = () => ed.ops[ed.sel], hayIA = () => !!datos[centro()?.id]?.ia;
const usados = (c) => (datos[c]?.publicaciones || []).filter((p) => p.estilo).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).map((p) => p.estilo);

// ---------- propuestas de la app ----------
const PALETA = ['#1f4e5f', '#7a2e1d', '#2f4a2b', '#f2b632', '#3b2f63', '#b8432f'];
// El color más vivo de las fotos, oscurecido para que el texto se lea encima
function colorDe(m) {
  const { width: w, height: h } = m.fondo, d = m.fondo.getContext('2d').getImageData(0, 0, w, h).data; let mejor = 0, c = null;
  for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]], M = Math.max(r, g, b), s = M - Math.min(r, g, b); if (s > mejor && M > 60) { mejor = s; c = [r, g, b]; } }
  if (mejor < 50) return null; const k = Math.min(1, 125 / Math.max(...c)); return `#${c.map((x) => Math.round(x * k).toString(16).padStart(2, '0')).join('')}`;
}
// Cada propuesta empieza por otra imagen, pero los textos son los mismos: lo que escribes en una sale en todas
const guion = (esc) => ({ esc, get cierre() { return ed.base.cierre; }, set cierre(v) { ed.base.cierre = v; }, get texto() { return ed.base.texto; }, set texto(v) { ed.base.texto = v; } });
const gira1 = (n) => { const l = ed.base.esc, k = ed.orden || !l.length ? 0 : n % l.length; return guion([...l.slice(k), ...l.slice(0, k)]); };
// Las de la IA y las que has marcado no cambian al pedir otras opciones
const fija = (o) => o.ia || !!o.marca, marcadas = () => ed.ops.filter((o) => o.marca);
// Al marcar una, sus textos pasan a ser solo suyos y recibe un día libre
function marca(o) {
  if (o.marca) { o.marca = null; if (!o.ia) { o.g = o.comun; } return; }
  const ocupado = new Set([...marcadas().map((q) => q.marca.dia), ...(datos[ed.cuenta]?.publicaciones || []).filter((p) => ['draft', 'approved'].includes(p.estado)).map((p) => clave(new Date(p.fecha)))]); let t = Date.now() + 864e5; while (ocupado.has(clave(t)) || marcadas().some((q) => Math.abs(new Date(q.marca.dia) - new Date(clave(t))) < 1.5 * 864e5)) t += 864e5;
  if (!o.ia) { o.comun = o.g; o.g = { esc: o.g.esc.map((f) => ({ ...f })), cierre: o.g.cierre, texto: o.g.texto }; } o.marca = { dia: clave(t), hora: ed.hora }; if (ed.cuando === 'ya') ed.cuando = 'fecha';
}
function propon() {
  if (!ed) return; const u = usados(ed.cuenta), n = ed.vuelta, l = Object.keys(ESTILOS), v = (x) => (u.indexOf(x) < 0 ? 99 : u.indexOf(x)), orden = [...l].sort((a, b) => v(b) - v(a)); // primero, lo que hace más que no usa
  const colores = [...new Set([...ed.medios.map(colorDe).filter(Boolean), ...PALETA])], gira = (o, i) => Object.keys(o)[(i + n) % Object.keys(o).length], antes = act();
  const mias = [0, 1, 2, 3].map((i) => ({ g: gira1(i + n), estilo: orden[(i + n * 4) % 6], mover: gira(MOVER, i), paso: gira(PASOS, i + (n >> 1)), ritmo: [2, 3, 2, 4.5][(i + n) % 4], color: colores[(i + n * 2) % colores.length] }));
  const m = ed.medios[0], tal = ed.medios.length === 1 && m.v && !m.buzzy && m.archivo.type === 'video/mp4' && m.archivo.size <= 50 * MB ? [{ g: gira1(0), tal: true, estilo: '' }] : [];
  ed.ops = [...ed.ops.filter(fija), ...mias, ...tal]; ed.sel = antes && fija(antes) ? Math.max(0, ed.ops.indexOf(antes)) : ed.ops.findIndex((o) => !fija(o));
}
const nombreOp = (o) => o.nombre || (o.tal ? 'Tal cual' : ESTILOS[o.estilo]), detalle = (o) => (o.tal ? 'Tu vídeo sin cambios' : `${o.ia ? `${ESTILOS[o.estilo]}, ` : ''}${RITMO[o.ritmo].toLowerCase()}`);

// ---------- dibujo. Cada fotograma depende solo del instante ----------
const suave = (x) => { const t = Math.min(1, Math.max(0, x)); return 1 - (1 - t) ** 3; };
const claro = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 150; };
// En las miniaturas, los vídeos se ven como un folioscopio de pocos fotogramas
const imagen = (m, s, mini) => (!m.v ? m.img : mini ? m.cuadros[Math.min(m.cuadros.length - 1, Math.round(s / m.dura * (m.cuadros.length - 1)))] : m.v);
function foto(x, f, a, o, w, h, k, u, mini) {
  const m = f.m, i = imagen(m, f.ini + u, mini), iw = i.videoWidth || i.width, ih = i.videoHeight || i.height, mv = m.v ? 'quieto' : op.mover, z = f.ver === 'todo' ? 1 : mv === 'acercar' ? 1 + .12 * k : mv === 'alejar' ? 1.12 - .12 * k : mv === 'lado' ? 1.14 : 1;
  x.save(); x.beginPath(); x.rect(a, o, w, h); x.clip();
  const cubre = (im, wi, hi, s, px, py) => { const e0 = Math.max(w / wi, h / hi) * s; x.drawImage(im, a + (w - wi * e0) * px, o + (h - hi * e0) * py, wi * e0, hi * e0); };
  if (f.ver === 'todo') { cubre(m.fondo, m.fondo.width, m.fondo.height, 1.1, .5, .5); x.fillStyle = '#0006'; x.fillRect(a, o, w, h); const e1 = Math.min(w / iw, h / ih); x.drawImage(i, a + (w - iw * e1) / 2, o + (h - ih * e1) / 2, iw * e1, ih * e1); } else {
    const q = f.ver === 'a' ? 0 : f.ver === 'b' ? 1 : .5; cubre(i, iw, ih, z, mv === 'lado' ? Math.min(1, Math.max(0, q + (k - .5) * .3)) : q, q);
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
  t = (t || '').trim(); if (!t) return; const est = op.estilo, r = lineas(x, est === 'cartel' ? t.toLocaleUpperCase('es') : t, L[est], ANCHO, alto, tam), y0 = abajo ? y + alto - r.alto : medio ? y + (alto - r.alto) / 2 : y;
  x.save(); x.globalAlpha *= v; x.translate(0, (1 - v) * 50); x.textBaseline = 'middle'; x.textAlign = ce ? 'center' : 'left'; const px = ce ? X0 + ANCHO / 2 : X0;
  r.l.forEach((q, i) => { const cy = y0 + (i + .5) * r.s * 1.15; if (cj) { const w = x.measureText(q).width + 48; x.fillStyle = cj; x.fillRect(ce ? px - w / 2 : px - 24, cy - r.s * .58, w, r.s * 1.16); } x.fillStyle = color; x.fillText(q, px, cy); }); x.restore();
}
function escena(x, i, t, dur, mini) {
  const f = op.g.esc[i], k = Math.min(1, t / dur), v = i ? suave((t - .25) / .45) : 1, c = op.color, sobre = claro(c) ? '#14181b' : '#fff', S = op.estilo, tx = f?.texto.trim(), F = (a, o, w, h) => foto(x, f, a, o, w, h, k, t, mini);
  if (!f) { x.fillStyle = c; x.fillRect(0, 0, W, H); x.save(); x.fillStyle = sobre; x.globalAlpha *= .14; x.beginPath(); x.arc(W * .9, H * .14, 260 + 30 * k, 0, 7); x.fill(); x.beginPath(); x.arc(0, H * .86, 340 + 30 * k, 0, 7); x.fill(); x.restore(); return escribe(x, op.g.cierre, v, sobre, { y: 420, alto: 900, tam: S === 'cartel' ? 150 : 118, centro: S !== 'revista' && S !== 'limpio', medio: 1 }); }
  if (S === 'limpio') { F(0, 0, W, H); if (tx) { const g = x.createLinearGradient(0, 700, 0, H); g.addColorStop(0, '#0000'); g.addColorStop(.6, '#000b'); g.addColorStop(1, '#000d'); x.fillStyle = g; x.fillRect(0, 700, W, H - 700); } escribe(x, tx, v, '#fff', { y: 900, alto: 560, tam: 104, abajo: 1 }); }
  if (S === 'cartel') { F(0, 0, W, H); if (tx) { x.fillStyle = '#0005'; x.fillRect(0, 0, W, H); } escribe(x, tx, v, sobre, { y: 460, alto: 820, tam: 136, centro: 1, caja: c }); }
  if (S === 'revista') { x.fillStyle = '#f5f1e8'; x.fillRect(0, 0, W, H); F(0, 0, W, tx ? 1060 : H); if (tx) { x.fillStyle = c; x.fillRect(X0, 1110, 150 * v, 10); } escribe(x, tx, v, '#1b1a17', { y: 1145, alto: 340, tam: 96 }); }
  if (S === 'marco') { x.fillStyle = c; x.fillRect(0, 0, W, H); const h = tx ? 1000 : 1240; x.fillStyle = '#fff'; x.fillRect(80, 200, 920, h + 40); F(100, 220, 880, h); escribe(x, tx, v, sobre, { y: 1280, alto: 230, tam: 92 }); }
  if (S === 'papel') { x.fillStyle = '#ece4d4'; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, 760); x.rotate((i % 2 ? 1 : -1) * .035); x.shadowColor = '#0005'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.fillStyle = '#fff'; x.fillRect(-440, -540, 880, 1080); x.shadowColor = 'transparent'; F(-400, -500, 800, 930); x.fillStyle = c; x.globalAlpha *= .75; x.fillRect(-120, -575, 240, 70); x.restore(); escribe(x, tx, v, '#2a251d', { y: 1340, alto: 200, tam: 88, centro: 1 }); }
  if (S === 'franja') { F(0, 0, W, H); if (tx) { x.save(); x.fillStyle = c; x.translate(-(1 - v) * W, 0); x.beginPath(); x.moveTo(0, 1010); x.lineTo(W, 930); x.lineTo(W, 1440); x.lineTo(0, 1520); x.fill(); x.restore(); } escribe(x, tx, v, sobre, { y: 1055, alto: 350, tam: 104, medio: 1 }); }
}
// Una foto dura lo que marca el ritmo, o más si su texto necesita más para leerse. Un vídeo dura el trozo elegido
const lee = (t) => (t.trim() ? 1.1 + t.trim().split(/\s+/).length * .3 : 0), trozo = (f) => Math.max(.5, Math.min(f.dura, f.m.dura - f.ini));
function tiempos(o) {
  const l = o.g.esc.map((f) => (f.m.v ? trozo(f) : Math.max(o.ritmo, lee(f.texto)))); if (o.g.cierre.trim()) l.push(Math.max(o.ritmo, lee(o.g.cierre))); const s = l.reduce((a, b) => a + b, 0), hay = o.g.esc.some((f) => f.m.v); return s && s < 3 && !hay ? l.map((x) => x * 3 / s) : l;
}
const total = (o) => tiempos(o).reduce((a, b) => a + b, 0);
const donde = (o, t) => { const T = tiempos(o); let i = 0, a = 0; while (i < T.length - 1 && t >= a + T[i]) a += T[i++]; return { T, i, a, u: t - a }; };
const aux = {};
function dibuja(x, t, o, mini) {
  op = o; const { T, i, u } = donde(o, t), p = o.paso === 'corte' ? 1 : suave(u / .5), K = x.canvas.width / W, limpia = (y) => { y.setTransform(K, 0, 0, K, 0, 0); y.globalAlpha = 1; };
  limpia(x); if (!T.length) { x.fillStyle = '#222'; x.fillRect(0, 0, W, H); return; }
  if (!i || p >= 1) return escena(x, i, u, T[i], mini);
  escena(x, i - 1, T[i - 1], T[i - 1], mini); limpia(x);
  const n = x.canvas.width; if (!aux[n]) { aux[n] = document.createElement('canvas'); aux[n].width = n; aux[n].height = x.canvas.height; } const y = aux[n].getContext('2d'); limpia(y); escena(y, i, u, T[i], mini);
  if (o.paso === 'fundido') { x.globalAlpha = p; x.drawImage(aux[n], 0, 0, W, H); x.globalAlpha = 1; } else if (o.paso === 'desliza') x.drawImage(aux[n], W * (1 - p), 0, W, H); else { x.save(); x.beginPath(); x.rect(0, H * (1 - p), W, H * p); x.clip(); x.drawImage(aux[n], 0, 0, W, H); x.restore(); }
}

// ---------- leer fotos y vídeos ----------
const lienzoDe = (i, wi, hi, max) => { const k = Math.min(1, max / Math.max(wi, hi)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(wi * k)); c.height = Math.max(1, Math.round(hi * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c; };
const salta = (v, t) => new Promise((ok) => { if (Math.abs(v.currentTime - t) < .002 && v.readyState > 1 && !v.seeking) return ok(); const fin = () => { clearTimeout(z); v.removeEventListener('seeked', fin); ok(); }, z = setTimeout(fin, 3000); v.addEventListener('seeked', fin); v.currentTime = t; });
async function leeMedio(a) {
  if (!a.type.startsWith('video/')) { const i = await createImageBitmap(a), o = { archivo: a, img: lienzoDe(i, i.width, i.height, 2160), fondo: lienzoDe(i, i.width, i.height, 24), mini: lienzoDe(i, i.width, i.height, 200).toDataURL('image/jpeg', .8) }; i.close(); return o; }
  if (a.size > 200 * MB) throw new Error('grande');
  const v = document.createElement('video'), url = URL.createObjectURL(a); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await new Promise((ok, mal) => { v.onloadeddata = ok; v.onerror = () => mal(new Error('video')); setTimeout(() => mal(new Error('video')), 15000); });
    if (!v.videoWidth || !Number.isFinite(v.duration) || v.duration < .5) throw new Error('video');
    const n = Math.min(10, Math.max(3, Math.ceil(v.duration))), cuadros = []; for (let i = 0; i < n; i++) { await salta(v, Math.min(v.duration - .05, v.duration * i / (n - 1))); cuadros.push(lienzoDe(v, v.videoWidth, v.videoHeight, 640)); } await salta(v, 0);
    const c = cuadros[n >> 1]; return { v, url, archivo: a, buzzy: /^buzzy-/.test(a.name), dura: v.duration, cuadros, fondo: lienzoDe(c, c.width, c.height, 24), mini: lienzoDe(c, c.width, c.height, 200).toDataURL('image/jpeg', .8) };
  } catch (x) { URL.revokeObjectURL(url); throw x; }
}
// Un clip de Buzzy se reconoce por su nombre, también si se guarda y se vuelve a subir. Su sonido lo inventa la IA: no se usa
const suena = (f) => f.m.v && !f.m.buzzy, conBuzzy = (o) => o.g.esc.some((f) => f.m.buzzy);
const escenaDe = (m, solo) => ({ m, texto: '', ver: m.v && m.v.videoWidth > m.v.videoHeight ? 'todo' : 'c', ini: 0, dura: m.v ? Math.min(m.dura, solo ? 15 : 5) : 0 });
const guiones = () => [ed.base, ...ed.ops.filter(fija).map((o) => o.g)];

// ---------- Buzzy: convierte fotos en clips con movimiento. Gasta créditos, así que el coste se ve y se acepta cada vez ----------
const CRED = 30, MAX_BZ = 4, EFECTO = { auto: 'Que elija la IA', camara: 'Cámara de cine', lado: 'Paseo lateral', luz: 'Luz que se mueve', impacto: 'Impacto' };
const MOTIVO = { menores: 'Parece que sale un menor, así que no se ha enviado ni ha gastado créditos.', precio: 'Buzzy pedía más créditos de los que aceptaste. No se ha gastado nada.', saldo: 'No te quedan créditos en Buzzy.', buzzy: 'Buzzy no ha querido hacer este clip.', duda: 'Se cortó a medias y puede haber gastado créditos. Míralo en Buzzy antes de repetir.', sin_empezar: 'Claude no llegó a empezarlo. No se ha gastado nada.', descarga: 'El clip está hecho en tu Buzzy, pero no se ha podido traer. Descárgalo allí y súbelo aquí.' };
let clipsB = [], sitio = {}, relojB = 0, escB = [];
const clipsDe = () => clipsB.filter((c) => c.cuenta === cta(ed?.cuenta)?.tt), abiertos = () => clipsB.filter((c) => ['pendiente', 'haciendo', 'bajando'].includes(c.estado));
const avisoBz = () => { const n = clipsDe().filter((c) => abiertos().includes(c)).length; return n ? `Buzzy está animando ${n === 1 ? 'una foto' : `${n} fotos`}. Suele tardar varios minutos. Puedes cerrar la app: el clip se guarda en «Mis clips».` : ''; };
const pintaBz = () => { const x = $('#bz-aviso'); if (x) x.textContent = avisoBz(); };
function abreBz() {
  if (!hayIA()) return altaIA(); escB = act().g.esc.filter((f) => !f.m.buzzy); if (!escB.length) return toast('Todo lo de este vídeo ya está animado.');
  caja(`<form class="bz-form dentro0"><fieldset><legend>¿Qué animamos?</legend>${escB.map((f, i) => `<label class="pag bz-f"><input type="checkbox" name="f${i}" ${i ? '' : 'checked'}><img src="${f.m.mini}" alt=""><span>${f.m.v ? `Vídeo, desde el segundo ${num(f.ini)}` : 'Foto'}${f.texto.trim() ? `<br><span class="sv">${e(f.texto)}</span>` : ''}</span></label>`).join('')}</fieldset>
<label>Movimiento<select name="efecto">${Object.entries(EFECTO).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
<p class="bz-total" role="status"></p><p class="sv">Cada clip: 5 segundos, vertical, 720p, con el modelo Seedance 2.0 Mini. Son créditos de tu cuenta de Buzzy; no puedo ver cuántos te quedan.</p>
<label class="pag"><input type="checkbox" name="mio" required><span>Son mías o tengo permiso, no salen menores y acepto enviarlas a Buzzy.</span></label><p class="sv">Es vídeo hecho con IA y puede cambiar algún detalle. Míralo bien antes de publicar: TikTok avisará de que lleva IA.</p><button class="bot p"></button></form>`, 'Animar con Buzzy'); sumaBz();
}
const elegidasBz = () => escB.filter((_, i) => $(`.bz-form [name=f${i}]`).checked);
function sumaBz() { const n = elegidasBz().length, b = $('.bz-form .bot.p'); $('.bz-total').textContent = !n ? 'Elige al menos una.' : n > MAX_BZ ? `Como máximo ${MAX_BZ} cada vez.` : `${n} ${n === 1 ? 'clip' : 'clips'}: ${n * CRED} créditos de Buzzy`; b.disabled = !n || n > MAX_BZ; b.textContent = b.disabled ? 'Animar' : `Gastar ${n * CRED} créditos y animar`; }
// La foto se envía ya recortada en vertical, tal como se ve en el vídeo, para que la IA no tenga que inventar los bordes
async function verticalDe(f) {
  if (f.m.v) await salta(f.m.v, f.ini); const i = f.m.v || f.m.img, w = i.videoWidth || i.width, h = i.videoHeight || i.height, z = Math.max(W / w, H / h), q = f.ver === 'a' ? 0 : f.ver === 'b' ? 1 : .5, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, (W - w * z) * q, (H - h * z) * q, w * z, h * z); return new Promise((r) => c.toBlob(r, 'image/jpeg', .9));
}
async function enviaBz(form) {
  const b = form.querySelector('.bot.p'), l = elegidasBz(), efecto = form.efecto.value, c = cta(ed.cuenta), yo = ed; if (b.disabled) return; b.disabled = true; b.textContent = 'Enviando…'; let mandado = false; para();
  try {
    const { fotos } = await pide(c, '', { accion: 'buzzy_subida', cuantos: l.length });
    for (const [i, x] of fotos.entries()) { const r = await fetch(x.subir, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: await verticalDe(l[i]) }); if (!r.ok) throw new Error('subida'); }
    mandado = true; const r = await pide(c, '', { accion: 'buzzy', confirmo: true, creditos: l.length * CRED, clips: fotos.map((x) => ({ foto: x.foto, efecto })) });
    r.clips.forEach((id, i) => { sitio[id] = { yo, f: l[i], m: l[i].m }; clipsB.unshift({ id, cuenta: c.tt, estado: 'pendiente', fecha: new Date().toISOString() }); }); $('#alta').close(); if ($('#editor')) repinta(); toast('Enviado. Te aviso cuando esté.'); miraBz(false);
  } catch (x) { $('#alta').close(); if (mandado && !NOT[x.message]) { miraBz(); return toast('No sé si se ha enviado. Mira en «Mis clips» antes de repetir.'); } malT(x, x.message === 'subida' ? 'No se ha podido enviar la foto. No se ha gastado nada.' : 'No se ha podido enviar. No se ha gastado nada.'); }
}
// Pregunta cómo van los clips. El que termina ocupa el sitio de su foto; si la app se cerró, espera en «Mis clips»
async function miraBz(ya = true) {
  clearTimeout(relojB); relojB = 0;
  if (ya) try {
    const antes = new Set(abiertos().map((c) => c.id)), l = (await pide(centro(), '', { accion: 'buzzy_ver' }, 'tiktok')).clips; clipsB = l;
    for (const c of l.filter((x) => antes.has(x.id))) { if (c.estado === 'listo') await llegaBz(c); if (c.estado === 'fallo') toast(MOTIVO[c.motivo] || MOTIVO.buzzy); } pintaBz(); if ($('.bz-lista')) listaBz();
  } catch { /* sin conexión: se vuelve a preguntar */ }
  if (abiertos().length) relojB = setTimeout(miraBz, abiertos().every((c) => c.lento) ? 60000 : 8000);
}
const abreClip = async (c) => { const r = await fetch(c.video); if (!r.ok) throw new Error('clip'); return leeMedio(new File([await r.blob()], `buzzy-${c.id}.mp4`, { type: 'video/mp4' })); };
async function llegaBz(c) {
  const s = sitio[c.id]; delete sitio[c.id]; if (!s || s.yo !== ed || haciendo || !guiones().some((g) => g.esc.includes(s.f)) || s.f.m !== s.m) return toast('Tu clip de Buzzy está listo en Crear, en «Mis clips».');
  try { const m = await abreClip(c); if (s.yo !== ed || haciendo) return toast('Tu clip está en «Mis clips».'); para(); Object.assign(s.f, { m, ini: 0, dura: m.dura, ver: 'c' }); ed.medios.push(m); if (!guiones().some((g) => g.esc.some((f) => f.m === s.m))) { ed.medios = ed.medios.filter((x) => x !== s.m); if (s.m.url) URL.revokeObjectURL(s.m.url); } if (vista === 'crear') repinta(); toast('Clip de Buzzy listo. Míralo bien antes de publicar.'); } catch { toast('El clip está hecho, en «Mis clips».'); }
}
function listaBz() {
  const l = clipsDe(); caja(l.length ? `<div class="bz-lista">${l.map((c) => `<article>${c.video ? `<video class="clip" src="${c.video}#t=0.1" controls muted playsinline preload="metadata"></video>` : ''}<p class="sv">${cuandoBz(c.fecha)}. ${c.estado === 'listo' ? 'Listo.' : c.estado === 'fallo' ? MOTIVO[c.motivo] || MOTIVO.buzzy : c.lento ? 'Tarda más de lo normal.' : 'Buzzy lo está haciendo.'}</p>${c.video ? `<button type="button" class="bot p" data-bz="usa" data-x="${c.id}">Añadir al vídeo</button>` : c.lento ? '<button type="button" class="bot" data-bz="sigue">Volver a mirar, sin gastar</button>' : ''}</article>`).join('')}</div>` : '<p class="vacio">Aún no tienes clips.</p>', 'Mis clips de Buzzy');
}
const cuandoBz = (f) => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(f));
document.addEventListener('submit', (ev) => { if (ev.target.classList.contains('bz-form')) { ev.preventDefault(); enviaBz(ev.target); } });
document.addEventListener('change', (ev) => { if (/^f\d+$/.test(ev.target.name || '') && ev.target.closest('.bz-form')) sumaBz(); });
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest?.('[data-bz]'); if (!b || b.disabled) return; b.disabled = true;
  if (b.dataset.bz === 'sigue') { try { await pide(cta(ed.cuenta), '', { accion: 'buzzy_seguir' }); toast('Mirando otra vez. Tarda un par de minutos.'); miraBz(); } catch (x) { b.disabled = false; malT(x, 'No se ha podido. Prueba otra vez.'); } return; }
  if (ed.medios.length >= MAX_F) { b.disabled = false; return toast(`Como máximo ${MAX_F}. Quita alguna foto antes.`); } const yo = ed, o = act();
  try { const m = await abreClip(clipsB.find((c) => c.id === b.dataset.x)); if (yo !== ed) return; ed.medios.push(m); const f = { ...escenaDe(m, true), dura: m.dura }; for (const g of new Set([ed.base, ...(o && fija(o) ? [o.g] : [])])) g.esc.push({ ...f }); propon(); $('#alta').close(); repinta(); toast('Clip añadido al final.'); } catch { b.disabled = false; toast('No se ha podido abrir. Prueba otra vez.'); }
});

// ---------- hacer el MP4 ----------
const carga1 = (src) => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => mal(new Error('mp4')); document.head.append(s); });
// El sonido de los vídeos elegidos, en su sitio. Si alguno no se puede leer, ese trozo va en silencio
async function sonidoDe(o) {
  const T = tiempos(o), s = T.reduce((a, b) => a + b, 0), l = o.g.esc.map((f, i) => ({ f, t: T.slice(0, i).reduce((a, b) => a + b, 0), d: T[i] })).filter((y) => suena(y.f)); if (!ed.sonido || !l.length || !window.AudioEncoder) return null;
  const cfg = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }; if (!(await AudioEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) return null;
  const mesa = new OfflineAudioContext(2, Math.ceil(s * 48000), 48000); let hay = false;
  for (const { f, t, d } of l) try { const b = await mesa.decodeAudioData(await f.m.archivo.arrayBuffer()), n = mesa.createBufferSource(), g = mesa.createGain(); n.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .04); g.gain.setValueAtTime(1, Math.max(t + .04, t + d - .08)); g.gain.linearRampToValueAtTime(0, t + d); n.connect(g).connect(mesa.destination); n.start(t, f.ini, d); hay = true; } catch { /* vídeo sin sonido o en un formato que el navegador no lee */ }
  return hay ? { cfg, pcm: await mesa.startRendering() } : null;
}
async function haceVideo(o, aviso) {
  if (!window.VideoEncoder) throw new Error('navegador'); if (!window.Mp4Muxer) await carga1('mp4.js');
  const s = total(o), n = Math.round(s * FPS), bitrate = Math.min(6e6, Math.floor(44 * MB * 8 / s)); let config = null, mal = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const c = { codec, width: W, height: H, framerate: FPS, bitrate }; if ((await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported) { config = c; break; } }
  if (!config) throw new Error('navegador');
  const son = await sonidoDe(o).catch(() => null), destino = new Mp4Muxer.ArrayBufferTarget(), mux = new Mp4Muxer.Muxer({ target: destino, video: { codec: 'avc', width: W, height: H, frameRate: FPS }, audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 }, fastStart: 'in-memory' });
  const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (x) => { mal = x; } }); enc.configure(config);
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H; const x = lienzo.getContext('2d', { alpha: false }), pon = async (t) => { const d = donde(o, t), f = o.g.esc[d.i]; if (f?.m.v) await salta(f.m.v, Math.min(f.m.dura - .03, f.ini + d.u)); dibuja(x, t, o); };
  for (let i = 0; i < n; i++) {
    if (mal) throw mal; await pon(i / FPS); const f = new VideoFrame(lienzo, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
    while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4)); if (i % 10 === 0) { aviso(i / n); await new Promise((r) => setTimeout(r)); }
  }
  await enc.flush(); enc.close(); if (mal) throw mal;
  if (son) {
    const a = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (y) => { mal = y; } }), [iz, de] = [son.pcm.getChannelData(0), son.pcm.getChannelData(1)]; a.configure(son.cfg);
    for (let i = 0; i < iz.length; i += 4800) { const k = Math.min(4800, iz.length - i), d = new Float32Array(k * 2); d.set(iz.subarray(i, i + k)); d.set(de.subarray(i, i + k), k); const q = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); a.encode(q); q.close(); }
    await a.flush(); a.close(); if (mal) throw mal;
  } else { // pista en silencio: algunos reproductores y redes rechazan un vídeo sin ella
    const mudo = new Uint8Array([0x21, 0x00, 0x49, 0x90, 0x02, 0x19, 0x00, 0x23, 0x80]), meta = { decoderConfig: { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, description: new Uint8Array([0x11, 0x90]) } };
    for (let i = 0, d = 1024 / 48000 * 1e6; i * d < s * 1e6; i++) mux.addAudioChunkRaw(mudo, 'key', Math.round(i * d), Math.round(d), i ? undefined : meta);
  }
  mux.finalize(); await pon(Math.min(1, s / 2));
  return { video: new Blob([destino.buffer], { type: 'video/mp4' }), portada: await new Promise((r) => lienzo.toBlob(r, 'image/jpeg', .86)), mudo: !son && ed.sonido && o.g.esc.some(suena) };
}
async function talCual() { const m = ed.medios[0]; await salta(m.v, Math.min(1, m.dura / 2)); return { video: m.archivo, portada: await new Promise((r) => lienzoDe(m.v, m.v.videoWidth, m.v.videoHeight, 1920).toBlob(r, 'image/jpeg', .86)) }; }

// ---------- no perder las fotos si se cierra la app mientras Claude trabaja ----------
const caja0 = (modo, f) => new Promise((ok, mal) => { const a = indexedDB.open('mis-redes-crear', 1); a.onupgradeneeded = () => a.result.createObjectStore('ed'); a.onerror = () => mal(a.error); a.onsuccess = () => { const t = a.result.transaction('ed', modo), q = f(t.objectStore('ed')); t.oncomplete = () => { a.result.close(); ok(q.result); }; t.onerror = () => mal(t.error); }; });
const borraEd = () => caja0('readwrite', (s) => s.delete(1)).catch(() => {});
async function guardaEd() {
  const g = act().g;
  try { await caja0('readwrite', (s) => s.put({ cuando: Date.now(), cuenta: ed.cuenta, idea: ed.idea, archivos: ed.medios.map((m) => m.archivo), textos: ed.medios.map((m) => ed.base.esc.find((f) => f.m === m)?.texto || ''), cierre: g.cierre, texto: g.texto }, 1)); } catch { /* sin sitio: si se cierra la app, se vuelven a elegir */ }
}
// Devuelve las fotos en su orden; null en las que ya no se pueden abrir
async function traeEd() {
  let d; try { d = await caja0('readonly', (s) => s.get(1)); } catch { return []; } if (!d || Date.now() - d.cuando > 36e5) return []; const l = [];
  for (const a of d.archivos) l.push(await leeMedio(a).catch(() => null)); if (ed) return []; // mientras se abrían, ha empezado otro
  ed = Object.assign(nuevoEd(), { cuenta: d.cuenta, idea: d.idea }); ed.base.cierre = d.cierre; ed.base.texto = d.texto; ed.medios = l.filter(Boolean);
  ed.base.esc = l.flatMap((m, i) => (m ? [{ ...escenaDe(m, l.length === 1), texto: d.textos[i] || '' }] : [])); propon(); return l;
}

// ---------- la IA ----------
const KP = 'mis-redes-pedido', diIA = (t) => { const x = $('#ia-aviso'); if (x) x.textContent = t; }, b64de = (k) => lienzoDe(k, k.width, k.height, 640).toDataURL('image/jpeg', .75).split(',')[1];
let espera = null, enviados = [];
// Añade las propuestas de la IA. l = las fotos y vídeos que se enviaron, en su orden
function ponIA(props, l) {
  if (!ed) return; const nuevas = props.map((p) => ({ ia: true, nombre: p.nombre, estilo: p.estilo, mover: p.mover, paso: p.paso, ritmo: RIA[p.ritmo], color: p.color, g: { esc: p.escenas.filter((x) => ed.medios.includes(l[x.medio])).map((x) => ({ ...escenaDe(l[x.medio], ed.medios.length === 1), texto: x.texto })), cierre: p.cierre, texto: p.publicacion } })).filter((o) => o.g.esc.length);
  if (!nuevas.length) return toast('Las propuestas eran para fotos que ya has quitado.'); ed.ops = [...nuevas, ...ed.ops.filter((o) => !o.ia || o.marca)]; ed.sel = 0; tVista = 0;
  if (vista === 'crear') { repinta(); $('#paso3')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } toast(`Listo: ${nuevas.length} vídeos para elegir${vista === 'crear' ? '' : ' en Crear'}. Revisa los datos antes de publicar.`);
}
const faltaIA = () => { const c = cta(ed.cuenta); if (!ed.medios.length) return !toast('Primero añade fotos o vídeos.'); if (!c.datos && !ed.idea.trim()) { altaDatos(c); toast(NOT.sin_datos); return true; } return false; };
async function pideIA() {
  if (haciendo) return; if (espera) return toast('Claude ya está preparando tus vídeos.'); if (!hayIA()) return altaIA(); if (faltaIA()) return;
  const c = cta(ed.cuenta), l = ed.medios.slice(0, MAX_F); espera = { l }; diIA('Enviando tus fotos a Claude…');
  try {
    const r = await pide(c, '', { accion: 'ia', idea: ed.idea.trim(), medios: l.map((m) => (m.v ? { tipo: 'video', dura: m.dura, img: [m.cuadros[0], m.cuadros[m.cuadros.length >> 1]].map(b64de) } : { tipo: 'foto', img: [b64de(m.img)] })) });
    if (!r.pedido) { espera = null; diIA(''); return ponIA(r.propuestas, l); }
    localStorage.setItem(KP, JSON.stringify({ id: r.pedido, cuenta: c.id, t: Date.now() })); if (ed) await guardaEd(); mira(r.pedido, c.id, Date.now(), l);
  } catch (x) { espera = null; diIA(''); if (['ia_falta', 'ia_clave'].includes(x.message)) { datos[centro().id].ia = null; altaIA(); } malT(x, 'No se ha podido usar Claude. Prueba otra vez.'); }
}
const avisoIA = () => { const s = Math.round((Date.now() - espera.t) / 1000); return `Claude está preparando tus vídeos: ${s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`}. Puede tardar unos minutos. Puedes seguir usando la app.`; };
// Pregunta cada pocos segundos hasta que Claude termine
async function mira(id, cuenta, t, l) {
  espera = { l, t }; const reloj = setInterval(() => espera && diIA(avisoIA()), 1000), fin = () => { clearInterval(reloj); espera = null; localStorage.removeItem(KP); borraEd(); diIA(''); }; diIA(avisoIA());
  for (let fallos = 0; ;) {
    await new Promise((r) => setTimeout(r, 5000));
    try { const r = await pide(cta(cuenta), '', { accion: 'ia_ver', pedido: id }); fallos = 0; if (r.estado === 'listo') { fin(); return ponIA(r.propuestas, l); } } catch (x) { if (x.message === 'ia_fallo' || ++fallos > 12) { fin(); return toast(x.message === 'ia_fallo' ? 'Claude no ha podido terminarlo. Prueba otra vez.' : 'Se ha perdido la conexión. Prueba otra vez.'); } }
  }
}
// Al abrir la app otra vez, recupera lo que Claude estaba haciendo
async function sigueIA() {
  if (centro() && !relojB && cuentasT().length) miraBz().then(() => { if (vista === 'crear' && !ed?.medios.length) pinta(); });
  let p; try { p = JSON.parse(localStorage.getItem(KP)); } catch { /* nada pendiente */ } if (!p || espera || ed) return; if (Date.now() - p.t > 36e5 || !cta(p.cuenta)) { localStorage.removeItem(KP); return borraEd(); }
  espera = { l: [], t: p.t }; const l = await traeEd(); if (!l.some(Boolean)) { espera = null; localStorage.removeItem(KP); return borraEd(); } if (vista === 'crear') repinta(); mira(p.id, p.cuenta, p.t, l);
}
// ChatGPT o Gemini: no dejan conectarse, así que se copia y se pega. Todas las fotos van en una sola imagen, numeradas
function hoja() {
  const lm = ed.medios.slice(0, MAX_F), n = lm.length, col = n < 3 ? n : n < 5 ? 2 : 3, w = 480, h = 640, c = document.createElement('canvas'); c.width = col * w; c.height = Math.ceil(n / col) * h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  lm.forEach((m, i) => { const k = m.v ? m.cuadros[m.cuadros.length >> 1] : m.img, a = (i % col) * w, b = Math.floor(i / col) * h, z = Math.min((w - 12) / k.width, (h - 12) / k.height); x.drawImage(k, a + (w - k.width * z) / 2, b + (h - k.height * z) / 2, k.width * z, k.height * z); x.fillStyle = '#14181b'; x.fillRect(a + 6, b + 6, m.v ? 250 : 90, 84); x.fillStyle = '#fff'; x.font = '700 56px sans-serif'; x.textBaseline = 'middle'; x.fillText(m.v ? `${i} vídeo` : String(i), a + 26, b + 50); }); return c;
}
let partes = null;
async function otraIA(k) {
  if (haciendo || faltaIA()) return; const [n, web] = WEBS[k]; caja('<p class="sv" role="status">Preparando…</p>', `Con ${n}`);
  try {
    const c = hoja(); enviados = ed.medios.slice(0, MAX_F); const [{ texto }, jpg, png] = await Promise.all([pide(cta(ed.cuenta), '', { accion: 'ia_texto', idea: ed.idea.trim() }), new Promise((r) => c.toBlob(r, 'image/jpeg', .85)), new Promise((r) => c.toBlob(r, 'image/png'))]);
    partes = { texto, png, jpg: new File([jpg], 'mis-fotos.jpg', { type: 'image/jpeg' }) }; const comparte = matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [partes.jpg] });
    caja(`<p>Usa el ${n} que ya tienes, sin pagar nada aparte. ${n} no deja conectarse a otras apps, así que se copia y se pega.</p><ol class="pasos">
<li>Copia las instrucciones y pégalas en ${n}.<br><button type="button" class="bot p" data-a="ia-parte" data-x="texto">Copiar instrucciones</button></li>
<li>${comparte ? `Envía la imagen con tus fotos a ${n}.<br><button type="button" class="bot p" data-a="ia-parte" data-x="comparte">Enviar imagen</button>` : 'Copia también la imagen con tus fotos y pégala al lado.<br><button type="button" class="bot p" data-a="ia-parte" data-x="png">Copiar imagen</button>'} <button type="button" class="bot" data-a="ia-parte" data-x="guarda">Guardar imagen</button></li>
<li><a class="bot" href="${web}" target="_blank" rel="noopener noreferrer">Abrir ${n}</a></li>
<li><form class="tk-pega" data-n="${enviados.length}"><label>Pega aquí toda su respuesta<textarea name="texto" rows="5" required maxlength="60000"></textarea></label><button class="bot p">Ver los vídeos</button></form></li></ol>`, `Con ${n}`);
  } catch (x) { $('#alta').close(); malT(x, 'No se ha podido preparar. Prueba otra vez.'); }
}
async function parteIA(b) {
  const k = b.dataset.x, t = b.textContent;
  try {
    if (k === 'texto') await navigator.clipboard.writeText(partes.texto); if (k === 'png') await navigator.clipboard.write([new ClipboardItem({ 'image/png': partes.png })]); if (k === 'comparte') await navigator.share({ files: [partes.jpg] });
    if (k === 'guarda') { const a = document.createElement('a'); a.href = URL.createObjectURL(partes.jpg); a.download = 'mis-fotos.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
    b.textContent = { texto: 'Copiadas ✓', png: 'Copiada ✓', comparte: 'Enviada ✓', guarda: 'Guardada ✓' }[k]; setTimeout(() => { b.textContent = t; }, 2500);
  } catch (x) { if (x.name !== 'AbortError') toast(k === 'texto' ? 'No se ha podido copiar. Prueba otra vez.' : 'No se ha podido. Usa «Guardar imagen» y adjúntala.'); }
}

// ---------- pantalla ----------
const chips = (k, o, v) => `<div class="filtro chips" role="group">${Object.entries(o).map(([x, t]) => `<button type="button" data-e="${k}" data-x="${x}" aria-pressed="${String(v) === x}">${t}</button>`).join('')}</div>`;
const tira = () => act().g.esc.map((f, i, l) => { const q = f.m.v ? 'vídeo' : 'foto'; return `<li class="ef"><img src="${f.m.mini}" alt=""><div><label><span class="sv">Texto sobre ${f.m.v ? 'el vídeo' : 'la foto'} ${i + 1} (opcional)</span><textarea rows="2" maxlength="90" data-t1="${i}">${e(f.texto)}</textarea></label>${f.m.v ? `<div class="dos2"><label><span class="sv">Empieza en (s)</span><input type="number" min="0" max="${Math.floor(f.m.dura)}" step="0.5" value="${f.ini}" data-ini="${i}"></label><label><span class="sv">Dura (s)</span><input type="number" min="1" max="60" step="0.5" value="${+trozo(f).toFixed(1)}" data-dura="${i}"></label></div>` : ''}<label><span class="sv">Parte que se ve</span><select data-ver="${i}">${Object.entries(VER).map(([k, t]) => `<option value="${k}" ${f.ver === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><div class="acc fila-f"><button type="button" class="bot" data-e="sube" data-x="${i}" ${i ? '' : 'disabled'} aria-label="Poner antes ${q} ${i + 1}">↑</button><button type="button" class="bot" data-e="baja" data-x="${i}" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Poner después ${q} ${i + 1}">↓</button></div></div></li>`; }).join('');
const repe = () => (act()?.estilo && usados(ed.cuenta)[0] === act().estilo ? 'El último vídeo de esta cuenta ya usa este estilo. Elige otro para no repetir.' : '');
const horasEd = (h) => Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === h ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('');
const botonEd = () => { const n = marcadas().length; return n > 1 ? (ed.cuando === 'borrador' ? `Guardar ${n} borradores` : `Programar ${n} vídeos`) : BOTON[ed.cuando]; };
const cuandoHtml = () => { const l = marcadas(); return `<fieldset><legend>¿Cuándo sale?</legend>${chips('cuando', l.length ? { fecha: 'Programar', borrador: 'Guardar borrador' } : { ya: 'Ahora', fecha: 'Otro día', borrador: 'Guardar borrador' }, ed.cuando)}${l.length ? `<ul class="mars">${l.map((o) => { const i = ed.ops.indexOf(o); return `<li><b>${e(nombreOp(o))}</b><label>Día<input type="date" data-md="${i}" min="${clave(Date.now())}" value="${o.marca.dia}"></label><label>Hora de España<select data-mh="${i}">${horasEd(o.marca.hora)}</select></label></li>`; }).join('')}</ul>` : `<div class="cuando ed-cuando" ${ed.cuando === 'ya' ? 'hidden' : ''}><label>Día<input type="date" data-k="dia" min="${clave(Date.now())}" value="${ed.dia}"></label><label>Hora de España<select data-k="hora">${horasEd(ed.hora)}</select></label></div>`}</fieldset>`; };
const BOTON = { ya: 'Publicar en TikTok', fecha: 'Programar', borrador: 'Guardar borrador' };
function vistaCrear() {
  const l = cuentasT(); if (!l.length) return cab('Crear vídeo', '') + (centro() ? '<p class="vacio">Primero añade tu TikTok.</p><button class="bot p" data-a="alta-tiktok">Añadir TikTok</button>' : '<p class="vacio">Aquí harás vídeos para TikTok. Ahora no se puede leer tu cuenta: pulsa Actualizar en Cuentas.</p>');
  if (!ed) ed = nuevoEd(); if (!l.some((c) => c.id === ed.cuenta)) { ed.cuenta = l.some((c) => c.id === filtro) ? filtro : l[0].id; propon(); }
  const n = ed.medios.length, o = act(), c = cta(ed.cuenta), g = o?.g;
  return cab('Crear vídeo', '') + `<form id="editor">
<section><h2>1. Sube tus fotos o vídeos</h2>${l.length > 1 ? `<label>¿Para qué TikTok?<select data-k="cuenta">${l.map((q) => `<option value="${q.id}" ${q.id === ed.cuenta ? 'selected' : ''}>${e(q.corto)} (@${e(q.usuario)})</option>`).join('')}</select></label>` : `<p class="sv">Para ${e(c.corto)}, @${e(c.usuario)}</p>`}
<div class="mds">${ed.medios.map((m, i) => `<figure><img src="${m.mini}" alt="${m.v ? 'Vídeo' : 'Foto'} ${i + 1}">${m.v ? `<span class="sello">${Math.round(m.dura)} s</span>` : ''}<button type="button" data-e="fuera" data-x="${i}" aria-label="Quitar ${m.v ? 'vídeo' : 'foto'} ${i + 1}">×</button></figure>`).join('')}<label class="bot ${n ? '' : 'p '}subir">${n ? 'Añadir más' : 'Elegir fotos o vídeos'}<input type="file" accept="image/*,video/*" multiple data-sube="medios"></label></div>
<p class="sv" id="lee-aviso" role="status">Hasta ${MAX_F}, mezclados como quieras. Solo tuyos o con permiso, sin caras de menores.</p>${!n && clipsDe().some((x) => x.video) ? '<button type="button" class="bot" data-e="clips">Usar un clip de Buzzy</button>' : ''}</section>
${n ? `<section class="ia-caja"><h2>2. ¿Quién escribe los textos?</h2><label>¿Qué quieres contar? (opcional)<textarea data-k="idea" rows="2" maxlength="600" placeholder="Por ejemplo: que hacemos cumpleaños con torneo">${e(ed.idea)}</textarea></label><div class="acc"><button type="button" class="bot p" data-e="ia">Que lo haga Claude</button><button type="button" class="bot" data-a="ia-otra" data-x="chatgpt">Con ChatGPT</button><button type="button" class="bot" data-a="ia-otra" data-x="gemini">Con Gemini</button><button type="button" class="bot" data-a="datos-ia" data-c="${ed.cuenta}">Datos de mi negocio</button></div><p class="sv" id="ia-aviso" role="status">${espera?.t ? avisoIA() : 'Usan los planes que ya pagas. Preparan tres vídeos con sus textos. Si prefieres escribirlos tú, sigue abajo.'}</p></section>
<section id="paso3"><h2>3. Elige uno o varios vídeos</h2><p class="sv">Toca uno para verlo y retocarlo. Marca varios con «Elegir» para programarlos de una vez.</p><div class="ops" role="group" aria-label="Propuestas">${ed.ops.map((q, i) => `<div class="opc"><button type="button" class="op" data-e="elige" data-x="${i}" aria-pressed="${i === ed.sel}">${q.tal ? `<img src="${ed.medios[0].mini}" alt="">` : `<canvas width="216" height="384" data-mini="${i}"></canvas>`}<b>${q.ia ? '<span class="sello bien">IA</span> ' : ''}${e(nombreOp(q))}</b><span class="sv">${detalle(q)}</span></button><button type="button" class="bot marca" data-e="marca" data-x="${i}" aria-pressed="${!!q.marca}" aria-label="Elegir ${e(nombreOp(q))}">${q.marca ? '✓ Elegido' : 'Elegir'}</button></div>`).join('')}</div><button type="button" class="bot" data-e="otras">Dame otras opciones</button></section>
<section><h2>4. Retoca y publica</h2><div class="ed-final"><div class="ed-vista">${o.tal ? `<video class="clip" src="${ed.medios[0].url}" controls playsinline></video>` : `<canvas id="lienzo" width="${W}" height="${H}" role="img" aria-label="Vista previa del vídeo"></canvas><div class="acc fila-f"><button type="button" class="bot" data-e="tocar">Ver vídeo</button><input type="range" id="ed-t" min="0" max="1000" value="0" aria-label="Momento del vídeo"></div><p class="sv" id="ed-dura"></p>`}</div>
<div class="ed-datos"><p class="nota repe" style="margin:0" ${repe() ? '' : 'hidden'}>${repe()}</p>${o.tal ? '' : `<div class="bz"><h3>Anima tus fotos con Buzzy</h3><p class="sv">Las convierte en vídeo con movimiento de cine. Gasta créditos de tu Buzzy: verás cuántos antes de aceptar.</p><div class="acc"><button type="button" class="bot p" data-e="buzzy">Animar con Buzzy</button>${clipsDe().length ? '<button type="button" class="bot" data-e="clips">Mis clips</button>' : ''}</div><p class="sv" id="bz-aviso" role="status">${avisoBz()}</p></div><fieldset><legend>Textos y orden</legend><ol class="efs">${tira()}</ol></fieldset>
<label>Frase final (opcional)<input data-k="cierre" maxlength="90" value="${e(g.cierre)}" placeholder="Por ejemplo: Escríbenos y te contamos"></label>${g.esc.some(suena) ? `<label class="pag"><input type="checkbox" data-k="sonido" ${ed.sonido ? 'checked' : ''}><span>Dejar el sonido de los vídeos<br><span class="sv">La música también tiene que ser tuya. Aquí se ve sin sonido; en el resultado sí se oye.</span></span></label>` : ''}
<details class="ajustes"><summary>Cambiar estilo, color y movimiento</summary><fieldset><legend>Estilo</legend>${chips('estilo', ESTILOS, o.estilo)}</fieldset><fieldset><legend>Movimiento de las fotos</legend>${chips('mover', MOVER, o.mover)}</fieldset><fieldset><legend>Cambio entre escenas</legend>${chips('paso', PASOS, o.paso)}</fieldset><fieldset><legend>Ritmo</legend>${chips('ritmo', RITMO, o.ritmo)}</fieldset><label>Color<input type="color" data-k="color" value="${o.color}"></label></details>`}
<label>Texto de la publicación<textarea data-k="texto" rows="6" maxlength="2200" placeholder="Lo que se lee debajo del vídeo, con sus hashtags">${e(g.texto)}</textarea></label>${o.ia ? '<p class="sv">Lo ha escrito la IA. Comprueba precios, horarios y contacto antes de publicar.</p>' : ''}
<label class="pag"><input type="checkbox" data-k="ia" ${conBuzzy(o) ? 'checked disabled' : ed.ia ? 'checked' : ''}><span>Lleva imágenes hechas con IA<br><span class="sv">${conBuzzy(o) ? 'Lleva clips de Buzzy, así que TikTok lo indicará siempre.' : 'Solo si las propias fotos o vídeos están creados con IA. TikTok lo indicará.'}</span></span></label>
${cuandoHtml()}
<button class="bot p" id="ed-ya">${botonEd()}</button><p class="sv" id="ed-aviso" role="status"></p></div></div></section>` : ''}</form>`;
}
// Miniaturas en movimiento, solo las que se ven en pantalla
function minis(t = 2500, todas = false) {
  document.querySelectorAll('[data-mini]').forEach((c) => { const r = c.getBoundingClientRect(), o = ed.ops[c.dataset.mini]; if (!o || (!todas && (r.bottom < 0 || r.top > innerHeight))) return; const q = o.ia || o.g.cierre || o.g.esc.some((f) => f.texto.trim()) ? o : { ...o, g: { cierre: '', esc: o.g.esc.map((f) => ({ ...f, texto: 'Aquí va tu texto' })) } }, s = total(q); dibuja(c.getContext('2d', { alpha: false }), s ? (t / 1000) % s : 0, q, true); });
}
function anima() {
  cancelAnimationFrame(bucle); bucle = 0; if (!$('[data-mini]')) return; minis(1200, true); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; let ult = 0;
  const paso = (t) => { if (!$('[data-mini]')) { bucle = 0; return; } if (!haciendo && t - ult > 80) { ult = t; minis(t); } bucle = requestAnimationFrame(paso); }; bucle = requestAnimationFrame(paso);
}
async function muestra() {
  const c = $('#lienzo'); if (!c) { if ($('[data-mini]') && !bucle) anima(); return; } if (!bucle) anima(); const o = act(), s = total(o), t = Math.min(tVista, Math.max(0, s - .01)), yo = ++turno, d = donde(o, t), f = o.g.esc[d.i], x = c.getContext('2d', { alpha: false });
  $('#ed-dura').textContent = `Dura ${num(Math.round(s))} segundos${ed.sonido && o.g.esc.some(suena) ? '' : ', sin sonido'}.`; if (tocando) $('#ed-t').value = s ? tVista / s * 1000 : 0;
  if (f?.m.v) { if (tocando) { if (f.m.v.paused) { f.m.v.currentTime = f.ini + d.u; f.m.v.play().catch(() => {}); } } else { await salta(f.m.v, Math.min(f.m.dura - .03, f.ini + d.u)); if (yo !== turno || haciendo) return; } }
  if (tocando) for (const q of o.g.esc) if (q.m.v && q !== f && !q.m.v.paused) q.m.v.pause(); dibuja(x, t, o);
}
function para() { cancelAnimationFrame(tocando); tocando = 0; ed?.medios.forEach((m) => m.v?.pause()); const b = $('#editor [data-e=tocar]'); if (b) b.textContent = 'Ver vídeo'; }
function toca() {
  if (tocando) return para(); para(); const ini = performance.now(); tVista = 0; $('#editor [data-e=tocar]').textContent = 'Parar';
  const paso = (t) => { tVista = Math.max(0, t - ini) / 1000; if (!$('#lienzo') || tVista >= total(act())) { tVista = 0; para(); return muestra(); } tocando = requestAnimationFrame(paso); muestra(); }; tocando = requestAnimationFrame(paso);
}
const repinta = () => { para(); const y = scrollY, ab = $('.ajustes')?.open; $('#v').innerHTML = vistaCrear(); if (ab && $('.ajustes')) $('.ajustes').open = true; if ($('[data-mini]')) anima(); muestra(); scrollTo(0, y); };
const irA = (i) => { const T = tiempos(act()); tVista = T.slice(0, i).reduce((a, b) => a + b, 0) + Math.min(1, (T[i] || 0) / 2); };
const suelta = () => { ed?.medios.forEach((m) => m.url && URL.revokeObjectURL(m.url)); };

async function crea() {
  if (haciendo || !ed?.medios.length) return toast('Añade alguna foto o vídeo.'); const c = cta(ed.cuenta), cuando = ed.cuando, varios = marcadas().length > 0, l = varios ? marcadas() : [act()], n = l.length;
  const mal = (o, t, foco) => { ed.sel = ed.ops.indexOf(o); repinta(); if (foco) $('[data-k=texto]').focus(); toast(t); }, de = (o) => (n > 1 ? ` de «${nombreOp(o)}»` : ''), textos = new Map(), fechas = new Map();
  for (const o of l) {
    const t = o.g.texto.trim(); if (!t) return mal(o, `Escribe el texto de la publicación${de(o)}.`, true); if (textos.has(t)) return mal(o, `El texto${de(o)} es igual al de otro. Cámbialo para no repetir.`, true); textos.set(t, o);
    if (!o.tal && total(o) > 60) return mal(o, `El vídeo${de(o)} pasa de un minuto. Acorta los trozos o quita fotos.`);
    const q = varios ? o.marca : ed, f = cuando === 'ya' ? null : q.dia ? deMadrid(q.dia, q.hora) : null; if (cuando !== 'ya' && !f) return toast('Elige otro día u otra hora.'); if (f && new Date(f) <= Date.now()) return toast(NO.hora_pasada);
    if (f && [...fechas.values()].some((y) => +new Date(y) === +new Date(f))) return toast('Dos vídeos salen el mismo día a la misma hora. Cambia uno.'); fechas.set(o, f);
  }
  const di = (t) => { const x = $('#ed-aviso'); if (x) x.textContent = t; }; let bloqueo = null, hechos = 0, mudo = false; haciendo = true; para(); $('#editor').inert = true;
  try {
    bloqueo = await navigator.wakeLock?.request('screen').catch(() => null);
    for (const o of l) {
      const van = n > 1 ? ` ${hechos + 1} de ${n}` : ''; di(`Haciendo el vídeo${van}… No cierres la app.`);
      const r = o.tal ? await talCual() : await haceVideo(o, (p) => di(`Haciendo el vídeo${van}… ${Math.round(p * 100)} %. No cierres la app.`));
      if (r.video.size > 50 * MB) throw new Error('grande'); di(`Subiendo el vídeo${van}…`); const s = await pide(c, '', { accion: 'subida' });
      await Promise.all([[s.video, r.video, 'video/mp4'], [s.portada, r.portada, 'image/jpeg']].map(async ([u, body, tipo]) => { const q = await fetch(u, { method: 'PUT', headers: { 'Content-Type': tipo }, body }); if (!q.ok) throw new Error('subida'); }));
      di('Guardando…'); await pide(c, '', { accion: 'crear', archivo: s.archivo, texto: o.g.texto.trim(), con_ia: ed.ia || conBuzzy(o), fecha: fechas.get(o), aprobar: cuando !== 'borrador', estilo: o.estilo }); hechos++; o.hecho = true; mudo ||= r.mudo;
    }
    suelta(); ed = null; tVista = 0; haciendo = false; cambios++; vista = 'proximas'; filtro = c.id; scrollTo(0, 0); await carga();
    toast((n > 1 ? (cuando === 'borrador' ? `${n} borradores guardados. No salen hasta que los apruebes.` : `${n} vídeos programados. Salen solos, cada uno en su día.`) : cuando === 'ya' ? `Enviado a ${c.corto}. TikTok tarda unos minutos en enseñarlo.` : cuando === 'fecha' ? 'Programado. Saldrá solo a su hora.' : 'Borrador guardado. No sale hasta que lo apruebes.') + (mudo ? ' Va sin sonido: no se ha podido leer el del vídeo.' : ''));
  } catch (x) {
    haciendo = false; di(''); if (hechos) { ed.ops = ed.ops.filter((o) => !o.hecho); ed.sel = Math.max(0, ed.ops.findIndex((o) => o.marca)); cambios++; repinta(); } // los que ya están guardados no se repiten
    toast((hechos ? `${hechos} de ${n} ya están en Próximas. El siguiente ha fallado: ` : '') + ({ navegador: 'Este navegador no puede hacer vídeos. Usa Chrome, Edge o Safari al día.', grande: 'El vídeo pasa de 50 MB. Acórtalo un poco.', subida: 'No se ha podido subir el vídeo. Prueba otra vez.' }[x.message] || NOT[x.message] || NO[x.message] || 'No sé si se ha guardado. Mira en Próximas antes de repetir.'));
  } finally { haciendo = false; bloqueo?.release?.().catch(() => {}); const q = $('#editor'); if (q) q.inert = false; }
}
document.addEventListener('submit', (ev) => { if (ev.target.id === 'editor') { ev.preventDefault(); crea(); } });
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('#editor [data-e]'); if (!b || haciendo) return; const k = b.dataset.e, x = b.dataset.x, i = +x, o = act(), l = o?.g.esc;
  if (k === 'tocar') return toca(); if (k === 'ia') return pideIA(); if (k === 'buzzy') return abreBz(); if (k === 'clips') return listaBz();
  if (k === 'marca') { marca(ed.ops[i]); ed.sel = i; tVista = 0; return repinta(); }
  if (k === 'elige') { ed.sel = i; tVista = 0; return repinta(); } if (k === 'otras') { ed.vuelta++; ed.sel = ed.ops.findIndex((q) => !fija(q)); propon(); tVista = 0; return repinta(); }
  if (k === 'fuera') { para(); const m = ed.medios.splice(i, 1)[0]; if (m.url) URL.revokeObjectURL(m.url); for (const g of guiones()) g.esc = g.esc.filter((f) => f.m !== m); ed.ops = ed.ops.filter((q) => !fija(q) || q.g.esc.length); ed.sel = Math.min(ed.sel, ed.ops.length - 1); tVista = 0; propon(); return repinta(); }
  if (k === 'sube' || k === 'baja') { const j = k === 'sube' ? i - 1 : i + 1; [l[i], l[j]] = [l[j], l[i]]; if (!fija(o)) { ed.base.esc = [...l]; ed.orden = true; } return repinta(); }
  if (k === 'cuando') { ed.cuando = x; if ($('.ed-cuando')) $('.ed-cuando').hidden = x === 'ya'; $('#ed-ya').textContent = botonEd(); } else { o[k] = k === 'ritmo' ? +x : x; const r = $('.repe'); r.textContent = repe(); r.hidden = !repe(); const m = document.querySelectorAll('.op')[ed.sel]; m.querySelector('.sv').textContent = detalle(o); if (!o.nombre) m.querySelector('b').textContent = nombreOp(o); minis(1200, true); muestra(); }
  b.parentElement.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', y === b));
});
document.addEventListener('input', (ev) => {
  const t = ev.target; if (!ed || !t.closest?.('#editor') || t.type === 'file') return; const o = act(), d = t.dataset;
  if (t.id === 'ed-t') { para(); tVista = t.value / 1000 * total(o); return muestra(); }
  if (d.t1) { o.g.esc[d.t1].texto = t.value; para(); irA(+d.t1); return muestra(); }
  if (d.ver) { o.g.esc[d.ver].ver = t.value; para(); irA(+d.ver); return muestra(); }
  if (d.ini || d.dura) { const f = o.g.esc[d.ini || d.dura], v = parseFloat(t.value); if (!Number.isFinite(v)) return; if (d.ini) f.ini = Math.min(Math.max(0, v), f.m.dura - .5); else f.dura = Math.max(1, v); para(); irA(+(d.ini || d.dura)); return muestra(); }
  if (d.md) { ed.ops[d.md].marca.dia = t.value; return; } if (d.mh) { ed.ops[d.mh].marca.hora = +t.value; return; }
  const k = d.k; if (!k) return; const v = t.type === 'checkbox' ? t.checked : k === 'hora' ? +t.value : t.value;
  if (k === 'texto' || k === 'cierre') o.g[k] = v; else if (k === 'color') o.color = v; else ed[k] = v;
  if (k === 'cuenta') { ed.ops = ed.ops.filter((q) => !fija(q)); ed.sel = 0; propon(); return repinta(); } if (k === 'cierre') { para(); irA(o.g.esc.length); } if (['cierre', 'color', 'sonido'].includes(k)) muestra();
});
document.addEventListener('change', async (ev) => {
  const t = ev.target; if (t.dataset?.sube !== 'medios' || haciendo) return; const l = [...t.files]; t.value = ''; if (!l.length) return; const yo = ed, hueco = MAX_F - ed.medios.length; let mal = l.length > hueco ? `Como máximo ${MAX_F}.` : ''; haciendo = true; para(); $('#editor').inert = true;
  const hechos = []; for (const [i, a] of l.slice(0, hueco).entries()) { const q = $('#lee-aviso'); if (q) q.textContent = `Abriendo ${i + 1} de ${Math.min(l.length, hueco)}…`; try { hechos.push(await leeMedio(a)); } catch (x) { mal = x.message === 'grande' ? 'Ese vídeo pasa de 200 MB. Córtalo antes en el móvil.' : `No se puede abrir «${a.name}». Prueba con ${a.type.startsWith('video/') ? 'un MP4' : 'un JPG'}.`; } }
  haciendo = false; if (ed !== yo) return; const solo = !yo.medios.length && hechos.length === 1; yo.medios.push(...hechos); for (const g of guiones()) g.esc.push(...hechos.map((m) => escenaDe(m, solo))); propon(); if (vista === 'crear') repinta(); if (mal) toast(mal);
});
