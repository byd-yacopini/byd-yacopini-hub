// Abrir la app es empezar por el inicio (29/10, Lucía: "quiero que todos
// cuando ingresen a la app los dirija a la primera parte"). El celular reabre
// la última pantalla tal como quedó, y index.html recordaba la vista, la
// solapa y el scroll: eso cuenta como abrir la app y arranca de cero, en
// index.html y arriba. Moverse adentro (otra página del sitio, atrás,
// recargar) no: ahí sigue volviendo a la misma solapa (01/10).
//
// Es abrir la app: llegar sin venir de una página del sitio (el ícono, un
// link de WhatsApp), o volver después de 15 minutos sin usarla, también si
// quedó abierta en segundo plano. La misma regla, con tests, está en
// src/lib/apertura.ts del Portal; las dos comparten 'bydUltimaVez'.
(function () {
  var ULTIMA = 'bydUltimaVez'
  var DESDE_CERO = 'bydDesdeCero'
  var PAUSA = 15 * 60 * 1000
  var RECUERDOS = ['bydMainView', 'bydSubTab', 'bydScroll', 'bydRastro']
  var ABIERTAS = /\/(fichas_tecnicas|calculadora_carga|ranking_vendedores|tablero_control)\.html$/

  var ruta = location.pathname
  if (ruta.indexOf('/portal/') !== -1) return // el Portal tiene su propia copia
  try { if (window.top !== window) return } catch (e) { return } // en un marco manda la de afuera
  var inicio = ruta.replace(/[^/]*$/, '') + 'index.html'
  var esInicio = /\/(index\.html)?$/.test(ruta)

  function ultimaVez() { try { return Number(localStorage.getItem(ULTIMA)) || 0 } catch (e) { return 0 } }
  function anotar() { try { localStorage.setItem(ULTIMA, String(Date.now())) } catch (e) {} }
  function hayCuenta() { try { return !!localStorage.getItem('sb-mgicnwnvtfkrxmkmewnt-auth-token') } catch (e) { return false } }
  function irAlInicio() {
    try { sessionStorage.setItem(DESDE_CERO, '1') } catch (e) {}
    document.documentElement.style.visibility = 'hidden'
    location.replace(inicio)
  }

  var desdeCero = false
  try { desdeCero = sessionStorage.getItem(DESDE_CERO) === '1' } catch (e) {}
  var tipo = ''
  try { var nav = performance.getEntriesByType('navigation')[0]; tipo = nav ? nav.type : '' } catch (e) {}
  var desdeElSitio = document.referrer.indexOf(location.origin + '/') === 0
  // El inicio manda al vendedor y al taller a su página. Si el navegador no
  // informa de dónde vino, sin esta marca rebotarían entre las dos para siempre.
  try {
    if (sessionStorage.getItem('bydSalto') === '1') desdeElSitio = true
    sessionStorage.removeItem('bydSalto')
  } catch (e) {}
  var nueva = desdeCero || Date.now() - ultimaVez() > PAUSA ||
    (tipo !== 'back_forward' && tipo !== 'reload' && !desdeElSitio)
  anotar()

  if (nueva) {
    // Fichas y ranking se comparten con gente sin cuenta: a esos se los deja.
    if (!esInicio && !(ABIERTAS.test(ruta) && !hayCuenta())) { irAlInicio(); return }
    try {
      sessionStorage.removeItem(DESDE_CERO)
      RECUERDOS.forEach(function (k) { sessionStorage.removeItem(k) })
    } catch (e) {}
  }

  var oculta = 0
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') oculta = Date.now()
    else if (oculta && Date.now() - oculta > PAUSA) { irAlInicio(); return }
    anotar()
  })
  window.addEventListener('pagehide', anotar)
  setInterval(function () { if (document.visibilityState === 'visible') anotar() }, 60000)
})();

