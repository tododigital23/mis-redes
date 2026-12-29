'use strict';
// Crear: subes fotos y vídeos, la app enseña varias propuestas ya montadas (o las prepara la IA), eliges, retocas y publicas.
// El vídeo se hace en este mismo navegador. A internet solo sale el resultado al publicar y, si pides ayuda a la IA, copias pequeñas de las fotos.
const W = 1080, H = 1920, FPS = 30, MAX_F = 10, MB = 1e6;
const ESTILOS = { ritmo: 'Palabra a palabra', gigante: 'Letras gigantes', detalle: 'Señala el detalle', relleno: 'Contorno', marcador: 'Rotulador', cine: 'Cine' };
const MOVER = { auto: 'Variado', golpe: 'Golpe de zoom', acercar: 'Acercar', alejar: 'Alejar', lado: 'De lado', quieto: 'Quieta' }, PASOS = { auto: 'Variados', corte: 'Corte seco', latigo: 'Latigazo', zoom: 'Zoom', destello: 'Destello', fundido: 'Fundido' }, TONO = { vivo: 'Vivo', natural: 'Original', calido: 'Cálido', frio: 'Frío' }, RITMO = { 2: 'Rápido', 3: 'Normal', 4.5: 'Tranquilo' };
const VER = { c: 'Centro', a: 'Arriba o izquierda', b: 'Abajo o derecha', todo: 'Entera' };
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
  const colores = [...new Set([...ed.medios.map(colorDe).filter(Boolean), ...PALETA])], antes = act();
  const mias = [0, 1, 2, 3].map((i) => ({ g: gira1(i + n), estilo: orden[(i + n * 4) % 6], mover: 'auto', paso: 'auto', tono: 'vivo', ritmo: [2, 3, 2, 4.5][(i + n) % 4], color: colores[(i + n * 2) % colores.length] }));
  const m = ed.medios[0], tal = ed.medios.length === 1 && m.v && m.archivo.type === 'video/mp4' && m.archivo.size <= 50 * MB ? [{ g: gira1(0), tal: true, estilo: '' }] : [];
  ed.ops = [...ed.ops.filter(fija), ...mias, ...tal]; ed.sel = antes && fija(antes) ? Math.max(0, ed.ops.indexOf(antes)) : ed.ops.findIndex((o) => !fija(o));
}
const nombreOp = (o) => o.nombre || (o.tal ? 'Tal cual' : ESTILOS[o.estilo]), detalle = (o) => (o.tal ? 'Tu vídeo sin cambios' : `${o.ia ? `${ESTILOS[o.estilo]}, ` : ''}${plural(o.g.esc.length, 'plano', 'planos')}, ${Math.round(total(o))} s`);

