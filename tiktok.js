'use strict';
// TikTok en Mis redes: conectar Buffer, nombre y datos de cada cuenta, y conectar la IA. Se carga antes que app.js y usa sus funciones.
const TAREAS_CLAUDE = 'https://claude.ai/code/routines', WEBS = { chatgpt: ['ChatGPT', 'https://chatgpt.com/'], gemini: ['Gemini', 'https://gemini.google.com/app'] };
const API_BUFFER = 'https://publish.buffer.com/settings/api', BUFFER = 'https://publish.buffer.com/';
const pideT = (cuerpo) => pide(centro(), '', cuerpo, 'tiktok');
const NOT = { clave_mala: 'Buffer no acepta esa clave. Cópiala entera o crea otra.', buffer: 'Buffer no responde bien. Prueba dentro de un rato.', cambio: 'Esta cuenta ha cambiado. Pulsa Actualizar.', ia_clave: 'Claude no acepta ese token. Genera otro y pégalo entero.', ia_url: 'Falta la dirección de la tarea. Cópiala también: lleva «trig_».', ia_tarea: 'La tarea de Claude está pausada o ya no existe. Ábrela en Claude y actívala.', ia_falta: 'Primero conecta Claude.', ia_pegado: 'No encuentro los vídeos en ese texto. Copia la respuesta entera y pégala otra vez.', ia_saldo: 'Tu cuenta de Anthropic no tiene saldo.', ia_espera: 'Claude está al límite ahora mismo. Prueba dentro de un rato.', ia_tope: 'Has llegado al límite de 40 usos de IA en un día. Mañana podrás seguir.', ia_fallo: 'La IA no ha podido hacerlo esta vez. Prueba otra vez.', buzzy_precio: 'El precio de Buzzy ha cambiado. Actualiza la app para verlo. No se ha gastado nada.', buzzy_tope: 'Has llegado al límite de 10 clips de Buzzy en un día. Mañana podrás seguir. No se ha gastado nada.', buzzy_repetido: 'Ese clip ya estaba enviado. Mira en «Mis clips».', buzzy_foto: 'La foto no ha llegado bien. Prueba otra vez. No se ha gastado nada.', sin_datos: 'La IA necesita saber algo de tu negocio.' };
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
    if (form.classList.contains('tk-ia')) { datos[centro().id].ia = (await pideT({ accion: 'ia_clave', tarea: d.get('tarea'), clave: d.get('clave').trim() })).ia; form.reset(); return listo('Claude conectado con tu plan. Ya puedes usarlo en Crear.'); }
    if (form.classList.contains('tk-pega')) { const x = await pide(cta(ed.cuenta), '', { accion: 'ia_pegar', cuantos: +form.dataset.n, texto: d.get('texto') }); $('#alta').close(); return ponIA(x.propuestas, enviados); }
    if (form.classList.contains('tk-datos')) { const c = cta(`tt-${form.dataset.id}`), x = (await pideT({ accion: 'datos', cuenta: c.tt, datos: d.get('datos') })).datos; datos[centro().id].tiktok.find((o) => o.id === c.tt).datos = x; $('#alta').close(); return toast('Datos guardados. La IA solo dirá lo que has puesto ahí.'); }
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
const iaDe = () => datos[centro()?.id]?.ia, listo = (t) => { $('#alta').close(); if (typeof ed !== 'undefined' && ed && $('#editor')) repinta(); else pinta(); toast(t); };
const filaIA = () => (centro() ? `<article class="cuenta ia-fila"><div class="ini" style="background:#3b2f63">IA</div><div><h2>Claude para crear vídeos</h2><p class="sv">${iaDe() ? 'Conectado con tu plan.' : 'Sin conectar. ChatGPT y Gemini se usan desde Crear, sin conectar nada.'}</p></div><button class="bot" data-a="${iaDe() ? 'ia-salir' : 'alta-ia'}">${iaDe() ? 'Desconectar' : 'Conectar'}</button></article>` : '');
const altaIA = () => caja(`<p>Usa <b>el plan de Claude que ya pagas</b>. No hay que poner saldo. Se hace una sola vez.</p><ol class="pasos">
<li>Abre la tarea <b>«Mis redes: crear vídeos con Claude»</b> y pulsa <b>Editar</b>.<br><a class="bot p" href="${TAREAS_CLAUDE}" target="_blank" rel="noopener noreferrer">Abrir mis tareas de Claude</a></li>
<li>En el activador, pulsa <b>+</b>, elige <b>API</b> y luego <b>Generar token</b>.</li>
<li><form class="tk-ia"><label>Pega la dirección (URL)<input name="tarea" autocomplete="off" required maxlength="300" placeholder="https://…/trig_…/fire"></label><label>Pega el token<input type="password" name="clave" autocomplete="off" required minlength="20" maxlength="320" placeholder="sk-ant-oat…"></label><p class="sv">Ese token solo sirve para lanzar esta tarea. Se guarda cifrado.</p><button class="bot p">Conectar Claude</button></form></li></ol>`, 'Conectar Claude');
async function salirIA(b) { b.disabled = true; try { await pideT({ accion: 'ia_salir' }); datos[centro().id].ia = null; listo('Claude desconectado.'); } catch (x) { b.disabled = false; malT(x, 'No se ha podido desconectar. Prueba otra vez.'); } }
const altaDatos = (c) => caja(`<form class="tk-datos dentro0" data-id="${c.tt}"><label>¿Qué puede decir la IA de ${e(c.corto)}?<textarea name="datos" rows="12" maxlength="4000" placeholder="Qué haces y dónde. Precios con sus condiciones. Horario. Cómo se reserva o se compra. Tono y tipo de español. Lo que nunca debe decir.">${e(c.datos || '')}</textarea></label><p class="sv">Solo usará lo que pongas aquí. Si cambia un precio, cámbialo también aquí.</p><button class="bot p">Guardar</button></form>`, 'Datos para la IA');
document.addEventListener('submit', (ev) => { if (/\btk-/.test(ev.target.className)) { ev.preventDefault(); ev.stopImmediatePropagation(); enviaTiktok(ev.target); } }, true);
const filaCuenta = (c) => { const d = datos[c.id] || {}, l = d.publicaciones || [], n = l.filter((p) => p.estado === 'approved').length, mal = d.avisos?.length;
  return `<article class="cuenta"><div class="ini" style="background:#111">TT</div><div><h2>${e(c.corto)}</h2><p class="sv">TikTok, @${e(c.usuario)}. ${n ? `${n} ${n === 1 ? 'aprobada' : 'aprobadas'}.` : 'Nada programado.'}</p></div><span class="estado ${mal ? 'draft' : 'approved'}">${mal ? 'Revisar' : 'Conectada'}</span><div class="acc quita"><button class="bot p" data-a="crear" data-c="${c.id}">Crear vídeo</button><button class="bot" data-a="renombrar" data-c="${c.id}">Nombre</button><button class="bot" data-a="datos-ia" data-c="${c.id}">Datos</button><button class="bot" data-a="quitar" data-c="${c.id}">Quitar</button></div></article>`; };