// Fotos de los modelos (17/11). Fichas Técnicas con ?fotos=1 muestra sólo las
// fotos: sin las solapas Comparar y Calculadora, sin los PDF y sin los
// modelos que no tienen fotos; tocar la tapa abre la galería (visual.js mira
// la clase solo-cargas). Es la vista de la tarjeta "Fotos de Modelos" para
// todos, y la única que tiene la cuenta sólo de Cargas (Lucía: "que las demás
// cosas ni siquiera le salgan"). Va antes de pintar para que no asome nada.
var FOTOS_URL = './fichas_tecnicas.html?fotos=1'
;(function () {
  window.bydSoloFotos = function () {
    var html = document.documentElement
    if (html.classList.contains('solo-cargas')) return
    html.classList.add('solo-cargas')
    var css = document.createElement('style')
    css.textContent =
      'html.solo-cargas .tabs-switch,html.solo-cargas #view-comparar,html.solo-cargas #view-carga,' +
      'html.solo-cargas .ficha-btn.ver,html.solo-cargas .ficha-btn.compartir,html.solo-cargas .fichas-cuenta,' +
      'html.solo-cargas .ficha-card:not(.con-fotos){display:none !important}' +
      'html.solo-cargas .ficha-cover::after{content:"FOTOS" !important}'
    ;(document.head || html).appendChild(css)
    var titulos = function () {
      var h1 = document.querySelector('.title-block h1')
      var p = document.querySelector('.title-block p')
      if (h1) h1.textContent = 'Fotos de Modelos'
      if (p) p.textContent = 'Tocá un modelo para ver sus fotos y compartirlas.'
      document.title = 'Fotos de Modelos'
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', titulos)
    else titulos()
  }
  if (/\/fichas_tecnicas\.html$/.test(location.pathname) && /[?&]fotos=1/.test(location.search)) window.bydSoloFotos()

  // La tarjeta "Fotos de Modelos", al lado de la de Fichas en las Herramientas
  // del inicio y de los paneles de ventas y del jefe (los paneles son de
  // Nicolás y los regenera el sync: se agrega desde acá).
  function tarjeta() {
    var fichas = document.querySelector('a.card[href="./fichas_tecnicas.html"]')
    if (!fichas || document.querySelector('a.card[href="' + FOTOS_URL + '"]')) return
    var a = fichas.cloneNode(true)
    a.setAttribute('href', FOTOS_URL)
    var t = a.querySelector('.t'), d = a.querySelector('.d'), icono = a.querySelector('.icon')
    if (t) t.textContent = 'Fotos de Modelos'
    if (d) d.textContent = 'Fotos de cada color, interior y baúl para compartir'
    if (icono) {
      icono.className = 'icon'
      icono.style.background = 'linear-gradient(135deg,#7B5CF0,#5338C4)'
      icono.innerHTML = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="15" rx="3" stroke="#fff" stroke-width="2"/><circle cx="9" cy="11" r="2" stroke="#fff" stroke-width="2"/><path d="M21 17l-5-5-9 8" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>'
    }
    fichas.parentNode.insertBefore(a, fichas.nextSibling)
  }
  if (/\/(index\.html|panel_ventas\.html|panel_jefe\.html)?$/.test(location.pathname)) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tarjeta)
    else tarjeta()
  }
})();