// ---------- dibujo. Cada fotograma depende solo del instante ----------
// El vídeo ocupa siempre toda la pantalla y nada lo tapa ni lo oscurece: lo que se mueve es la cámara, los cortes y el texto
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (x) => 1 - (1 - lim(x)) ** 3, rebote = (x) => { const t = lim(x) - 1; return 1 + 2.4 * t ** 3 + 1.4 * t ** 2; };
const claro = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 150; };
// Qué segundo del original se ve en cada instante de la escena. «rampa»: entra a cámara rápida y frena
const largo = (f) => Math.max(.4, Math.min(f.dura, f.m.dura - f.ini)), rampa = (f) => f.vel === 'rampa' && largo(f) > 1.6;
const enPantalla = (f) => (f.vel === 'rapida' ? largo(f) / 1.8 : rampa(f) ? largo(f) - .5 : largo(f));
const fuente = (f, u) => Math.min(f.m.dura - .03, f.ini + (f.vel === 'rapida' ? u * 1.8 : rampa(f) ? (u < .5 ? 3 * u - 2 * u * u : u + .5) : u)), marcha = (f, u) => (f.vel === 'rapida' ? 1.8 : rampa(f) && u < .5 ? 3 - 4 * u : 1);
// En las miniaturas, los vídeos se ven como un folioscopio de pocos fotogramas. La escena que se va usa su último fotograma guardado
const cuadro = (m, s) => m.cuadros[Math.min(m.cuadros.length - 1, Math.round(s / m.dura * (m.cuadros.length - 1)))];
const imagen = (f, u, mini, viva) => (!f.m.v ? f.m.img : mini ? cuadro(f.m, fuente(f, u)) : viva ? f.el || f.m.v : f.fin?.k === claveFin(f) ? f.fin.c : cuadro(f.m, fuente(f, u)));
const claveFin = (f) => `${f.ini}|${f.dura}|${f.vel}`, CAMARAS = ['golpe', 'acercar', 'lado', 'alejar'], ENTRADAS = ['corte', 'latigo', 'corte', 'zoom'];
const camara = (o, i) => o.g.esc[i].cam || (o.mover === 'auto' ? CAMARAS[i % 4] : o.mover), entraDe = (o, i) => (o.g.esc[i]?.entra) || (o.paso === 'auto' ? (i === o.g.esc.length ? 'fundido' : ENTRADAS[i % 4]) : o.paso);
const TONOS = { natural: '', vivo: 'contrast(1.07) saturate(1.16)', calido: 'contrast(1.05) saturate(1.12) sepia(.1)', frio: 'contrast(1.07) saturate(1.05) hue-rotate(6deg)' };
// Pinta la imagen a pantalla completa y devuelve dónde ha quedado el punto importante
function plano(x, i, u, dur, mini, viva) {
  const f = op.g.esc[i], im = imagen(f, u, mini, viva), iw = im.videoWidth || im.width, ih = im.videoHeight || im.height, k = lim(u / dur), c = camara(op, i), todo = f.ver === 'todo', fx = f.fx ?? { a: 0, b: 1 }[f.ver] ?? .5, fy = f.fy ?? { a: 0, b: 1 }[f.ver] ?? .5;
  let z = c === 'acercar' ? 1 + .13 * k : c === 'alejar' ? 1.15 - .13 * k : c === 'golpe' ? 1.01 + .15 * rebote((u - .18) / .3) * (u > .18) + .03 * k : c === 'detalle' ? 1.38 + .06 * k : c === 'lado' ? 1.13 : 1; if (!i) z += .22 * (1 - suave(u / .4)); // el primer instante entra con fuerza
  x.save(); if (!mini && TONOS[op.tono]) x.filter = TONOS[op.tono]; x.imageSmoothingQuality = 'high';
  if (todo) { const b = f.m.fondo, e0 = Math.max(W / b.width, H / b.height) * 1.1; x.drawImage(b, (W - b.width * e0) / 2, (H - b.height * e0) / 2, b.width * e0, b.height * e0); x.filter = 'none'; x.fillStyle = '#0006'; x.fillRect(0, 0, W, H); if (!mini && TONOS[op.tono]) x.filter = TONOS[op.tono]; }
  const e1 = (todo ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih)) * z, w = iw * e1, h = ih * e1, dx = c === 'lado' ? (k - .5) * (w - W) * .9 * (i % 2 ? 1 : -1) : 0, a = w <= W ? (W - w) / 2 : lim(W / 2 - fx * w + dx, W - w, 0), o = h <= H ? (H - h) / 2 : lim(H / 2 - fy * h, H - h, 0);
  x.drawImage(im, a, o, w, h); x.restore(); return [a + fx * w, o + fy * h];
}
// Parte el texto en líneas y baja la letra hasta que quepa
function lineas(x, t, letra, w, h, tam, min = 44, alto = 1.12) {
  for (let s = tam; ; s -= 4) {
    x.font = letra(s); const l = []; let y = '';
    for (const p of t.split(/\s+/)) { if (y && x.measureText(`${y} ${p}`).width > w) { l.push(y); y = p; } else y = y ? `${y} ${p}` : p; } l.push(y);
    if (s <= min || (l.length * s * alto <= h && l.every((q) => x.measureText(q).width <= w))) return { l, s, alto: l.length * s * alto };
  }
}
const SANS = '"Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif', SERIF = 'Georgia,"Times New Roman",serif';
const L = { ritmo: [900, 128, SANS], gigante: [900, 230, SANS], detalle: [800, 78, SANS], relleno: [900, 176, SANS], marcador: [800, 108, SANS], cine: [700, 118, SERIF] }, MAYUS = ['gigante', 'relleno'];
// Zona segura de TikTok: los botones tapan la derecha y el texto de la publicación, la parte de abajo
const X0 = 80, ANCHO = 820, SITIO = { arriba: 250, centro: 700, abajo: 1080 }, ALTO = 430, limpia1 = (p) => p.toLocaleLowerCase('es').replace(/[^\p{L}\p{N}]/gu, '');
const sombra = (x, n = 1) => { x.shadowColor = '#000b'; x.shadowBlur = 34 * n; x.shadowOffsetY = 5; }, cajaR = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); x.fill(); };
function escribe(x, texto, u, { sitio = 'abajo', marca = '', punto = null } = {}) {
  let t = (texto || '').trim(); if (!t) return; const S = L[op.estilo] ? op.estilo : 'ritmo', [peso, tam, fam] = L[S], letra = (s) => `${peso} ${s}px ${fam}`, c = op.color, sobre = claro(c) ? '#14181b' : '#fff', apretado = MAYUS.includes(S) ? .98 : 1.14; if (MAYUS.includes(S)) t = t.toLocaleUpperCase('es');
  const r = lineas(x, t, letra, S === 'detalle' ? 640 : ANCHO, ALTO, tam, 44, apretado), s = r.s, izq = ['gigante', 'marcador', 'cine'].includes(S), y0 = SITIO[sitio] + (sitio === 'arriba' ? 0 : sitio === 'abajo' ? ALTO - r.alto : (ALTO - r.alto) / 2), clave1 = limpia1(marca) || limpia1(t.split(/\s+/).reduce((a, b) => (limpia1(b).length > limpia1(a).length ? b : a)));
  x.save(); x.font = letra(s); x.textBaseline = 'middle'; x.textAlign = 'left'; const hueco = x.measureText(' ').width; let n = 0, marcada = false;
  if (S === 'detalle') { // una etiqueta que sale del detalle que señala
    const w = Math.max(...r.l.map((q) => x.measureText(q).width)) + 64, h = r.alto + 44, a = X0 + (ANCHO - w) / 2, p = punto, v = suave((u - (p ? .25 : .08)) / .3), y1 = p ? (p[1] > 900 ? Math.max(260, p[1] - 330 - h) : Math.min(1480 - h, p[1] + 330)) : y0;
    if (p) { const g = suave(u / .3), px = lim(p[0], 110, W - 110), py = lim(p[1], 260, 1420), cx = a + w / 2, cy = y1 > py ? y1 : y1 + h, z = suave((u - .1) / .25); x.lineWidth = 7; x.strokeStyle = '#fff'; sombra(x, .5); x.beginPath(); x.arc(px, py, 74 - 26 * g + 5 * Math.sin(u * 5), 0, 7); x.stroke(); x.fillStyle = c; x.beginPath(); x.arc(px, py, 15 * g, 0, 7); x.fill(); const d = Math.hypot(cx - px, cy - py) || 1, ax = px + (cx - px) / d * 52, ay = py + (cy - py) / d * 52; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + (cx - ax) * z, ay + (cy - ay) * z); x.stroke(); }
    if (v > 0) { x.globalAlpha *= v; x.translate(0, (1 - v) * 40); sombra(x); x.fillStyle = c; cajaR(x, a, y1, w, h, 26); x.shadowColor = 'transparent'; x.fillStyle = sobre; r.l.forEach((q, i) => x.fillText(q, a + (w - x.measureText(q).width) / 2, y1 + 22 + (i + .52) * s * apretado)); } return x.restore();
  }
  r.l.forEach((q, i) => {
    const cy = y0 + (i + .5) * s * apretado, wl = x.measureText(q).width; let px = izq ? X0 : X0 + (ANCHO - wl) / 2;
    if (S === 'gigante') { const v = suave((u - .05 - i * .09) / .34); if (v > 0) { x.save(); x.beginPath(); x.rect(0, cy - s * .56, W, s * 1.12); x.clip(); sombra(x, .8); x.fillStyle = '#fff'; x.fillText(q, px, cy + (1 - v) * s * 1.1); x.restore(); } return; }
    if (S === 'relleno') { const v = suave((u - .1 - i * .16) / .5), a = suave(u / .2); x.save(); x.globalAlpha *= a; x.lineJoin = 'round'; x.lineWidth = Math.max(5, s * .045); x.strokeStyle = '#fff'; sombra(x, .7); x.strokeText(q, px, cy); x.shadowColor = 'transparent'; x.beginPath(); x.rect(px - 10, cy - s * .62, (wl + 20) * v, s * 1.24); x.clip(); x.fillStyle = '#fff'; x.fillText(q, px, cy); x.restore(); return; }
    for (const p of q.split(' ')) {
      const w = x.measureText(p).width, es = !marcada && limpia1(p) === clave1, d = u - .04 - n++ * (S === 'cine' ? .11 : .085); if (es) marcada = true;
      if (d > 0) {
        x.save(); const v = suave(d / .26);
        if (S === 'ritmo') { const z = .55 + .45 * rebote(d / .24); x.globalAlpha *= lim(d / .08); x.translate(px + w / 2, cy); x.scale(z, z); if (es) { x.rotate(-.025); sombra(x, .7); x.fillStyle = c; cajaR(x, -w / 2 - 22, -s * .56, w + 44, s * 1.12, 20); x.shadowColor = 'transparent'; } else sombra(x); x.fillStyle = es ? sobre : '#fff'; x.fillText(p, -w / 2, s * .02); }
        if (S === 'marcador') { x.globalAlpha *= v; if (es) { x.fillStyle = c; x.fillRect(px - 10, cy - s * .5, (w + 20) * suave((d - .12) / .3), s * 1.02); } else sombra(x); x.fillStyle = es && d > .2 ? sobre : '#fff'; x.fillText(p, px, cy + (1 - v) * 34); }
        if (S === 'cine') { x.globalAlpha *= suave(d / .5); sombra(x); x.fillStyle = '#fff'; x.fillText(p, px, cy + (1 - suave(d / .5)) * 22); }
        x.restore();
      }
      px += w + hueco;
    }
  });
  if (S === 'cine') { sombra(x, .5); x.fillStyle = c; x.fillRect(X0, y0 - 38, 170 * suave((u - .1) / .6), 8); } x.restore();
}
const nieblas = {};
function escena(x, i, u, dur, mini, viva = true) {
  const f = op.g.esc[i]; if (f) { const p = plano(x, i, u, dur, mini, viva); return escribe(x, f.texto, u, { sitio: f.sitio, marca: f.marca, punto: f.m.v || f.fx === undefined || f.ver === 'todo' ? null : p }); }
  // la frase final va sobre el último plano, desenfocado
  const n = op.g.esc.length - 1, q = op.g.esc[n], im = q ? imagen(q, tiempos(op)[n], mini, false) : null;
  if (im) { // se encoge y se agranda poco a poco: así el desenfoque sale suave en cualquier navegador
    let a = null; for (const w of [135, 45, 18, 36, 72, 144, 288]) { const c = nieblas[w + (a ? 'b' : 'a')] ||= Object.assign(document.createElement('canvas'), { width: w, height: Math.round(w * 16 / 9) }), y = c.getContext('2d'), s = a || im, e0 = Math.max(c.width / (s.videoWidth || s.width), c.height / (s.videoHeight || s.height)), k = (s.videoWidth || s.width) * e0, l = (s.videoHeight || s.height) * e0; y.imageSmoothingQuality = 'high'; y.drawImage(s, (c.width - k) / 2, (c.height - l) / 2, k, l); a = c; }
    x.imageSmoothingQuality = 'high'; const z = 1.1 + .06 * u / dur; x.drawImage(a, W * (1 - z) / 2, H * (1 - z) / 2, W * z, H * z);
  }
  x.fillStyle = im ? '#0005' : '#14181b'; x.fillRect(0, 0, W, H); const antes = op; if (op.estilo === 'detalle') op = { ...op, estilo: 'ritmo' };
  escribe(x, op.g.cierre, u, { sitio: 'centro' }); op = antes; const us = cta(ed?.cuenta)?.usuario; if (us) { x.save(); x.globalAlpha *= suave((u - .5) / .4); x.font = `600 50px ${SANS}`; x.textBaseline = 'middle'; x.textAlign = ['gigante', 'marcador', 'cine'].includes(op.estilo) ? 'left' : 'center'; x.fillStyle = '#fff'; x.fillText(`@${us}`, x.textAlign === 'left' ? X0 : X0 + ANCHO / 2, 1240); x.restore(); }
}
// Una foto dura lo que marca el ritmo, o más si su texto necesita más para leerse. Un vídeo dura el trozo elegido
const lee = (t) => (t.trim() ? .9 + t.trim().split(/\s+/).length * .28 : 0);
function tiempos(o) {
  const l = o.g.esc.map((f) => (f.m.v ? enPantalla(f) : Math.max(f.seg || o.ritmo, lee(f.texto)))); if (o.g.cierre.trim()) l.push(Math.max(1.8, lee(o.g.cierre) + .1)); const s = l.reduce((a, b) => a + b, 0), hay = o.g.esc.some((f) => f.m.v); return s && s < 3 && !hay ? l.map((x) => x * 3 / s) : l;
}
const total = (o) => tiempos(o).reduce((a, b) => a + b, 0);
const donde = (o, t) => { const T = tiempos(o); let i = 0, a = 0; while (i < T.length - 1 && t >= a + T[i]) a += T[i++]; return { T, i, a, u: t - a }; };
const aux = {}, DE = { latigo: .3, zoom: .3, destello: .3, fundido: .45 };
// Media de varias copias desplazadas o ampliadas: el barrido de una cámara de verdad
const barrido = (x, im, n, f) => { for (let j = 0; j < n; j++) { x.globalAlpha = 1 / (j + 1); f(j / n, (a, z) => x.drawImage(im, W * (1 - z) / 2 + a, H * (1 - z) / 2, W * z, H * z)); } x.globalAlpha = 1; };
function dibuja(x, t, o, mini) {
  op = o; const { T, i, u } = donde(o, t), K = x.canvas.width / W, limpia = (y) => { y.setTransform(K, 0, 0, K, 0, 0); y.globalAlpha = 1; };
  limpia(x); if (!T.length) { x.fillStyle = '#222'; x.fillRect(0, 0, W, H); return; } const tipo = i ? entraDe(o, i) : 'corte', d = Math.min(DE[tipo] || 0, T[i] / 2), p = d ? lim(u / d) : 1;
  if (p >= 1) return escena(x, i, u, T[i], mini); if (tipo === 'destello') { escena(x, i, u, T[i], mini); x.fillStyle = `rgba(255,248,235,${.7 * (1 - p) ** 2})`; x.fillRect(0, 0, W, H); return; }
  const n = x.canvas.width, hoja2 = (k) => { const c = aux[k + n] ||= Object.assign(document.createElement('canvas'), { width: n, height: x.canvas.height }); limpia(c.getContext('2d')); return c; }, A = hoja2('a'), B = hoja2('b'), N = mini ? 3 : 20; escena(A.getContext('2d'), i - 1, T[i - 1], T[i - 1], mini, false); escena(B.getContext('2d'), i, u, T[i], mini);
  if (tipo === 'fundido') { x.drawImage(A, 0, 0, W, H); x.globalAlpha = suave(p); x.drawImage(B, 0, 0, W, H); x.globalAlpha = 1; return; }
  if (tipo === 'latigo') { const s = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, v = Math.sin(p * Math.PI) * 260; barrido(x, A, N, (j, pon) => pon(-W * s + v * (j - .5), 1)); x.save(); x.beginPath(); x.rect(Math.max(0, W * (1 - s)), 0, W, H); x.clip(); barrido(x, B, N, (j, pon) => pon(Math.max(W * (1 - s) - v * .5, W * (1 - s) + v * (j - .5)), 1)); x.restore(); return; }
  if (p < .5) barrido(x, A, N, (j, pon) => pon(0, 1 + p * p * 2.4 + j * .22 * p)); else barrido(x, B, N, (j, pon) => pon(0, 1 + (1 - p) ** 2 * 1.6 + j * .24 * (1 - p)));
}
// Pone el vídeo en su instante. Cada vídeo tiene dos copias: mientras una se ve, la otra espera en el corte siguiente
// Se apunta al centro del fotograma: justo en el borde, el navegador a veces da el anterior y el vídeo va a tirones
const copia = (f, i) => (i % 2 && f.m.v2?.readyState > 1 ? f.m.v2 : f.m.v), coloca = async (f, i, u) => { f.el = copia(f, i); await salta(f.el, Math.min(f.m.dura - .02, fuente(f, u) + .008)); };
// Guarda el último fotograma de cada escena, para que el cambio a la siguiente sea limpio
async function fines(o) {
  const T = tiempos(o); for (const [i, f] of o.g.esc.entries()) if (f.m.v && f.fin?.k !== claveFin(f) && (i === o.g.esc.length - 1 || !['corte', 'destello'].includes(entraDe(o, i + 1)))) { await salta(f.m.v, fuente(f, T[i])); f.fin = { k: claveFin(f), c: lienzoDe(f.m.v, f.m.v.videoWidth, f.m.v.videoHeight, 1600) }; }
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
    const n = Math.min(16, Math.max(4, Math.ceil(v.duration * 1.5))), cuadros = []; for (let i = 0; i < n; i++) { await salta(v, Math.min(v.duration - .05, v.duration * i / (n - 1))); cuadros.push(lienzoDe(v, v.videoWidth, v.videoHeight, 640)); } await salta(v, 0);
    const v2 = v.cloneNode(); v2.muted = true; v2.src = url; const c = cuadros[n >> 1]; return { v, v2, url, archivo: a, dura: v.duration, cuadros, fondo: lienzoDe(c, c.width, c.height, 24), mini: lienzoDe(c, c.width, c.height, 200).toDataURL('image/jpeg', .8) };
  } catch (x) { URL.revokeObjectURL(url); throw x; }
}
const escenaDe = (m, solo) => ({ m, texto: '', ver: m.v && m.v.videoWidth > m.v.videoHeight ? 'todo' : 'c', ini: 0, dura: m.v ? Math.min(m.dura, solo ? 15 : 4) : 0 });
// Un vídeo largo no se deja en una sola toma: se reparte en varios planos cortos
const planos = (m, solo) => { if (!m.v || m.dura < 5) return [escenaDe(m, solo)]; const n = lim(Math.round(m.dura / 3), 2, solo ? 6 : 3), d = Math.min(2.4, m.dura / n); return Array.from({ length: n }, (_, i) => ({ ...escenaDe(m), ini: +((m.dura - d) * i / (n - 1)).toFixed(1), dura: d, vel: i % 3 === 1 ? 'rampa' : '' })); };
const guiones = () => [ed.base, ...ed.ops.filter(fija).map((o) => o.g)];

