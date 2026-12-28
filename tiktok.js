'use strict';
// TikTok en Mis redes: conectar Buffer, nombre y datos de cada cuenta, y conectar la IA. Se carga antes que app.js y usa sus funciones.
const API_IA = 'https://platform.claude.com/settings/keys', KI = 'mis-redes-ia', IAS = { claude: ['Claude', 'De Anthropic. Unos 5 a 15 céntimos de dólar cada vez.'], chatgpt: ['ChatGPT', 'De OpenAI. Unos 3 a 8 céntimos de dólar cada vez.'], gemini: ['Gemini', 'De Google. Unos 5 a 15 céntimos de dólar cada vez.'] };
const API_BUFFER = 'https://publish.buffer.com/settings/api', BUFFER = 'https://publish.buffer.com/';
const pideT = (cuerpo) => pide(centro(), '', cuerpo, 'tiktok');
const NOT = { clave_mala: 'Buffer no acepta esa clave. Cópiala entera o crea otra.', buffer: 'Buffer no responde bien. Prueba dentro de un rato.', cambio: 'Esta cuenta ha cambiado. Pulsa Actualizar.', ia_clave: 'La conexión con la IA ya no vale. Conéctala otra vez.', ia_entrar: 'No se ha podido conectar. Inicia sesión otra vez.', ia_falta: 'Primero conecta una IA.', ia_saldo: 'Tu cuenta de IA no tiene saldo. Añádelo en su web y prueba otra vez.', ia_espera: 'La IA tiene mucho trabajo. Prueba en un minuto.', ia_tope: 'Has llegado al límite de 40 usos de IA en un día. Mañana podrás seguir.', ia_fallo: 'La IA no ha podido hacerlo esta vez. Prueba otra vez.', sin_datos: 'La IA necesita saber algo de tu negocio.' };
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
    if (form.classList.contains('tk-ia')) { datos[centro().id].ia = (await pideT({ accion: 'ia_clave', clave: d.get('clave').trim() })).ia; form.reset(); $('#alta').close(); if (typeof repinta === 'function' && $('#editor')) repinta(); return toast('IA conectada. Ya puedes usarla en Crear.'); }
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
const filaIA = () => (centro() ? `<article class="cuenta ia-fila"><div class="ini" style="background:#3b2f63">IA</div><div><h2>IA para crear vídeos</h2><p class="sv">${iaDe() ? `Usas ${IAS[iaDe().ia][0]}.` : 'Sin conectar. Elige entre Claude, ChatGPT y Gemini.'}</p></div><button class="bot" data-a="alta-ia">${iaDe() ? 'Cambiar' : 'Conectar'}</button></article>` : '');
function altaIA() {
  const u = iaDe(), or = u?.via === 'openrouter';
  caja(`<p>${or ? 'Toca la que quieras usar. Puedes cambiar siempre.' : 'Elige una e inicia sesión. No hay que copiar ninguna clave.'}</p><div class="ias">${Object.entries(IAS).map(([k, [n, t]]) => `<button class="ia-op" data-a="${or ? 'ia-elige' : 'ia-entra'}" data-x="${k}" aria-pressed="${u?.ia === k}"><b>${n}${u?.ia === k ? ' <span class="sello bien">En uso</span>' : ''}</b><span class="sv">${t}</span></button>`).join('')}</div>
${or ? '<div class="acc"><a class="bot" href="https://openrouter.ai/settings/credits" target="_blank" rel="noopener noreferrer">Ver o añadir saldo</a><button class="bot" data-a="ia-salir">Desconectar</button></div>' : '<p class="sv">Se entra con <b>OpenRouter</b>, una web que reúne las tres: puedes usar tu cuenta de Google. Le pones saldo una vez y te propondrá un tope de 5 dólares. Tus planes de Claude o ChatGPT no sirven aquí: esas empresas no lo permiten en una app como esta.</p>'}<p class="sv">La IA recibe copias pequeñas de tus fotos. Nunca publica sola.</p>
${or ? '' : `<details><summary>Ya tengo una clave de Anthropic</summary><form class="tk-ia dentro0"><p class="sv">Solo sirve para Claude. <a href="${API_IA}" target="_blank" rel="noopener noreferrer">Ir a las claves</a></p><label>Pega aquí la clave<input type="password" name="clave" autocomplete="off" required minlength="20" maxlength="320" placeholder="sk-ant-…"></label><button class="bot p">Conectar con la clave</button>${u ? '<button type="button" class="bot" data-a="ia-salir">Desconectar</button>' : ''}</form></details>`}`, 'Elige tu IA');
}
// Inicio de sesión en OpenRouter (PKCE). La clave la recoge el servidor: aquí nunca se ve
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function aIA(b) {
  b.disabled = true;
  try {
    const verificador = b64u(crypto.getRandomValues(new Uint8Array(48))), estado = `ia.${b64u(crypto.getRandomValues(new Uint8Array(18)))}`; await guardaEd();
    sessionStorage.setItem(KI, JSON.stringify({ verificador, estado, ia: b.dataset.x }));
    location.href = `https://openrouter.ai/auth?${new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))), code_challenge_method: 'S256', key_label: 'Mis redes', limit: '5', state: estado })}`;
  } catch { b.disabled = false; sessionStorage.removeItem(KI); toast('No se ha podido abrir el inicio de sesión. Prueba otra vez.'); }
}
async function vueltaIA(v) {
  let k = {}; try { k = JSON.parse(sessionStorage.getItem(KI)) || {}; } catch { /* nada guardado */ } sessionStorage.removeItem(KI); vista = 'crear'; await traeEd(); pinta();
  if (v.no || !v.codigo || v.estado !== k.estado) return toast('No se ha conectado la IA. Puedes intentarlo otra vez.');
  try { datos[centro().id].ia = (await pideT({ accion: 'ia_entrar', codigo: v.codigo, verificador: k.verificador, ia: k.ia })).ia; pinta(); toast(`${IAS[k.ia][0]} conectado. Ya puedes usarlo en Crear.`); } catch (x) { malT(x, 'No se ha podido conectar. Prueba otra vez.'); }
}
async function eligeIA(b) { b.disabled = true; try { datos[centro().id].ia = (await pideT({ accion: 'ia_elegir', ia: b.dataset.x })).ia; listo(`Ahora usas ${IAS[b.dataset.x][0]}.`); } catch (x) { b.disabled = false; malT(x, 'No se ha podido cambiar. Prueba otra vez.'); } }
async function salirIA(b) { b.disabled = true; try { await pideT({ accion: 'ia_salir' }); datos[centro().id].ia = null; listo('IA desconectada.'); } catch (x) { b.disabled = false; malT(x, 'No se ha podido desconectar. Prueba otra vez.'); } }
const altaDatos = (c) => caja(`<form class="tk-datos dentro0" data-id="${c.tt}"><label>¿Qué puede decir la IA de ${e(c.corto)}?<textarea name="datos" rows="12" maxlength="4000" placeholder="Qué haces y dónde. Precios con sus condiciones. Horario. Cómo se reserva o se compra. Tono y tipo de español. Lo que nunca debe decir.">${e(c.datos || '')}</textarea></label><p class="sv">Solo usará lo que pongas aquí. Si cambia un precio, cámbialo también aquí.</p><button class="bot p">Guardar</button></form>`, 'Datos para la IA');
document.addEventListener('submit', (ev) => { if (/\btk-/.test(ev.target.className)) { ev.preventDefault(); ev.stopImmediatePropagation(); enviaTiktok(ev.target); } }, true);
const filaCuenta = (c) => { const d = datos[c.id] || {}, l = d.publicaciones || [], n = l.filter((p) => p.estado === 'approved').length, mal = d.avisos?.length;
  return `<article class="cuenta"><div class="ini" style="background:#111">TT</div><div><h2>${e(c.corto)}</h2><p class="sv">TikTok, @${e(c.usuario)}. ${n ? `${n} ${n === 1 ? 'aprobada' : 'aprobadas'}.` : 'Nada programado.'}</p></div><span class="estado ${mal ? 'draft' : 'approved'}">${mal ? 'Revisar' : 'Conectada'}</span><div class="acc quita"><button class="bot p" data-a="crear" data-c="${c.id}">Crear vídeo</button><button class="bot" data-a="renombrar" data-c="${c.id}">Nombre</button><button class="bot" data-a="datos-ia" data-c="${c.id}">Datos</button><button class="bot" data-a="quitar" data-c="${c.id}">Quitar</button></div></article>`; };