// Quién entró. Va en este archivo porque es el único que carga cada página del
// hub en el <head>, antes de pintar, incluidas las que regenera la
// sincronización (a esas se lo agrega sw.js).
//
// Se entra en index.html: cada uno con su cuenta (mail + código), y el gerente
// también con la clave de gerencia sola, que cuenta como Gerencia sin cuenta.
// Ahí se guarda en esta pestaña quién es y qué le toca ('bydAcceso'), y de eso salen
// las marcas viejas que leen las páginas de Nicolás (bydGateOk, bydVendorOk,
// bydVendorNombre, bydJefeOk). Acá, en cada página:
//
//   - Si la marca de la pestaña no es de la cuenta guardada en el teléfono
//     (o es de la clave de gerencia pero apareció una cuenta), se borran las
//     marcas y se manda a index.html, que vuelve a reconocer a la persona.
//   - Si coincide, se vuelven a escribir las marcas desde 'bydAcceso'. Así una
//     marca puesta a mano (por ejemplo, con la clave general que todavía piden
//     algunas páginas) no sobrevive al cambio de página.
//
// Esto ordena quién es quién en pantalla; los datos los sigue cuidando el
// permiso por fila de la base.
(function () {
  var URL_BASE = 'https://mgicnwnvtfkrxmkmewnt.supabase.co'
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1naWNud252dGZrcnhta21ld250Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk1Nzk5MDIsImV4cCI6MjEwNTE1NTkwMn0.GLWN_wI6Q_6Qu1EGi02oPNrL9wgTj-zbGsJCoIE-HQE'
  var CLAVE_CUENTA = 'sb-mgicnwnvtfkrxmkmewnt-auth-token' // la misma que usa el Portal
  var MARCAS = ['bydGateOk', 'bydVendorOk', 'bydVendorNombre', 'bydJefeOk']
  // Páginas que nunca pidieron nada para entrar: siguen abiertas.
  var ABIERTAS = /\/(fichas_tecnicas|calculadora_carga|ranking_vendedores|tablero_control)\.html$/
  // Lo único del hub que abre la cuenta sólo de Cargas (0063): Fichas, y ahí
  // nada más que las fotos (ver soloFotos más abajo).
  var SOLO_CARGAS_PUEDE = /\/fichas_tecnicas\.html$/

  var ruta = location.pathname
  if (ruta.indexOf('/portal/') !== -1) return // el Portal tiene su propio ingreso
  var carpeta = ruta.replace(/[^/]*$/, '')
  var esPuerta = /\/(index\.html)?$/.test(ruta)

  // Lucía, 06/11: Horas Extras no se usa por ahora. Se esconde la tarjeta en
  // todas las páginas; la herramienta y sus datos quedan como estaban.
  var sinHoras = document.createElement('style')
  sinHoras.textContent = 'a[href*="horas_extras.html"]{display:none!important}'
  ;(document.head || document.documentElement).appendChild(sinHoras)

  function cuentaGuardada() {
    try {
      var s = JSON.parse(localStorage.getItem(CLAVE_CUENTA) || 'null')
      if (s && s.user && s.user.id) return { id: s.user.id, token: s.access_token }
    } catch (e) {}
    return null
  }
  function leerAcceso() {
    try { return JSON.parse(sessionStorage.getItem('bydAcceso') || 'null') } catch (e) { return null }
  }
  function limpiar() {
    try {
      sessionStorage.removeItem('bydAcceso')
      MARCAS.forEach(function (m) { sessionStorage.removeItem(m) })
    } catch (e) {}
  }
  // { uid, tipo: 'gerencia' | 'administracion' | 'vendedor' | 'jefe' | 'postventa' | 'taller', nombre, clave? }
  function marcar(acceso) {
    limpiar()
    try {
      sessionStorage.setItem('bydAcceso', JSON.stringify(acceso))
      if (acceso.tipo === 'gerencia') sessionStorage.setItem('bydGateOk', '1')
      else {
        sessionStorage.setItem('bydVendorOk', '1')
        sessionStorage.setItem('bydVendorNombre', acceso.nombre)
        if (acceso.tipo === 'jefe') sessionStorage.setItem('bydJefeOk', '1')
      }
    } catch (e) {}
    // Al abrir la app de cero, el inicio reconoce la cuenta (o la clave)
    // después de que corrió este archivo, y se queda en la misma página: el
    // cronograma se suma acá. Al vendedor y al jefe no les hace falta: los
    // manda a su panel, que vuelve a cargar todo.
    if (veCronogramaEnInicio(acceso) && /\/(index\.html)?$/.test(ruta)) {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sumarAlInicio)
      else sumarAlInicio()
    }
  }
  // Siempre al inicio, la página de Nicolás: desde el 29/10 (Lucía) no se
  // vuelve a la página que se había abierto.
  function irAEntrar() {
    var destino = carpeta + 'index.html'
    // Adentro de un marco (la solapa Calidad) se manda la página de afuera.
    var ventana = window
    try { if (window.top.location.origin === location.origin) ventana = window.top } catch (e) {}
    ventana.location.replace(destino)
  }
  // Cierra la cuenta en este teléfono, no sólo en la pestaña: si no, el que
  // agarra el teléfono después entra con la cuenta del anterior.
  function olvidarCuenta(fin) {
    var cuenta = cuentaGuardada()
    try { localStorage.removeItem(CLAVE_CUENTA) } catch (e) {}
    if (!cuenta || !cuenta.token) { fin(); return }
    var listo = false
    var terminar = function () { if (!listo) { listo = true; fin() } }
    setTimeout(terminar, 2500) // sin conexión no se queda colgado
    fetch(URL_BASE + '/auth/v1/logout?scope=local', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + cuenta.token },
    }).then(terminar, terminar)
  }
  function salir() {
    limpiar()
    olvidarCuenta(function () { irAEntrar() })
  }
  // Lucía, 06/11: el vendedor ve sólo lo suyo. El inicio tiene el Tablero del
  // gerente, así que va siempre a panel_ventas.html, que ya trae sus leads,
  // solicitudes y entregas, y no tiene patentamientos. La Lista de Precios de
  // Gerencia tiene el piso confidencial: el vendedor va a la suya (también si
  // llega por un enlace viejo); el jefe ya veía la de Gerencia.
  function herramientas(acceso) {
    // Lucía, 17/11 (0063): la cuenta sólo de Cargas ve Cargas (en el Portal) y
    // Fichas Técnicas, donde están las fotos de los modelos. Nada más: de
    // cualquier otra página del hub se la manda a Cargas.
    // Lucía, 18/11 (0064): la cuenta sólo de Accesorios (Rol "Visual",
    // Mauricio Caillet) ve los accesorios con sus precios, en el Portal, y
    // nada más: de cualquier página del hub va a Accesorios.
    if (acceso.tipo === 'accesorios') {
      document.documentElement.style.visibility = 'hidden'
      location.replace(carpeta + 'portal/#/accesorios')
      return
    }
    if (acceso.tipo === 'cargas') {
      if (!SOLO_CARGAS_PUEDE.test(ruta)) {
        document.documentElement.style.visibility = 'hidden'
        location.replace(carpeta + 'portal/#/cargas')
        return
      }
      soloFotos()
      return
    }
    if (acceso.tipo === 'jefe') {
      if (!/\/panel_jefe\.html$/.test(ruta)) return
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sumarAlJefe)
      else sumarAlJefe()
      return
    }
    if (veCronogramaEnInicio(acceso)) {
      if (!/\/(index\.html)?$/.test(ruta)) return
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sumarAlInicio)
      else sumarAlInicio()
      return
    }
    if (acceso.tipo !== 'vendedor') return
    if (/\/lista_precios\.html$/.test(ruta)) {
      document.documentElement.style.visibility = 'hidden'
      location.replace(carpeta + 'lista_precios_vendedores.html' + location.search)
      return
    }
    if (esPuerta) {
      document.documentElement.style.visibility = 'hidden'
      try { sessionStorage.setItem('bydSalto', '1') } catch (e) {}
      location.replace(carpeta + 'panel_ventas.html')
      return
    }
    if (!/\/panel_ventas\.html$/.test(ruta)) return
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sumarAlPanel)
    else sumarAlPanel()
  }

  function soloFotos() { if (window.bydSoloFotos) window.bydSoloFotos() }

  // Lo que el vendedor tenía en el inicio y el panel no trae. La página es de
  // Nicolás y la regenera el sync: se agrega desde acá.
  var RAYO = '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>'

  // Lucía, 02/12: "Cronograma laboral" para vendedores y jefes. Es la app de
  // turnos del equipo (gestion-de-turnos-byd, de Gonzalo Sotomayor), que ya
  // muestra a cada uno sólo lo suyo: se entra con el Gmail cargado en la ficha
  // de esa app. Se abre aparte y no dentro del hub porque el ingreso con
  // Google no anda bien adentro de otra página, sobre todo en iPhone.
  var CRONOGRAMA_URL = 'https://gestion-de-turnos-byd.web.app/'
  var CALENDARIO = '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" stroke="#fff" stroke-width="2"/>' +
    '<path d="M3.5 10h17M8 3v4M16 3v4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M8 14h2M14 14h2M8 17h2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'
  function abrirAparte(url) {
    var w = window.open(url, '_blank')
    if (w) { try { w.opener = null } catch (e) {} }
    else location.href = url // si el navegador frena la pestaña nueva
  }
  // La vista que se está mostrando (Tablero o Herramientas). El panel la
  // restaura al cargar sin pasar por el desplegable, así que la última que se
  // eligió no alcanza: el cronograma se abre aparte y la página queda a la vista.
  function vistaMostrada(sel) {
    var activa = document.querySelector('.mainview.active')
    var v = activa ? activa.id.replace(/^view-/, '') : ''
    return v && sel.querySelector('option[value="' + v + '"]') ? v : ''
  }
  // Primera tarjeta de Herramientas, para que se vea sin buscarla.
  function tarjetaCronograma(detalle) {
    var lista = document.getElementById('view-herramientas')
    var molde = lista && lista.querySelector('a.card')
    if (!molde || lista.querySelector('a.card[href="' + CRONOGRAMA_URL + '"]')) return
    var a = molde.cloneNode(true)
    // El molde puede traer cosas suyas: en el inicio es la Lista de Precios,
    // con su "Actualizado: …" (id preciosUpdated). Si la copia lo conserva,
    // el código de Nicolás pone la fecha en el cronograma, que queda primero.
    a.removeAttribute('id')
    Array.prototype.forEach.call(a.querySelectorAll('[id], .u'), function (n) { n.parentNode.removeChild(n) })
    a.setAttribute('href', CRONOGRAMA_URL)
    a.setAttribute('target', '_blank')
    a.setAttribute('rel', 'noopener')
    a.querySelector('.t').textContent = 'Cronograma laboral'
    a.querySelector('.d').textContent = detalle || 'Tus horarios de trabajo. Entrás con el Gmail de tu ficha'
    var icono = a.querySelector('.icon')
    icono.className = 'icon'
    icono.style.background = 'linear-gradient(135deg,#E8590C,#A93F06)'
    icono.innerHTML = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' + CALENDARIO + '</svg>'
    molde.parentNode.insertBefore(a, molde)
  }
  // El panel del jefe también es de Nicolás: en su desplegable y en sus
  // Herramientas sólo se suma el cronograma.
  function sumarAlJefe() { sumarCronograma() }

  // Lucía, 03/12: Nicolás y Lucía también llegan al cronograma, desde el
  // inicio, y ahí ven el de todo el equipo. Eso último no se decide acá: lo da
  // el dueño de la app de turnos (turnos.byd.mza@gmail.com), en su pestaña
  // Usuarios, cargando el Gmail de cada uno con el nivel "Lector completo".
  // Acá sólo se suma el acceso, y sólo para ellos dos.
  // Se los reconoce por una huella de las palabras del nombre (nombre y
  // apellido en cualquier orden), para no dejar los nombres escritos en este
  // archivo, que es público. La clave de gerencia sin cuenta es la de Nicolás.
  // A Lucía se la reconoce sólo por el nombre: su cuenta no trae el apellido
  // (captura del 03/12). Como esto mira sólo gerencia y administración, una
  // vendedora que se llame igual no entra. Gonzalo (Sotomayor, el dueño de la
  // app de turnos) también va sólo por el nombre, por lo mismo; si entra como
  // vendedor o jefe ya lo tiene en su panel.
  var CRONOGRAMA_INICIO = [['1c4zhgw', '2vwe3s'], ['2vpdp3'], ['1g3bxh7']]
  function huella(palabra) {
    var x = 5381
    for (var i = 0; i < palabra.length; i++) x = ((x * 33) ^ palabra.charCodeAt(i)) >>> 0
    return x.toString(36)
  }
  function veCronogramaEnInicio(acceso) {
    if (acceso.tipo !== 'gerencia' && acceso.tipo !== 'administracion') return false
    if (acceso.clave) return true
    var palabras = String(acceso.nombre || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().split(/[^a-z]+/).filter(Boolean).map(huella)
    return CRONOGRAMA_INICIO.some(function (persona) {
      return persona.every(function (h) { return palabras.indexOf(h) >= 0 })
    })
  }
  function sumarAlInicio() { sumarCronograma('Los horarios de todo el equipo. Entrás con tu Gmail') }

  // El cronograma en el desplegable de arriba y primero en Herramientas. Se
  // abre aparte: el desplegable vuelve a mostrar lo que se estaba viendo.
  function sumarCronograma(detalle) {
    var sel = document.getElementById('mainViewSelect')
    if (sel && !sel.querySelector('option[value="cronograma"]')) {
      var o = document.createElement('option')
      o.value = 'cronograma'
      o.textContent = 'Cronograma laboral'
      sel.appendChild(o)
      var ultima = sel.value
      sel.addEventListener('change', function (e) {
        if (sel.value !== 'cronograma') { ultima = sel.value; return }
        e.stopImmediatePropagation()
        sel.value = vistaMostrada(sel) || ultima
        abrirAparte(CRONOGRAMA_URL)
      }, true)
    }
    tarjetaCronograma(detalle)
  }

  function sumarAlPanel() {
    var destinos = { cronograma: CRONOGRAMA_URL, calidad: './calidad.html', cargas: './portal/#/cargas', accesorios: './portal/#/accesorios', fotos: FOTOS_URL }
    var nombres = { cronograma: 'Cronograma laboral', calidad: 'Mi Calidad', cargas: 'Cargas', accesorios: 'Accesorios', fotos: 'Fotos de modelos' }
    var sel = document.getElementById('mainViewSelect')
    if (sel) {
      Object.keys(destinos).forEach(function (valor) {
        var o = document.createElement('option')
        o.value = valor
        o.textContent = nombres[valor]
        sel.appendChild(o)
      })
      var ultima = sel.value
      sel.addEventListener('change', function (e) {
        if (!destinos[sel.value]) { ultima = sel.value; return }
        e.stopImmediatePropagation()
        var destino = destinos[sel.value]
        // Si vuelve atrás, que no quede elegido algo que no se está mostrando.
        sel.value = vistaMostrada(sel) || ultima
        if (destino === CRONOGRAMA_URL) abrirAparte(destino)
        else location.href = destino
      }, true)
    }
    tarjetaCronograma()
    var molde = document.querySelector('#view-herramientas a.card[href="./calidad.html"]')
    if (!molde) return
    var sumar = function (href, titulo, detalle, color, dibujo) {
      var a = molde.cloneNode(true)
      a.setAttribute('href', href)
      a.querySelector('.t').textContent = titulo
      a.querySelector('.d').textContent = detalle
      var icono = a.querySelector('.icon')
      icono.style.background = color
      icono.innerHTML = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' + dibujo + '</svg>'
      molde.parentNode.insertBefore(a, molde.nextSibling)
    }
    sumar('./portal/#/cargas', 'Cargas', 'Batería y tiempo de carga de cada auto', 'linear-gradient(135deg,#1E7F4F,#125C38)', RAYO)
  }

  window.bydAcceso = { cuenta: cuentaGuardada, leer: leerAcceso, marcar: marcar, limpiar: limpiar, salir: salir, olvidarCuenta: olvidarCuenta }

  // Los botones "Salir" de los paneles de Ventas y del Jefe sólo borraban las
  // marcas de la pestaña. Se los toma antes que su propio código.
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('#logoutBtn')
    if (!b) return
    e.preventDefault()
    e.stopImmediatePropagation()
    salir()
  }, true)

  var cuenta = cuentaGuardada()
  var acceso = leerAcceso()
  var vale = acceso && (acceso.clave ? !cuenta : cuenta && acceso.uid === cuenta.id)
  if (vale) {
    marcar(acceso)
    herramientas(acceso)
    return
  }
  limpiar()
  if (esPuerta || ABIERTAS.test(ruta)) return
  // Se tapa la página mientras se va, para que no asome su puerta vieja.
  document.documentElement.style.visibility = 'hidden'
  irAEntrar()
})();