// ---------- hacer el MP4 ----------
const carga1 = (src) => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => mal(new Error('mp4')); document.head.append(s); });
// El sonido de los vídeos elegidos, en su sitio. Si alguno no se puede leer, ese trozo va en silencio
async function sonidoDe(o) {
  const T = tiempos(o), s = T.reduce((a, b) => a + b, 0), l = o.g.esc.map((f, i) => ({ f, t: T.slice(0, i).reduce((a, b) => a + b, 0), d: T[i] })).filter((y) => y.f.m.v); if (!ed.sonido || !l.length || !window.AudioEncoder) return null;
  const cfg = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }; if (!(await AudioEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) return null;
  const mesa = new OfflineAudioContext(2, Math.ceil(s * 48000), 48000); let hay = false;
  // un solo vídeo cortado: su sonido sigue de corrido por debajo de los cortes
  const uno = new Set(l.map((y) => y.f.m)).size === 1 && l.length > 1 && l[0].f.m.dura >= s - .1 ? [{ f: { m: l[0].f.m, ini: 0 }, t: 0, d: s }] : l;
  for (const { f, t, d } of uno) try { const b = await mesa.decodeAudioData(await f.m.archivo.arrayBuffer()), n = mesa.createBufferSource(), g = mesa.createGain(); n.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .04); g.gain.setValueAtTime(1, Math.max(t + .04, t + d - .08)); g.gain.linearRampToValueAtTime(0, t + d); n.connect(g).connect(mesa.destination); n.start(t, f.ini, d); hay = true; } catch { /* vídeo sin sonido o en un formato que el navegador no lee */ }
  return hay ? { cfg, pcm: await mesa.startRendering() } : null;
}
// Los vídeos de móvil van en rango de color limitado. El navegador los haría en rango completo, y en algunos teléfonos cambia el contraste
// La conversión la hace la tarjeta gráfica, siempre en la misma memoria. Si no puede, se usa la del navegador
const COLOR = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
const SOMBRA = `#version 300 es
precision highp float; uniform highp sampler2D t; out vec4 s;
const vec3 A = vec3(.18259, .61423, .06201), B = vec3(-.10064, -.33857, .43922), C = vec3(.43922, -.39894, -.04027);
void main() {
  int c = int(gl_FragCoord.x), f = int(gl_FragCoord.y); vec4 z;
  for (int k = 0; k < 4; k++) {
    if (f < 1920) z[k] = dot(texelFetch(t, ivec2(c * 4 + k, f), 0).rgb, A) + .06275;
    else { int r = f - 1920; bool v = r >= 480; if (v) r -= 480; vec2 p = vec2(float((c % 135 * 4 + k) * 2 + 1) / 1080., float((r * 2 + (c >= 135 ? 1 : 0)) * 2 + 1) / 1920.); z[k] = dot(texture(t, p).rgb, v ? C : B) + .50196; }
  }
  s = z;
}`;
function conversor() {
  const c = document.createElement('canvas'); c.width = W / 4; c.height = H * 1.5; const g = c.getContext('webgl2', { antialias: false, depth: false, premultipliedAlpha: false }); if (!g) return null;
  const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'], [g.FRAGMENT_SHADER, SOMBRA]]) { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); }
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p); g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); g.viewport(0, 0, c.width, c.height);
  const d = new Uint8Array(W * H * 1.5); return { lee(l) { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, l); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, c.width, c.height, g.RGBA, g.UNSIGNED_BYTE, d); return g.isContextLost() || g.getError() ? null : d; }, fin() { g.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
function fotograma(cv, lienzo, timestamp, duration) { const d = cv?.lee(lienzo); return d ? new VideoFrame(d, { format: 'I420', codedWidth: W, codedHeight: H, timestamp, duration, colorSpace: COLOR }) : new VideoFrame(lienzo, { timestamp, duration }); }
// Firefox entrega los fotogramas desordenados en los perfiles altos y el MP4 los necesita en orden: se prueba con unos pocos antes de elegir
async function enOrden(c) {
  let ult = -1, bien = true; const e = new VideoEncoder({ output: (k) => { bien &&= k.timestamp > ult; ult = k.timestamp; }, error: () => { bien = false; } }), l = document.createElement('canvas'); l.width = W; l.height = H; const x = l.getContext('2d');
  try { e.configure(c); for (let i = 0; i < 8; i++) { x.fillStyle = `hsl(${i * 40},70%,50%)`; x.fillRect(i * 90, i * 150, 400, 400); const f = new VideoFrame(l, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); e.encode(f, { keyFrame: !i }); f.close(); } await e.flush(); e.close(); } catch { bien = false; }
  return bien && ult >= 0;
}
// Si el navegador no sabe guardar sonido (Firefox), se avisa antes de hacer el vídeo
let sinAudio = false; (async () => { sinAudio = !window.AudioEncoder || !(await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }).catch(() => ({}))).supported; })();
async function haceVideo(o, aviso) {
  if (!window.VideoEncoder) throw new Error('navegador'); if (!window.Mp4Muxer) await carga1('mp4.js');
  const s = total(o), n = Math.round(s * FPS), bitrate = Math.min(16e6, Math.floor(46 * MB * 8 / s) - 128e3); let config = null, mal = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const c = { codec, width: W, height: H, framerate: FPS, bitrate }; if ((await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported && await enOrden(c)) { config = c; break; } }
  if (!config) throw new Error('navegador');
  const son = await sonidoDe(o).catch(() => null), destino = new Mp4Muxer.ArrayBufferTarget(), mux = new Mp4Muxer.Muxer({ target: destino, video: { codec: 'avc', width: W, height: H, frameRate: FPS }, audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  const enc = new VideoEncoder({ output: (c, m) => { try { mux.addVideoChunk(c, m); } catch (x) { mal ??= x; } }, error: (x) => { mal ??= x; } }); enc.configure(config);
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H; const x = lienzo.getContext('2d', { alpha: false }), pon = async (t) => { const d = donde(o, t), f = o.g.esc[d.i]; if (f?.m.v) await coloca(f, d.i, d.u); dibuja(x, t, o); }; await fines(o);
  const cv = conversor(); try { for (let i = 0; i < n; i++) {
    if (mal) throw mal; await pon(i / FPS); const f = fotograma(cv, lienzo, Math.round(i * 1e6 / FPS), Math.round(1e6 / FPS)); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
    while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4)); if (i % 10 === 0) { aviso(i / n); await new Promise((r) => setTimeout(r)); }
  } } finally { cv?.fin(); }
  await enc.flush(); enc.close(); if (mal) throw mal;
  if (son) {
    const a = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (y) => { mal = y; } }), [iz, de] = [son.pcm.getChannelData(0), son.pcm.getChannelData(1)]; a.configure(son.cfg);
    for (let i = 0; i < iz.length; i += 4800) { const k = Math.min(4800, iz.length - i), d = new Float32Array(k * 2); d.set(iz.subarray(i, i + k)); d.set(de.subarray(i, i + k), k); const q = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); a.encode(q); q.close(); }
    await a.flush(); a.close(); if (mal) throw mal;
  } else { // pista en silencio: algunos reproductores y redes rechazan un vídeo sin ella
    const mudo = new Uint8Array([0x21, 0x00, 0x49, 0x90, 0x02, 0x19, 0x00, 0x23, 0x80]), meta = { decoderConfig: { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, description: new Uint8Array([0x11, 0x90]) } };
    for (let i = 0, d = 1024 / 48000 * 1e6; i * d < s * 1e6; i++) mux.addAudioChunkRaw(mudo, 'key', Math.round(i * d), Math.round(d), i ? undefined : meta);
  }
  mux.finalize(); await pon(Math.min(.9, s / 2));
  return { video: new Blob([destino.buffer], { type: 'video/mp4' }), portada: await new Promise((r) => lienzo.toBlob(r, 'image/jpeg', .86)), mudo: !son && ed.sonido && o.g.esc.some((f) => f.m.v) };
}
async function talCual() { const m = ed.medios[0]; await salta(m.v, Math.min(1, m.dura / 2)); return { video: m.archivo, portada: await new Promise((r) => lienzoDe(m.v, m.v.videoWidth, m.v.videoHeight, 1920).toBlob(r, 'image/jpeg', .86)) }; }