// Modo claro u oscuro para las páginas del hub.
//
// Cada página lo carga en el <head>, justo después de estilo.css, sin defer:
// así el tema se aplica antes de pintar y quien eligió el oscuro no ve un
// relámpago blanco al abrir cada pantalla.
//
// Las páginas tienen cientos de colores escritos a mano, uno por uno. En vez
// de reescribirlos todos, el modo oscuro invierte la página entera y gira el
// tono media vuelta: el blanco pasa a gris muy oscuro, el texto negro a claro,
// y el azul, el verde y el rojo siguen siendo azul, verde y rojo. Las fotos y
// la franja negra del logo se vuelven a invertir para que queden como son.
//
// La preferencia se comparte con el Portal de Calidad, que vive en el mismo
// dominio y lee la misma clave: cambiarlo en una app lo cambia en la otra.
(function () {
  var CLAVE = 'byd-tema'
  var raiz = document.documentElement

  // Sin zoom al tocar. En el iPhone, tocar un campo con letra de menos de
  // 16px agranda la página sola y queda corrida; el doble toque rápido hace lo
  // mismo. Se fija la escala en 1 y se apaga el zoom por doble toque. Pellizcar
  // para agrandar sigue andando en el iPhone.
  try {
    var vp = document.querySelector('meta[name="viewport"]')
    if (!vp) {
      vp = document.createElement('meta')
      vp.name = 'viewport'
      vp.content = 'width=device-width, initial-scale=1'
      document.head.appendChild(vp)
    }
    if (!/maximum-scale/.test(vp.content)) vp.content += ', maximum-scale=1'
  } catch (e) {}

  function leer() {
    try { return localStorage.getItem(CLAVE) === 'oscuro' ? 'oscuro' : 'claro' } catch (e) { return 'claro' }
  }
  function aplicar(tema) {
    if (tema === 'oscuro') raiz.setAttribute('data-tema', 'oscuro')
    else raiz.removeAttribute('data-tema')
    var b = document.getElementById('bydBotonTema')
    if (b) pintarBoton(b, tema)
  }

  // Lo que se vuelve a invertir para que quede como es: fotos, marcos, la
  // franja negra del logo y el selector que va sobre ella. La clase
  // .oscuro-fijo la usa la puerta de entrada, que ya es oscura; .tema-conserva
  // la pone el script de abajo en botones y etiquetas de color.
  var CONSERVA = [
    'img', 'video', 'picture', 'canvas', 'iframe', '[style*="url("]',
    '.topbar', '.app-topbar', '.header-calc', '.main-select-wrap', '.main-select-wrap ~ .tabs',
    '.oscuro-fijo', '.tema-conserva',
  ]
  var CONSERVA_SEL = CONSERVA.join(',')
  var enOscuro = function (lista) {
    return lista.map(function (x) { return 'html[data-tema="oscuro"] ' + x }).join(',')
  }
  // Adentro de algo que ya se volvió a invertir, no se invierte de nuevo.
  var anidados = []
  CONSERVA.forEach(function (p) { CONSERVA.forEach(function (h) { anidados.push(p + ' ' + h) }) })

  var estilo = document.createElement('style')
  estilo.textContent =
    'html{touch-action:manipulation;-webkit-text-size-adjust:100%}' +
    '@media screen{' +
    // Se invierte al 90% y no al 100%: el negro puro sobre blanco puro, dado
    // vuelta, encandila.
    // El alto automático hace que el oscurecido cubra toda la página y no sólo
    // la primera pantalla (algunas páginas fijan html a height:100%).
    'html[data-tema="oscuro"]{filter:invert(.9) hue-rotate(180deg);height:auto !important;min-height:100%}' +
    // La página y lo que queda debajo de ella van del mismo gris: si no, en
    // oscuro se ve un rectángulo más claro del alto de la pantalla.
    'html[data-tema="oscuro"],html[data-tema="oscuro"] body{background:#f6f7f9 !important}' +
    enOscuro(CONSERVA) + '{filter:invert(1) hue-rotate(180deg)}' +
    enOscuro(anidados) + '{filter:none}' +
    '#bydBotonTema{position:fixed;right:14px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:999997;' +
    'width:40px;height:40px;border-radius:50%;border:1px solid #e3e6ea;background:#fff;color:#5c6167;' +
    'display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;opacity:.8;' +
    'box-shadow:0 2px 8px rgba(27,28,30,.10);transition:opacity .15s}' +
    '#bydBotonTema:hover,#bydBotonTema:focus-visible{opacity:1}' +
    '#bydBotonTema svg{width:18px;height:18px}' +
    '}' +
    '@media print{#bydBotonTema{display:none}}'
  document.head.appendChild(estilo)

  aplicar(leer())

  // Botones, pastillas y etiquetas con fondo de color (el azul de "Aplicar", el
  // verde de un "Cumple", los íconos con degradé de las tarjetas): dados vuelta
  // quedan desteñidos y con el texto oscuro. Se los deja con su color de
  // siempre, que sobre fondo oscuro se lee bien. Blancos, grises y fondos
  // pastel sí se invierten: son los que hacen que la página sea oscura.
  function colorFuerte(r, g, b) {
    r /= 255; g /= 255; b /= 255
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
    if (max === min) return false
    var sat = (max - min) / (1 - Math.abs(2 * l - 1))
    return sat > 0.4 && l > 0.2 && l < 0.72
  }
  var RGB = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/g
  function hayColorFuerte(texto) {
    var m
    RGB.lastIndex = 0
    while ((m = RGB.exec(texto))) {
      if (m[4] !== undefined && +m[4] < 0.6) continue
      if (colorFuerte(+m[1], +m[2], +m[3])) return true
    }
    return false
  }
  // Un degradé cuenta sólo si es de color (los íconos de las tarjetas): los
  // botones blancos con un degradé apenas gris se invierten como el resto.
  function esAcento(el) {
    var cs = getComputedStyle(el)
    if (cs.backgroundImage && cs.backgroundImage.indexOf('gradient') !== -1 && hayColorFuerte(cs.backgroundImage)) return true
    return hayColorFuerte(cs.backgroundColor)
  }
  function marcar(raizEl) {
    if (!raizEl || raizEl.nodeType !== 1) return
    var lista = [raizEl].concat(Array.prototype.slice.call(raizEl.getElementsByTagName('*')))
    for (var i = 0; i < lista.length; i++) {
      var el = lista[i]
      if (el.id === 'bydBotonTema' || el instanceof SVGElement) continue
      if (el.parentElement && el.parentElement.closest(CONSERVA_SEL)) continue
      // Volver a poner la clase cuenta como cambio y se llamaba a sí mismo sin parar.
      if (!el.classList.contains('tema-conserva') && esAcento(el)) el.classList.add('tema-conserva')
    }
  }
  // Las páginas arman casi todo después de cargar (tarjetas, listas, gráficos),
  // así que se mira también lo que va apareciendo, de a tandas.
  var pendientes = []
  var programado = false
  function vigilar() {
    marcar(document.body)
    new MutationObserver(function (cambios) {
      cambios.forEach(function (c) {
        if (c.type === 'attributes') pendientes.push(c.target)
        else for (var i = 0; i < c.addedNodes.length; i++) pendientes.push(c.addedNodes[i])
      })
      if (programado) return
      programado = true
      requestAnimationFrame(function () {
        programado = false
        var tanda = pendientes; pendientes = []
        tanda.forEach(function (n) { if (n.isConnected) marcar(n) })
      })
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] })
  }
  if (document.body) vigilar()
  else document.addEventListener('DOMContentLoaded', vigilar)

  var LUNA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'
  var SOL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'

  function pintarBoton(b, tema) {
    var otro = tema === 'oscuro' ? 'claro' : 'oscuro'
    b.innerHTML = tema === 'oscuro' ? SOL : LUNA
    b.setAttribute('aria-label', 'Pasar a modo ' + otro)
    b.title = 'Modo ' + otro
  }

  // Si se cambia en otra pestaña, en el Portal o en la página de afuera (la
  // solapa Calidad va adentro de un marco), esta se acomoda sola.
  window.addEventListener('storage', function (e) { if (e.key === CLAVE) aplicar(leer()) })
  window.addEventListener('message', function (e) {
    if (e.origin === location.origin && e.data && e.data.tipo === 'byd-tema') aplicar(leer())
  })

  // El service worker del hub (sw.js) le agrega el botón al vuelo a las
  // páginas que regenera la sincronización. Antes sólo se instalaba al abrir
  // el Tablero; los vendedores entran directo a su panel y no lo tenían.
  try {
    if ('serviceWorker' in navigator && location.pathname.indexOf('/portal/') === -1) {
      navigator.serviceWorker.register('./sw.js').catch(function () {})
    }
  } catch (e) {}

  // Los íconos de color de las fichas de números (visual.js) viajan con este
  // archivo, que ya está en todas las páginas del hub.
  var vis = document.createElement('script')
  vis.src = 'visual.js'
  document.head.appendChild(vis)

  // Vidrio en la barra, el menú, los botones principales y las ventanas.
  var vidrio = document.createElement('script')
  vidrio.src = 'vidrio.js'
  document.head.appendChild(vidrio)

  // Barras, líneas y números con movimiento, y el dato exacto al pasar o tocar.
  var anim = document.createElement('script')
  anim.src = 'animaciones.js'
  document.head.appendChild(anim)

  // La solapa "Precancelación" de la Calculadora de Créditos: la página la regenera la sincronización.
  if (/calculadora_creditos\.html$/.test(location.pathname)) {
    var pre = document.createElement('script')
    pre.src = 'precancelacion.js'
    document.head.appendChild(pre)
  }

  // Adentro de un marco no va botón: ya lo tiene la página de afuera.
  if (window.top !== window.self) return

  // Si el ingreso de arriba ya mandó a entrar, esta página no se queda.
  if (document.documentElement.style.visibility === 'hidden') return

  // Volver adonde estaba y cerrar sesión (Lucía, 19/10).
  //
  // La flecha usaba el "atrás" del navegador, y fallaba justo en el caso más
  // común: al entrar, index.html se reemplaza por la pantalla de cada uno
  // (postventa.html, el panel de ventas), así que "atrás" no tenía a dónde ir
  // o volvía a index.html, que la mandaba de vuelta. Con una cuenta de
  // postventa no había forma de salir: ni flecha ni "Cerrar sesión".
  //
  // Ahora cada pestaña anota por qué páginas de la app pasó ('bydRastro') y
  // la flecha lleva a la anterior. Si no hay anterior, al inicio de esa
  // persona; en su propio inicio no hay flecha, hay "Cerrar sesión".
  var carpeta = location.pathname.replace(/[^/]*$/, '')
  var archivo = function (ruta) { return (ruta.split('?')[0].replace(/^.*\//, '') || 'index.html') }
  var aqui = location.pathname + location.search
  // Desde el 20/10 todos arrancan en index.html (la página del gerente),
  // menos el taller, que sólo ve los turnos.
  var INICIOS = { taller: 'postventa.html' }
  var acceso = window.bydAcceso && window.bydAcceso.leer()
  var inicio = (acceso && INICIOS[acceso.tipo]) || 'index.html'
  var enSuInicio = archivo(aqui) === inicio
  // Al taller, index.html lo manda a los turnos: no se vuelve
  // ahí. Tampoco a "index.html?volver=…", que es sólo una pasada para entrar.
  var sirve = function (ruta) {
    return ruta !== aqui && ruta.indexOf('volver=') === -1 &&
      (inicio === 'index.html' || archivo(ruta) !== 'index.html')
  }

  var RASTRO = 'bydRastro'
  var rastro = []
  try { rastro = JSON.parse(sessionStorage.getItem(RASTRO) || '[]') || [] } catch (e) {}
  if (rastro[rastro.length - 1] === aqui) { /* recargó la página */ }
  else if (rastro[rastro.length - 2] === aqui) rastro.pop() // volvió con el "atrás" del navegador
  else rastro.push(aqui)
  rastro = rastro.slice(-30)
  try { sessionStorage.setItem(RASTRO, JSON.stringify(rastro)) } catch (e) {}

  var anterior = -1
  for (var i = rastro.length - 2; i >= 0; i--) if (sirve(rastro[i])) { anterior = i; break }
  var destino = anterior >= 0 ? rastro[anterior] : (enSuInicio ? null : carpeta + inicio)
  // La cuenta sólo de Cargas (0063) vuelve siempre a Cargas, en el Portal.
  if (acceso && acceso.tipo === 'cargas') destino = carpeta + 'portal/#/cargas'
  if (acceso && acceso.tipo === 'accesorios') destino = carpeta + 'portal/#/accesorios'

  function flechaVolver() {
    var btn = document.getElementById('hubBackBtn')
    if (!destino) { if (btn) btn.style.display = 'none'; return }
    if (!btn) {
      btn = document.createElement('a')
      btn.id = 'hubBackBtn'
      btn.textContent = '←'
      btn.style.cssText = 'position:fixed;bottom:18px;left:18px;z-index:999999;width:44px;height:44px;border-radius:50%;' +
        'background:#0A0A0A;color:#fff;display:flex;align-items:center;justify-content:center;text-decoration:none;' +
        'font-family:Arial,sans-serif;font-size:20px;box-shadow:0 4px 14px rgba(0,0,0,0.3);'
      document.body.appendChild(btn)
    }
    btn.href = destino
    btn.setAttribute('aria-label', 'Volver adonde estabas')
    btn.title = 'Volver adonde estabas'
    // Antes que el código propio de cada página, que a veces le cambia el destino.
    btn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopImmediatePropagation()
      try { sessionStorage.setItem(RASTRO, JSON.stringify(rastro.slice(0, Math.max(anterior, 0)))) } catch (er) {}
      location.href = destino
    }, true)
  }

  // En el inicio de cada uno va "Cerrar sesión", con el nombre de la cuenta:
  // en un teléfono compartido es la forma de ver con quién se entró. Los
  // paneles de ventas y del jefe ya tienen "Salir", y index.html el suyo.
  function botonSalir() {
    if (!enSuInicio || !acceso || document.getElementById('logoutBtn') || document.getElementById('bydSalir')) return
    var b = document.createElement('button')
    b.type = 'button'
    b.id = 'bydSalirInicio'
    // En un celular angosto, sólo "Cerrar sesión": con el nombre pisaba el título.
    var primero = /@/.test(acceso.nombre || '') || window.innerWidth < 380 ? '' : String(acceso.nombre || '').trim().split(/\s+/)[0]
    b.textContent = (primero ? primero + ' · ' : '') + 'Cerrar sesión'
    b.setAttribute('aria-label', 'Cerrar sesión')
    // Debajo de las ventanas de la agenda (z-index 100000), que lo tienen que tapar.
    b.style.cssText = 'position:absolute;top:12px;right:12px;z-index:9000;max-width:60vw;overflow:hidden;' +
      'text-overflow:ellipsis;white-space:nowrap;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.35);' +
      'background:rgba(255,255,255,.08);color:#fff;font:600 13px/1 "Segoe UI",Arial,sans-serif;cursor:pointer;'
    b.addEventListener('click', function () {
      b.disabled = true
      b.textContent = 'Saliendo…'
      try { sessionStorage.removeItem(RASTRO) } catch (e) {}
      window.bydAcceso.salir()
    })
    document.body.appendChild(b)
  }
  function alCargar() { flechaVolver(); botonSalir() }
  if (document.body) alCargar()
  else document.addEventListener('DOMContentLoaded', alCargar)

  function ponerBoton() {
    if (document.getElementById('bydBotonTema')) return
    var b = document.createElement('button')
    b.type = 'button'
    b.id = 'bydBotonTema'
    pintarBoton(b, leer())
    b.addEventListener('click', function () {
      var nuevo = leer() === 'oscuro' ? 'claro' : 'oscuro'
      try { localStorage.setItem(CLAVE, nuevo) } catch (e) {}
      aplicar(nuevo)
      // El evento 'storage' no llega a los marcos de esta misma página en
      // todos los navegadores: se les avisa a mano.
      var marcos = document.getElementsByTagName('iframe')
      for (var i = 0; i < marcos.length; i++) {
        try { marcos[i].contentWindow.postMessage({ tipo: 'byd-tema' }, location.origin) } catch (e) {}
      }
    })
    document.body.appendChild(b)
  }
  if (document.body) ponerBoton()
  else document.addEventListener('DOMContentLoaded', ponerBoton)
})()

// Firma de autoría: N•Manag · Nicolás Manna. Una línea discreta al pie de cada pantalla.
// No sale en las impresiones ni dentro de marcos (iframes), para no ensuciar comprobantes ni PDF.
;(function () {
  if (window.top !== window.self) return
  function ponerFirma() {
    if (!document.body || document.getElementById('bydFirma')) return
    var estilo = document.createElement('style')
    estilo.textContent =
      '#bydFirma{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;' +
      'margin:28px auto 76px;padding:0 16px;max-width:680px;text-align:center;color:inherit;opacity:.55;' +
      'font:500 10.5px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.02em}' +
      '#bydFirma b{font:700 11px "Space Grotesk",system-ui,sans-serif;letter-spacing:.01em}' +
      '#bydFirma i{font-style:normal;color:#E0283A}' +
      '@media print{#bydFirma{display:none!important}}'
    document.head.appendChild(estilo)
    var f = document.createElement('div')
    f.id = 'bydFirma'
    f.innerHTML =
      '<svg viewBox="0 0 120 120" width="16" height="16" aria-hidden="true"><rect width="120" height="120" rx="28" fill="#111111"/>' +
      '<g fill="#FFFFFF"><rect x="28" y="34" width="13" height="56"/><polygon points="28,34 41,34 85,90 72,90"/></g>' +
      '<g fill="#E0283A"><rect x="72" y="44" width="13" height="46"/><polygon points="66,46 78.5,28 91,46"/></g></svg>' +
      '<span><b>N<i>•</i>Manag</b> · Creado por Nicolás Manna · © 2026 Todos los derechos reservados</span>'
    document.body.appendChild(f)
  }
  if (document.body) ponerFirma()
  else document.addEventListener('DOMContentLoaded', ponerFirma)
})()