// ---------- no perder las fotos si se cierra la app mientras Claude trabaja ----------
const caja0 = (modo, f) => new Promise((ok, mal) => { const a = indexedDB.open('mis-redes-crear', 1); a.onupgradeneeded = () => a.result.createObjectStore('ed'); a.onerror = () => mal(a.error); a.onsuccess = () => { const t = a.result.transaction('ed', modo), q = f(t.objectStore('ed')); t.oncomplete = () => { a.result.close(); ok(q.result); }; t.onerror = () => mal(t.error); }; });
const borraEd = () => caja0('readwrite', (s) => s.delete(1)).catch(() => {});
async function guardaEd() {
  const g = act().g;
  try { await caja0('readwrite', (s) => s.put({ cuando: Date.now(), cuenta: ed.cuenta, idea: ed.idea, archivos: ed.medios.map((m) => m.archivo), escenas: ed.base.esc.map(({ m, texto, ver, ini, dura, vel }) => ({ i: ed.medios.indexOf(m), texto, ver, ini, dura, vel })), cierre: g.cierre, texto: g.texto }, 1)); } catch { /* sin sitio: si se cierra la app, se vuelven a elegir */ }
}
// Devuelve las fotos en su orden; null en las que ya no se pueden abrir
async function traeEd() {
  let d; try { d = await caja0('readonly', (s) => s.get(1)); } catch { return []; } if (!d || Date.now() - d.cuando > 36e5) return []; const l = [];
  for (const a of d.archivos) l.push(await leeMedio(a).catch(() => null)); if (ed) return []; // mientras se abrían, ha empezado otro
  ed = Object.assign(nuevoEd(), { cuenta: d.cuenta, idea: d.idea }); ed.base.cierre = d.cierre; ed.base.texto = d.texto; ed.medios = l.filter(Boolean);
  ed.base.esc = (d.escenas || []).flatMap(({ i, ...f }) => (l[i] ? [{ m: l[i], ...f }] : [])); propon(); return l;
}

// ---------- la IA ----------
const KP = 'mis-redes-pedido', diIA = (t) => { const x = $('#ia-aviso'); if (x) x.textContent = t; }, b64de = (k) => lienzoDe(k, k.width, k.height, 640).toDataURL('image/jpeg', .75).split(',')[1];
let espera = null, enviados = [];
// Fotogramas repartidos por todo el vídeo, con su segundo. Entre todos, 24 imágenes como mucho
const repartidos = (m, n) => { const q = m.cuadros.length, k = Math.min(n, q); return Array.from({ length: k }, (_, i) => Math.round(i * (q - 1) / Math.max(1, k - 1))); }, porVideo = (l) => { const v = l.filter((m) => m.v).length; return Math.max(2, Math.floor((24 - (l.length - v)) / Math.max(1, v))); };
const segundo = (m, i) => +(m.dura * i / (m.cuadros.length - 1)).toFixed(1), vistazo = (m, l) => { const k = repartidos(m, porVideo(l)); return { img: k.map((i) => b64de(m.cuadros[i])), t: k.map((i) => segundo(m, i)) }; };
const escenaIA = (m, x) => { const f = { ...escenaDe(m), texto: x.texto, marca: x.destaca, sitio: x.sitio, cam: x.camara, entra: x.entrada, vel: x.velocidad, fx: x.foco?.[0], fy: x.foco?.[1] }, d = lim(x.hasta - x.desde, .6, 15); return m.v ? Object.assign(f, { ini: lim(x.desde, 0, Math.max(0, m.dura - .6)), dura: d }) : Object.assign(f, { seg: lim(d, .8, 6) }); };
// Añade las propuestas de la IA. l = las fotos y vídeos que se enviaron, en su orden
function ponIA(props, l) {
  if (!ed) return; const nuevas = props.map((p) => ({ ia: true, nombre: p.nombre, estilo: p.estilo, mover: 'auto', paso: 'auto', tono: p.tono, ritmo: 2, color: p.color, g: { esc: p.escenas.filter((x) => ed.medios.includes(l[x.medio])).map((x) => escenaIA(l[x.medio], x)), cierre: p.cierre, texto: p.publicacion } })).filter((o) => o.g.esc.length);
  if (!nuevas.length) return toast('Las propuestas eran para fotos que ya has quitado.'); ed.ops = [...nuevas, ...ed.ops.filter((o) => !o.ia || o.marca)]; ed.sel = 0; tVista = 0;
  if (vista === 'crear') { repinta(); $('#paso3')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } toast(`Listo: ${nuevas.length} vídeos para elegir${vista === 'crear' ? '' : ' en Crear'}. Revisa los datos antes de publicar.`);
}
const faltaIA = () => { const c = cta(ed.cuenta); if (!ed.medios.length) return !toast('Primero añade fotos o vídeos.'); if (!c.datos && !ed.idea.trim()) { altaDatos(c); toast(NOT.sin_datos); return true; } return false; };
async function pideIA() {
  if (haciendo) return; if (espera) return toast('Claude ya está preparando tus vídeos.'); if (!hayIA()) return altaIA(); if (faltaIA()) return;
  const c = cta(ed.cuenta), l = [...ed.medios]; espera = { l }; diIA('Enviando tus fotos a Claude…');
  try {
    const r = await pide(c, '', { accion: 'ia', idea: ed.idea.trim(), medios: l.map((m) => (m.v ? { tipo: 'video', dura: m.dura, ...vistazo(m, l) } : { tipo: 'foto', img: [b64de(m.img)] })) });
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
  let p; try { p = JSON.parse(localStorage.getItem(KP)); } catch { /* nada pendiente */ } if (!p || espera || ed) return; if (Date.now() - p.t > 36e5 || !cta(p.cuenta)) { localStorage.removeItem(KP); return borraEd(); }
  espera = { l: [], t: p.t }; const l = await traeEd(); if (!l.some(Boolean)) { espera = null; localStorage.removeItem(KP); return borraEd(); } if (vista === 'crear') repinta(); mira(p.id, p.cuenta, p.t, l);
}
// ChatGPT o Gemini: no dejan conectarse, así que se copia y se pega. Todas las fotos van en una sola imagen, numeradas
function hoja() {
  const v = ed.medios.filter((m) => m.v).length, k0 = Math.max(2, Math.min(8, Math.floor((20 - ed.medios.length + v) / Math.max(1, v)))), l = ed.medios.flatMap((m, i) => (m.v ? repartidos(m, k0).map((j) => [m.cuadros[j], `${i} · ${num(segundo(m, j))} s`]) : [[m.img, String(i)]])), n = l.length, col = n < 3 ? n : n < 5 ? 2 : n < 10 ? 3 : 4, w = 480, h = 640, c = document.createElement('canvas'); c.width = col * w; c.height = Math.ceil(n / col) * h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  l.forEach(([k, t], i) => { const a = (i % col) * w, b = Math.floor(i / col) * h, z = Math.min((w - 12) / k.width, (h - 12) / k.height); x.drawImage(k, a + (w - k.width * z) / 2, b + (h - k.height * z) / 2, k.width * z, k.height * z); x.font = '700 48px sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#14181b'; x.fillRect(a + 6, b + 6, x.measureText(t).width + 40, 76); x.fillStyle = '#fff'; x.fillText(t, a + 26, b + 46); }); return c;
}
let partes = null;
async function otraIA(k) {
  if (haciendo || faltaIA()) return; const [n, web] = WEBS[k]; caja('<p class="sv" role="status">Preparando…</p>', `Con ${n}`);
  try {
    const c = hoja(); enviados = [...ed.medios]; const [{ texto }, jpg, png] = await Promise.all([pide(cta(ed.cuenta), '', { accion: 'ia_texto', idea: ed.idea.trim(), medios: ed.medios.map((m) => (m.v ? { tipo: 'video', dura: m.dura } : { tipo: 'foto' })) }), new Promise((r) => c.toBlob(r, 'image/jpeg', .85)), new Promise((r) => c.toBlob(r, 'image/png'))]);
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
const miniDe = (f) => { if (!f.m.v) return f.m.mini; const c = cuadro(f.m, f.ini + largo(f) / 2); return c.mini ||= lienzoDe(c, c.width, c.height, 200).toDataURL('image/jpeg', .8); };
const tira = () => act().g.esc.map((f, i, l) => { const q = f.m.v ? 'vídeo' : 'foto'; return `<li class="ef"><img src="${miniDe(f)}" alt=""><div><label><span class="sv">Texto sobre ${f.m.v ? 'el vídeo' : 'la foto'} ${i + 1} (opcional)</span><textarea rows="2" maxlength="90" data-t1="${i}">${e(f.texto)}</textarea></label>${f.m.v ? `<div class="dos2"><label><span class="sv">Empieza en (s)</span><input type="number" min="0" max="${Math.floor(f.m.dura)}" step="0.1" value="${f.ini}" data-ini="${i}"></label><label><span class="sv">Dura (s)</span><input type="number" min="0.5" max="60" step="0.1" value="${+largo(f).toFixed(1)}" data-dura="${i}"></label></div>` : ''}<label><span class="sv">Parte que se ve</span><select data-ver="${i}">${Object.entries(VER).map(([k, t]) => `<option value="${k}" ${f.ver === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><div class="acc fila-f"><button type="button" class="bot" data-e="sube" data-x="${i}" ${i ? '' : 'disabled'} aria-label="Poner antes ${q} ${i + 1}">↑</button><button type="button" class="bot" data-e="baja" data-x="${i}" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Poner después ${q} ${i + 1}">↓</button>${l.length > 1 ? `<button type="button" class="bot" data-e="corta" data-x="${i}" aria-label="Quitar ${q} ${i + 1} de este vídeo">Quitar</button>` : ''}</div></div></li>`; }).join('');
const repe = () => (act()?.estilo && usados(ed.cuenta)[0] === act().estilo ? 'El último vídeo de esta cuenta ya usa este estilo. Elige otro para no repetir.' : '');
const horasEd = (h) => Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === h ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('');
const botonEd = () => { const n = marcadas().length; return n > 1 ? (ed.cuando === 'borrador' ? `Guardar ${n} borradores` : `Programar ${n} vídeos`) : n && marcadas()[0] !== act() ? `${ed.cuando === 'borrador' ? 'Guardar' : 'Programar'} «${nombreOp(marcadas()[0])}»` : BOTON[ed.cuando]; };
// Lo que se está viendo puede no ser lo elegido: se dice al lado del botón
const avisoVes = () => (marcadas().length && !act().marca ? `<p class="sv" id="ed-ves">Estás viendo «${e(nombreOp(act()))}», que no está elegido. Para usarlo, pulsa «Elegir» en él.</p>` : '');
const cuandoHtml = () => { const l = marcadas(); return `<fieldset><legend>¿Cuándo sale?</legend>${chips('cuando', l.length ? { fecha: 'Programar', borrador: 'Guardar borrador' } : { ya: 'Ahora', fecha: 'Otro día', borrador: 'Guardar borrador' }, ed.cuando)}${l.length ? `<ul class="mars">${l.map((o) => { const i = ed.ops.indexOf(o); return `<li><b>${e(nombreOp(o))}</b><label>Día<input type="date" data-md="${i}" min="${clave(Date.now())}" value="${o.marca.dia}"></label><label>Hora de España<select data-mh="${i}">${horasEd(o.marca.hora)}</select></label></li>`; }).join('')}</ul>` : `<div class="cuando ed-cuando" ${ed.cuando === 'ya' ? 'hidden' : ''}><label>Día<input type="date" data-k="dia" min="${clave(Date.now())}" value="${ed.dia}"></label><label>Hora de España<select data-k="hora">${horasEd(ed.hora)}</select></label></div>`}</fieldset>`; };
const BOTON = { ya: 'Publicar en TikTok', fecha: 'Programar', borrador: 'Guardar borrador' };
function vistaCrear() {
  const l = cuentasT(); if (!l.length) return cab('Crear vídeo', '') + (centro() ? '<p class="vacio">Primero añade tu TikTok.</p><button class="bot p" data-a="alta-tiktok">Añadir TikTok</button>' : '<p class="vacio">Aquí harás vídeos para TikTok. Ahora no se puede leer tu cuenta: pulsa Actualizar en Cuentas.</p>');
  if (!ed) ed = nuevoEd(); if (!l.some((c) => c.id === ed.cuenta)) { ed.cuenta = l.some((c) => c.id === filtro) ? filtro : l[0].id; propon(); }
  const n = ed.medios.length, o = act(), c = cta(ed.cuenta), g = o?.g;
  return cab('Crear vídeo', '') + `<form id="editor">
<section><h2>1. Sube tus fotos o vídeos</h2>${l.length > 1 ? `<label>¿Para qué TikTok?<select data-k="cuenta">${l.map((q) => `<option value="${q.id}" ${q.id === ed.cuenta ? 'selected' : ''}>${e(q.corto)} (@${e(q.usuario)})</option>`).join('')}</select></label>` : `<p class="sv">Para ${e(c.corto)}, @${e(c.usuario)}</p>`}
<div class="mds">${ed.medios.map((m, i) => `<figure><img src="${m.mini}" alt="${m.v ? 'Vídeo' : 'Foto'} ${i + 1}">${m.v ? `<span class="sello">${Math.round(m.dura)} s</span>` : ''}<button type="button" data-e="fuera" data-x="${i}" aria-label="Quitar ${m.v ? 'vídeo' : 'foto'} ${i + 1}">×</button></figure>`).join('')}<label class="bot ${n ? '' : 'p '}subir">${n ? 'Añadir más' : 'Elegir fotos o vídeos'}<input type="file" accept="image/*,video/*" multiple data-sube="medios"></label></div>
<p class="sv" id="lee-aviso" role="status">Hasta ${MAX_F}, mezclados como quieras. Solo tuyos o con permiso, sin caras de menores.</p></section>
${n ? `<section class="ia-caja"><h2>2. Que la IA monte el vídeo</h2><label>¿Qué quieres contar? (opcional)<textarea data-k="idea" rows="2" maxlength="600" placeholder="Por ejemplo: que hacemos cumpleaños con torneo">${e(ed.idea)}</textarea></label><div class="acc"><button type="button" class="bot p" data-e="ia">Que lo haga Claude</button><button type="button" class="bot" data-a="ia-otra" data-x="chatgpt">Con ChatGPT</button><button type="button" class="bot" data-a="ia-otra" data-x="gemini">Con Gemini</button><button type="button" class="bot" data-a="datos-ia" data-c="${ed.cuenta}">Datos de mi negocio</button></div><p class="sv" id="ia-aviso" role="status">${espera?.t ? avisoIA() : 'Mira tu vídeo entero y prepara tres montajes: elige los mejores momentos, los corta y pone los textos. Usa el plan que ya pagas.'}</p></section>
<section id="paso3"><h2>3. Elige uno o varios vídeos</h2><p class="sv">Toca uno para verlo y retocarlo. Marca varios con «Elegir» para programarlos de una vez.</p><div class="ops" role="group" aria-label="Propuestas">${ed.ops.map((q, i) => `<div class="opc"><button type="button" class="op" data-e="elige" data-x="${i}" aria-pressed="${i === ed.sel}">${q.tal ? `<img src="${ed.medios[0].mini}" alt="">` : `<canvas width="216" height="384" data-mini="${i}"></canvas>`}<b>${q.ia ? '<span class="sello bien">IA</span> ' : ''}${e(nombreOp(q))}</b><span class="sv">${detalle(q)}</span></button><button type="button" class="bot marca" data-e="marca" data-x="${i}" aria-pressed="${!!q.marca}" aria-label="Elegir ${e(nombreOp(q))}">${q.marca ? '✓ Elegido' : 'Elegir'}</button></div>`).join('')}</div><button type="button" class="bot" data-e="otras">Dame otras opciones</button></section>
<section><h2>4. Retoca y publica</h2><div class="ed-final"><div class="ed-vista">${o.tal ? `<video class="clip" src="${ed.medios[0].url}" controls playsinline></video>` : `<canvas id="lienzo" width="${W}" height="${H}" role="img" aria-label="Vista previa del vídeo"></canvas><div class="acc fila-f"><button type="button" class="bot" data-e="tocar">Ver vídeo</button><input type="range" id="ed-t" min="0" max="1000" value="0" aria-label="Momento del vídeo"></div><p class="sv" id="ed-dura"></p>`}</div>
<div class="ed-datos"><p class="nota repe" style="margin:0" ${repe() ? '' : 'hidden'}>${repe()}</p>${o.tal ? '' : `<fieldset><legend>Textos y orden</legend><ol class="efs">${tira()}</ol></fieldset>
<label>Frase final (opcional)<input data-k="cierre" maxlength="90" value="${e(g.cierre)}" placeholder="Por ejemplo: Escríbenos y te contamos"></label>${g.esc.some((f) => f.m.v) ? `<label class="pag"><input type="checkbox" data-k="sonido" ${ed.sonido ? 'checked' : ''}><span>Dejar el sonido de los vídeos<br><span class="sv">La música también tiene que ser tuya. Aquí se ve sin sonido${sinAudio ? '. <b>Este navegador no puede guardar el sonido: el vídeo saldrá mudo. Con Edge o Chrome sí sale.</b>' : '; en el resultado sí se oye.'}</span></span></label>` : ''}
<details class="ajustes"><summary>Cambiar estilo, color y movimiento</summary><fieldset><legend>Estilo</legend>${chips('estilo', ESTILOS, o.estilo)}</fieldset><fieldset><legend>Movimiento de cámara</legend>${chips('mover', MOVER, o.mover)}</fieldset><fieldset><legend>Cambio entre escenas</legend>${chips('paso', PASOS, o.paso)}</fieldset><fieldset><legend>Colores de la imagen</legend>${chips('tono', TONO, o.tono)}</fieldset>${g.esc.some((f) => !f.m.v) ? `<fieldset><legend>Ritmo de las fotos</legend>${chips('ritmo', RITMO, o.ritmo)}</fieldset>` : ''}<label>Color<input type="color" data-k="color" value="${o.color}"></label></details>`}
<label>Texto de la publicación<textarea data-k="texto" rows="6" maxlength="2200" placeholder="Lo que se lee debajo del vídeo, con sus hashtags">${e(g.texto)}</textarea></label>${o.ia ? '<p class="sv">Lo ha escrito la IA. Comprueba precios, horarios y contacto antes de publicar.</p>' : ''}
<label class="pag"><input type="checkbox" data-k="ia" ${ed.ia ? 'checked' : ''}><span>Lleva imágenes hechas con IA<br><span class="sv">Solo si las propias fotos o vídeos están creados con IA. TikTok lo indicará.</span></span></label>
${cuandoHtml()}
${avisoVes()}<button class="bot p" id="ed-ya">${e(botonEd())}</button><p class="sv" id="ed-aviso" role="status"></p></div></div></section>` : ''}</form>`;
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
  $('#ed-dura').textContent = `Dura ${num(Math.round(s))} segundos${ed.sonido && o.g.esc.some((q) => q.m.v) ? '' : ', sin sonido'}.`; if (tocando) $('#ed-t').value = s ? tVista / s * 1000 : 0;
  if (f?.m.v && !tocando) { await coloca(f, d.i, d.u); if (yo !== turno || haciendo) return; }
  if (f?.m.v && tocando) {
    if (f.el !== copia(f, d.i) || enCurso !== f) { enCurso = f; f.el = copia(f, d.i); const q = o.g.esc[d.i + 1], v = q?.m.v && copia(q, d.i + 1); if (Math.abs(f.el.currentTime - fuente(f, d.u)) > .08) f.el.currentTime = fuente(f, d.u); f.el.play().catch(() => {}); if (v && v !== f.el) { v.pause(); v.currentTime = fuente(q, 0); } }
    f.el.playbackRate = marcha(f, d.u); if (Math.abs(f.el.currentTime - fuente(f, d.u)) > .3 && !f.el.seeking) f.el.currentTime = fuente(f, d.u);
  }
  if (tocando) for (const q of ed.medios) for (const v of [q.v, q.v2]) if (v && v !== f?.el && !v.paused) v.pause(); dibuja(x, t, o);
}
function para() { cancelAnimationFrame(tocando); tocando = 0; enCurso = null; ed?.medios.forEach((m) => { m.v?.pause(); m.v2?.pause(); }); const b = $('#editor [data-e=tocar]'); if (b) b.textContent = 'Ver vídeo'; }
let enCurso = null;
async function toca() {
  if (tocando) return para(); para(); const o1 = act(); $('#editor [data-e=tocar]').textContent = 'Parar'; tocando = -1; await fines(o1); if (tocando !== -1 || act() !== o1) return; if (o1.g.esc[0]?.m.v) await coloca(o1.g.esc[0], 0, 0); if (tocando !== -1) return; const ini = performance.now(); tVista = 0;
  const paso = (t) => { tVista = Math.max(0, t - ini) / 1000; if (!$('#lienzo') || tVista >= total(act())) { tVista = 0; para(); return muestra(); } tocando = requestAnimationFrame(paso); muestra(); }; tocando = requestAnimationFrame(paso);
}
const repinta = () => { para(); const y = scrollY, ab = $('.ajustes')?.open; $('#v').innerHTML = vistaCrear(); if (ab && $('.ajustes')) $('.ajustes').open = true; if ($('[data-mini]')) anima(); muestra(); scrollTo(0, y); };
const irA = (i) => { const T = tiempos(act()); tVista = T.slice(0, i).reduce((a, b) => a + b, 0) + Math.min(1, (T[i] || 0) / 2); };
const suelta = () => { ed?.medios.forEach((m) => m.url && URL.revokeObjectURL(m.url)); };

async function crea() {
  if (haciendo || !ed?.medios.length) return toast('Añade alguna foto o vídeo.'); const c = cta(ed.cuenta), cuando = ed.cuando, ia = ed.ia, varios = marcadas().length > 0, l = varios ? marcadas() : [act()], n = l.length;
  const mal = (o, t, foco) => { ed.sel = ed.ops.indexOf(o); repinta(); if (foco) $('[data-k=texto]').focus(); toast(t); }, de = (o) => (n > 1 ? ` de «${nombreOp(o)}»` : ''), textos = new Map(), fechas = new Map();
  for (const o of l) {
    const t = o.g.texto.trim(); if (!t) return mal(o, `Escribe el texto de la publicación${de(o)}.`, true); if (textos.has(t)) return mal(o, `El texto${de(o)} es igual al de otro. Cámbialo para no repetir.`, true); textos.set(t, o);
    if (!o.tal && total(o) > 60) return mal(o, `El vídeo${de(o)} pasa de un minuto. Acorta los trozos o quita fotos.`);
    const q = varios ? o.marca : ed, f = cuando === 'ya' ? null : q.dia ? deMadrid(q.dia, q.hora) : null; if (cuando !== 'ya' && !f) return toast('Elige otro día u otra hora.'); if (f && new Date(f) <= Date.now()) return toast(NO.hora_pasada);
    if (f && [...fechas.values()].some((y) => +new Date(y) === +new Date(f))) return toast('Dos vídeos salen el mismo día a la misma hora. Cambia uno.'); fechas.set(o, f);
  }
  const di = (t) => { const x = $('#ed-aviso'); if (x) x.textContent = t; }; let bloqueo = null, hechos = 0, pedido = false, mudo = false; haciendo = true; para(); $('#editor').inert = true;
  try {
    bloqueo = await navigator.wakeLock?.request('screen').catch(() => null);
    for (const o of l) {
      const van = n > 1 ? ` ${hechos + 1} de ${n}` : ''; di(`Haciendo el vídeo${van}… No cierres la app.`);
      const r = o.tal ? await talCual() : await haceVideo(o, (p) => di(`Haciendo el vídeo${van}… ${Math.round(p * 100)} %. No cierres la app.`));
      if (r.video.size > 50 * MB) throw new Error('grande'); di(`Subiendo el vídeo${van}…`); const s = await pide(c, '', { accion: 'subida' });
      await Promise.all([[s.video, r.video, 'video/mp4'], [s.portada, r.portada, 'image/jpeg']].map(async ([u, body, tipo]) => { const q = await fetch(u, { method: 'PUT', headers: { 'Content-Type': tipo }, body }); if (!q.ok) throw new Error('subida'); }));
      di('Guardando…'); pedido = true; await pide(c, '', { accion: 'crear', archivo: s.archivo, texto: o.g.texto.trim(), con_ia: ia, fecha: fechas.get(o), aprobar: cuando !== 'borrador', estilo: o.estilo }); hechos++; pedido = false; o.hecho = true; mudo ||= r.mudo;
    }
    suelta(); ed = null; tVista = 0; haciendo = false; cambios++; vista = 'proximas'; filtro = c.id; scrollTo(0, 0); await carga();
    toast((n > 1 ? (cuando === 'borrador' ? `${n} borradores guardados. No salen hasta que los apruebes.` : `${n} vídeos programados. Salen solos, cada uno en su día.`) : cuando === 'ya' ? `Enviado a ${c.corto}. TikTok tarda unos minutos en enseñarlo.` : cuando === 'fecha' ? 'Programado. Saldrá solo a su hora.' : 'Borrador guardado. No sale hasta que lo apruebes.') + (mudo ? ' Va sin sonido: no se ha podido leer el del vídeo.' : ''));
  } catch (x) {
    haciendo = false; di(''); if (hechos) { ed.ops = ed.ops.filter((o) => !o.hecho); ed.sel = Math.max(0, ed.ops.findIndex((o) => o.marca)); cambios++; repinta(); } // los que ya están guardados no se repiten
    toast((hechos ? `${hechos} de ${n} ya están en Próximas. El siguiente ha fallado: ` : '') + ({ navegador: 'Este navegador no puede hacer vídeos. Usa Chrome, Edge o Safari al día.', grande: 'El vídeo pasa de 50 MB. Acórtalo un poco.', subida: 'No se ha podido subir el vídeo. Prueba otra vez.' }[x.message] || NOT[x.message] || NO[x.message] || (pedido ? 'No sé si se ha guardado. Mira en Próximas antes de repetir.' : `No se ha podido hacer el vídeo, así que no se ha guardado nada. Prueba otra vez o usa Edge o Chrome. (${String(x.message).slice(0, 80)})`)));
  } finally { haciendo = false; bloqueo?.release?.().catch(() => {}); const q = $('#editor'); if (q) q.inert = false; }
}
document.addEventListener('submit', (ev) => { if (ev.target.id === 'editor') { ev.preventDefault(); crea(); } });
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('#editor [data-e]'); if (!b || haciendo) return; const k = b.dataset.e, x = b.dataset.x, i = +x, o = act(), l = o?.g.esc;
  if (k === 'tocar') return toca(); if (k === 'ia') return pideIA();
  if (k === 'marca') { marca(ed.ops[i]); ed.sel = i; tVista = 0; return repinta(); }
  if (k === 'elige') { ed.sel = i; tVista = 0; return repinta(); } if (k === 'otras') { ed.vuelta++; ed.sel = ed.ops.findIndex((q) => !fija(q)); propon(); tVista = 0; return repinta(); }
  if (k === 'fuera') { para(); const m = ed.medios.splice(i, 1)[0]; if (m.url) URL.revokeObjectURL(m.url); for (const g of guiones()) g.esc = g.esc.filter((f) => f.m !== m); ed.ops = ed.ops.filter((q) => !fija(q) || q.g.esc.length); ed.sel = Math.min(ed.sel, ed.ops.length - 1); tVista = 0; propon(); return repinta(); }
  if (k === 'sube' || k === 'baja') { const j = k === 'sube' ? i - 1 : i + 1; [l[i], l[j]] = [l[j], l[i]]; if (!fija(o)) { ed.base.esc = [...l]; ed.orden = true; } return repinta(); }
  if (k === 'corta') { l.splice(i, 1); if (!fija(o)) ed.base.esc = [...l]; tVista = 0; return repinta(); }
  if (k === 'cuando') { ed.cuando = x; if ($('.ed-cuando')) $('.ed-cuando').hidden = x === 'ya'; $('#ed-ya').textContent = botonEd(); } else { o[k] = k === 'ritmo' ? +x : x; if (k === 'mover') l.forEach((f) => { f.cam = ''; }); if (k === 'paso') l.forEach((f) => { f.entra = ''; }); const r = $('.repe'); r.textContent = repe(); r.hidden = !repe(); const m = document.querySelectorAll('.op')[ed.sel]; m.querySelector('.sv').textContent = detalle(o); if (!o.nombre) m.querySelector('b').textContent = nombreOp(o); minis(1200, true); muestra(); }
  b.parentElement.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', y === b));
});
document.addEventListener('input', (ev) => {
  const t = ev.target; if (!ed || !t.closest?.('#editor') || t.type === 'file') return; const o = act(), d = t.dataset;
  if (t.id === 'ed-t') { para(); tVista = t.value / 1000 * total(o); return muestra(); }
  if (d.t1) { o.g.esc[d.t1].texto = t.value; para(); irA(+d.t1); return muestra(); }
  if (d.ver) { Object.assign(o.g.esc[d.ver], { ver: t.value, fx: undefined, fy: undefined }); para(); irA(+d.ver); return muestra(); }
  if (d.ini || d.dura) { const f = o.g.esc[d.ini || d.dura], v = parseFloat(t.value); if (!Number.isFinite(v)) return; if (d.ini) f.ini = Math.min(Math.max(0, v), f.m.dura - .5); else f.dura = Math.max(.5, v); para(); irA(+(d.ini || d.dura)); return muestra(); }
  if (d.md) { ed.ops[d.md].marca.dia = t.value; return; } if (d.mh) { ed.ops[d.mh].marca.hora = +t.value; return; }
  const k = d.k; if (!k) return; const v = t.type === 'checkbox' ? t.checked : k === 'hora' ? +t.value : t.value;
  if (k === 'texto' || k === 'cierre') o.g[k] = v; else if (k === 'color') o.color = v; else ed[k] = v;
  if (k === 'cuenta') { ed.ops = ed.ops.filter((q) => !fija(q)); ed.sel = 0; propon(); return repinta(); } if (k === 'cierre') { para(); irA(o.g.esc.length); } if (['cierre', 'color', 'sonido'].includes(k)) muestra();
});
document.addEventListener('change', async (ev) => {
  const t = ev.target; if (t.dataset?.sube !== 'medios' || haciendo) return; const l = [...t.files]; t.value = ''; if (!l.length) return; const yo = ed, hueco = MAX_F - ed.medios.length; let mal = l.length > hueco ? `Como máximo ${MAX_F}.` : ''; haciendo = true; para(); $('#editor').inert = true;
  const hechos = []; for (const [i, a] of l.slice(0, hueco).entries()) { const q = $('#lee-aviso'); if (q) q.textContent = `Abriendo ${i + 1} de ${Math.min(l.length, hueco)}…`; try { hechos.push(await leeMedio(a)); } catch (x) { mal = x.message === 'grande' ? 'Ese vídeo pasa de 200 MB. Córtalo antes en el móvil.' : `No se puede abrir «${a.name}». Prueba con ${a.type.startsWith('video/') ? 'un MP4' : 'un JPG'}.`; } }
  haciendo = false; if (ed !== yo) return; const solo = !yo.medios.length && hechos.length === 1; yo.medios.push(...hechos); for (const g of guiones()) g.esc.push(...hechos.flatMap((m) => planos(m, solo))); propon(); if (vista === 'crear') repinta(); if (mal) toast(mal);
});
