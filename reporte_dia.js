// "Compartir reporte del día" (Tablero General, index.html): arma una imagen con el logo y las ventas, entregas,
// leads web, leads presenciales y service de un día, para compartirla, copiarla o descargarla.
//
// Leads y entregas salen de los datos del Tablero (Apps Script) filtrados por fecha. Service sale de la
// agenda del taller (Supabase). Ventas se cuenta solo si el servidor manda la fecha de cada solicitud
// (campo "d" en solicitudesDetalle); si no la manda, se completa a mano.
;(function () {
  'use strict'

  var APPS_URL = 'https://script.google.com/macros/s/AKfycbzTYBoM56BBMj2B-8hUG_MIuOh7r5qG4qq2sGlTRM-y6QyFm0XHqgE6XUG5OQB022iy/exec'
  var APPS_KEY = 'i4uH92SO1sFyNYi8PJ2dsGb9LDM-Xoq3'
  var SUPA_URL = 'https://mgicnwnvtfkrxmkmewnt.supabase.co'
  var SUPA_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1naWNud252dGZrcnhta21ld250Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk1Nzk5MDIsImV4cCI6MjEwNTE1NTkwMn0.GLWN_wI6Q_6Qu1EGi02oPNrL9wgTj-zbGsJCoIE-HQE'
  var TZ = 'America/Argentina/Mendoza'
  // El logo se busca al lado de este archivo, abra la página que lo abra.
  var RUTA_LOGO = new URL('marca/byd_yacopini_negro.svg', document.currentScript.src).href

  var ORIGEN_WEB = /^(web|whatsapp|facebook)$/i
  var ORIGEN_PRESENCIAL = /^presencial$/i
  // Mismos estados que la tarjeta Post venta (postventa_tablero.js).
  var INGRESO = ['en_recepcion', 'en_proceso', 'completado', 'entregado']
  var POR_ATENDER = ['pendiente', 'confirmado', 'a_reprogramar']
  var ES_CONSULTA = /consulta|duda/i

  var CAMPOS = [
    { id: 'ventas', nombre: 'Ventas' },
    { id: 'entregas', nombre: 'Entregas' },
    { id: 'web', nombre: 'Leads web' },
    { id: 'presenciales', nombre: 'Leads presenciales' },
    { id: 'service', nombre: 'Service' },
  ]

  var dialogo = null, db = null, pedido = 0

  function $(id) { return document.getElementById(id) }

  function hoyIso() {
    var p = {}
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value })
    return p.year + '-' + p.month + '-' + p.day
  }
  function diaMes(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7) }
  function diaSiguiente(iso) {
    var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)
    return d.toISOString().slice(0, 10)
  }

  // ------------------------------------------------------------ datos
  function leerTablero(iso) {
    var anio = +iso.slice(0, 4), mes = +iso.slice(5, 7)
    var ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate()
    var url = APPS_URL + '?key=' + encodeURIComponent(APPS_KEY) +
      '&desde=' + iso.slice(0, 8) + '01&hasta=' + iso.slice(0, 8) + ultimo
    return fetch(url).then(function (r) { return r.json() }).then(function (d) {
      if (!d || d.error) throw new Error(d && d.error ? d.error : 'respuesta vacía')
      return d
    })
  }

  function contarTablero(d, iso) {
    var dm = diaMes(iso), avisos = [], v = {}
    var leads = d.leadsDetalle || [], delDia = leads.filter(function (r) { return r.d === dm })
    v.web = delDia.filter(function (r) { return ORIGEN_WEB.test(r.o || '') }).length
    v.presenciales = delDia.filter(function (r) { return ORIGEN_PRESENCIAL.test(r.o || '') }).length
    v.entregas = (d.entregasDetalle || []).filter(function (r) { return r.d === dm }).length

    var sols = d.solicitudesDetalle || []
    if (sols.every(function (r) { return r.d })) v.ventas = sols.filter(function (r) { return r.d === dm }).length
    else avisos.push('Ventas: completalo a mano (la planilla todavía no le manda a la app la fecha de cada solicitud).')

    if (!delDia.length) {
      var ultima = leads.map(function (r) { return r.d }).filter(function (x) { return x && x.slice(3) === iso.slice(5, 7) && x <= dm }).sort().pop()
      avisos.push('No hay leads con fecha ' + dm + (ultima ? ' (el último cargado es del ' + ultima + ')' : '') + '. Fijate si ya subiste el reporte.')
    }
    return { valores: v, avisos: avisos }
  }

  function leerService(iso) {
    var tipo = window.bydAcceso && window.bydAcceso.leer() && window.bydAcceso.leer().tipo
    var aMano = { valores: {}, avisos: ['Service: completalo a mano (la agenda del taller la leen Gerencia y Post venta, ingresando con su cuenta).'] }
    if ((tipo !== 'gerencia' && tipo !== 'postventa') || !window.supabase) return Promise.resolve(aMano)
    db = db || window.__pvDb || window.supabase.createClient(SUPA_URL, SUPA_ANON)
    return db.auth.getSession().then(function (r) {
      if (!(r && r.data && r.data.session)) return aMano
      return db.from('v_turnos_registro').select('vin, inicio, estado, servicio')
        .gte('inicio', iso + 'T00:00:00-03:00').lt('inicio', diaSiguiente(iso) + 'T00:00:00-03:00')
        .then(function (x) {
          if (x.error) throw x.error
          var unidades = {}, sinMarcar = 0
          ;(x.data || []).forEach(function (t) {
            if (ES_CONSULTA.test(t.servicio || '')) return
            if (INGRESO.indexOf(t.estado) >= 0) unidades[t.vin || t.inicio] = 1
            else if (POR_ATENDER.indexOf(t.estado) >= 0) sinMarcar++
          })
          return {
            valores: { service: Object.keys(unidades).length },
            avisos: sinMarcar ? ['Service: ' + sinMarcar + (sinMarcar === 1 ? ' turno del día sigue' : ' turnos del día siguen') + ' sin marcar el ingreso en la agenda y no se cuenta' + (sinMarcar === 1 ? '' : 'n') + '.'] : [],
          }
        })
    }).catch(function () { return { valores: {}, avisos: ['Service: no se pudo leer la agenda del taller, completalo a mano.'] } })
  }

  // ------------------------------------------------------------ imagen
  var ANCHO = 1080, ALTO = 1350, MARGEN = 88
  var LETRA = "Manrope, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
  var logo = new Image(), logoListo = false
  logo.onload = function () { logoListo = true; if (dialogo && dialogo.open) refrescar() }
  logo.src = RUTA_LOGO

  // La tipografía de la imagen: se pide recién al abrir. Si no llega, queda la del equipo.
  var letraPedida = false
  function pedirLetra() {
    if (letraPedida || !document.fonts) return
    letraPedida = true
    var hoja = document.createElement('link')
    hoja.rel = 'stylesheet'
    hoja.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap'
    hoja.onload = function () {
      Promise.all([400, 500, 600, 700].map(function (p) { return document.fonts.load(p + ' 40px Manrope') }))
        .then(function () { if (dialogo && dialogo.open) refrescar() }, function () {})
    }
    hoja.onerror = function () { letraPedida = false }
    document.head.appendChild(hoja)
  }

  function fechaLarga(iso) {
    var t = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
      .format(new Date(iso + 'T12:00:00Z')).replace(',', '')
    return t.charAt(0).toUpperCase() + t.slice(1)
  }

  function dibujar() {
    var lienzo = $('rdImagen'), c = lienzo.getContext('2d')
    var iso = $('rdFecha').value || hoyIso()
    var valor = function (id) { var v = $('rd_' + id).value; return v === '' ? '–' : Number(v).toLocaleString('es-AR') }
    function texto(t, x, y, tam, peso, color, alinear, espaciado) {
      c.fillStyle = color; c.textAlign = alinear || 'left'
      c.font = peso + ' ' + tam + 'px ' + LETRA
      if ('letterSpacing' in c) c.letterSpacing = (espaciado || 0) + 'px'
      c.fillText(t, x, y)
      if ('letterSpacing' in c) c.letterSpacing = '0px'
    }
    function linea(x1, y1, x2, y2) {
      c.fillStyle = 'rgba(10,10,10,.14)'
      c.fillRect(x1, y1, Math.max(2, x2 - x1), Math.max(2, y2 - y1))
    }
    function seccion(nombre, y) { texto(nombre, MARGEN, y, 24, '700', '#6B7280', 'left', 6) }

    c.textBaseline = 'alphabetic'
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, ANCHO, ALTO)

    var derecha = ANCHO - MARGEN, columna = ANCHO / 2 + 40

    if (logoListo) c.drawImage(logo, MARGEN, 86, 380, 380 * 478 / 1100)
    else texto('BYD YACOPINI', MARGEN, 180, 52, '700', '#0A0A0A')
    texto('REPORTE DIARIO', derecha, 128, 24, '700', '#6B7280', 'right', 5)
    texto(fechaLarga(iso), derecha, 180, 36, '600', '#0A0A0A', 'right')
    texto(iso.slice(0, 4), derecha, 228, 30, '400', '#6B7280', 'right')
    linea(MARGEN, 312, derecha, 312)

    seccion('COMERCIAL', 388)
    texto(valor('ventas'), MARGEN - 6, 590, 200, '600', '#0A0A0A')
    texto('Ventas', MARGEN, 652, 36, '500', '#3A3F46')
    texto(valor('entregas'), columna - 6, 590, 200, '600', '#0A0A0A')
    texto('Entregas', columna, 652, 36, '500', '#3A3F46')
    linea(ANCHO / 2, 430, ANCHO / 2, 660)
    linea(MARGEN, 722, derecha, 722)

    seccion('LEADS', 798)
    texto(valor('web'), MARGEN - 4, 936, 128, '600', '#0A0A0A')
    texto('Web', MARGEN, 994, 36, '500', '#3A3F46')
    texto(valor('presenciales'), columna - 4, 936, 128, '600', '#0A0A0A')
    texto('Presenciales', columna, 994, 36, '500', '#3A3F46')
    linea(ANCHO / 2, 838, ANCHO / 2, 1002)
    linea(MARGEN, 1064, derecha, 1064)

    seccion('POSTVENTA', 1140)
    texto('Service del día', MARGEN, 1200, 36, '500', '#3A3F46')
    texto(valor('service'), derecha, 1204, 110, '600', '#0A0A0A', 'right')

    texto('Uso interno · BYD Yacopini', ANCHO / 2, 1302, 24, '400', '#8A9099', 'center', 1)
  }

  // ------------------------------------------------------------ pantalla
  var archivo = null, version = 0

  function botones(activos) {
    ;['rdCompartir', 'rdCopiar', 'rdBajar'].forEach(function (id) { $(id).disabled = !activos })
  }
  function puedeCompartir(f) {
    try { return !!(navigator.canShare && navigator.canShare({ files: [f] })) } catch (e) { return false }
  }

  // Redibuja y deja el archivo listo: compartir tiene que salir directo del toque, sin esperas.
  function refrescar() {
    var este = ++version
    archivo = null; botones(false)
    dibujar()
    var falta = CAMPOS.some(function (c) { return $('rd_' + c.id).value === '' })
    $('rdEstado').textContent = falta ? 'Completá los casilleros vacíos para poder enviarla.' : ''
    if (falta) return
    $('rdImagen').toBlob(function (blob) {
      if (este !== version || !blob) return
      archivo = new File([blob], 'reporte-' + ($('rdFecha').value || hoyIso()) + '.png', { type: 'image/png' })
      botones(true)
    }, 'image/png')
  }

  function cargar() {
    var iso = $('rdFecha').value || hoyIso(), este = ++pedido
    CAMPOS.forEach(function (c) { var e = $('rd_' + c.id); e.value = ''; e.placeholder = '…' })
    $('rdAvisos').textContent = 'Leyendo los datos del ' + diaMes(iso) + '…'
    refrescar()
    $('rdEstado').textContent = ''
    var tablero = leerTablero(iso).then(function (d) { return contarTablero(d, iso) })
      .catch(function () { return { valores: {}, avisos: ['No se pudo leer la planilla (ventas, entregas y leads). Probá con "Volver a leer".'] } })
    Promise.all([tablero, leerService(iso)]).then(function (partes) {
      if (este !== pedido) return   // cambiaron la fecha mientras se leía
      var avisos = []
      partes.forEach(function (p) {
        Object.keys(p.valores).forEach(function (k) { $('rd_' + k).value = p.valores[k] })
        avisos = avisos.concat(p.avisos)
      })
      CAMPOS.forEach(function (c) { $('rd_' + c.id).placeholder = '' })
      $('rdAvisos').innerHTML = ''
      avisos.forEach(function (a) { var p = document.createElement('p'); p.textContent = a; $('rdAvisos').appendChild(p) })
      refrescar()
    })
  }

  function estado(t) { $('rdEstado').textContent = t }

  function crearDialogo() {
    var estilo = document.createElement('style')
    estilo.textContent =
      '#rdDialogo{border:0;border-radius:16px;padding:18px;width:min(420px,calc(100vw - 24px));box-shadow:0 18px 50px rgba(0,0,0,.28);color:#0A0A0A;background:#fff;}' +
      '#rdDialogo::backdrop{background:rgba(0,0,0,.45);}' +
      '#rdDialogo h3{margin:0 0 12px;font-size:17px;}' +
      '#rdDialogo .rd-campos{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;}' +
      '#rdDialogo label{display:flex;flex-direction:column;gap:3px;font-size:12.5px;color:#6B6B6B;min-width:0;}' +
      '#rdDialogo input{font:inherit;font-size:16px;color:#0A0A0A;border:1px solid #D5D5D5;border-radius:8px;padding:6px 8px;width:100%;box-sizing:border-box;}' +
      '#rdAvisos{font-size:12.5px;color:#8A5A00;line-height:1.45;margin:10px 0 0;}#rdAvisos p{margin:4px 0;}' +
      '#rdImagen{display:block;width:100%;height:auto;border-radius:10px;border:1px solid #E1E1E1;margin:12px 0;}' +
      '#rdDialogo .rd-botones{display:flex;flex-wrap:wrap;gap:8px;}' +
      '#rdDialogo button{font:inherit;font-size:13.5px;font-weight:600;border-radius:999px;padding:9px 16px;border:1px solid #D5D5D5;background:#fff;color:#0A0A0A;cursor:pointer;}' +
      '#rdDialogo button.principal{background:#0A0A0A;border-color:#0A0A0A;color:#fff;}' +
      '#rdDialogo button:disabled{opacity:.4;cursor:default;}' +
      '#rdEstado{font-size:12.5px;color:#6B6B6B;margin:8px 0 0;min-height:1em;}' +
      '@media print{#rdDialogo{display:none;}}'
    document.head.appendChild(estilo)

    dialogo = document.createElement('dialog')
    dialogo.id = 'rdDialogo'
    dialogo.innerHTML =
      '<h3>Reporte del día</h3>' +
      '<div class="rd-campos">' +
      '<label>Día<input type="date" id="rdFecha"></label>' +
      CAMPOS.map(function (c) { return '<label>' + c.nombre + '<input type="number" min="0" inputmode="numeric" id="rd_' + c.id + '"></label>' }).join('') +
      '</div>' +
      '<div id="rdAvisos"></div>' +
      '<canvas id="rdImagen" width="' + ANCHO + '" height="' + ALTO + '" role="img" aria-label="Imagen del reporte del día"></canvas>' +
      '<div class="rd-botones">' +
      '<button type="button" id="rdCompartir">Compartir</button>' +
      '<button type="button" id="rdCopiar">Copiar imagen</button>' +
      '<button type="button" id="rdBajar">Descargar</button>' +
      '<button type="button" id="rdLeer">Volver a leer</button>' +
      '<button type="button" id="rdCerrar">Cerrar</button>' +
      '</div><p id="rdEstado"></p>'
    document.body.appendChild(dialogo)

    // Qué botones tienen sentido en este equipo; el primero que queda es el principal.
    $('rdCompartir').hidden = !puedeCompartir(new File([new Blob()], 'a.png', { type: 'image/png' }))
    $('rdCopiar').hidden = !(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write)
    ;($('rdCompartir').hidden ? ($('rdCopiar').hidden ? $('rdBajar') : $('rdCopiar')) : $('rdCompartir')).className = 'principal'

    $('rdFecha').addEventListener('change', cargar)
    $('rdLeer').addEventListener('click', cargar)
    $('rdCerrar').addEventListener('click', function () { dialogo.close() })
    CAMPOS.forEach(function (c) { $('rd_' + c.id).addEventListener('input', refrescar) })
    $('rdCompartir').addEventListener('click', function () {
      if (!archivo) return
      navigator.share({ files: [archivo] }).catch(function (e) {
        if (!e || e.name !== 'AbortError') estado('No se pudo compartir: probá con "Copiar imagen" o "Descargar".')
      })
    })
    $('rdCopiar').addEventListener('click', function () {
      if (!archivo) return
      navigator.clipboard.write([new ClipboardItem({ 'image/png': archivo })])
        .then(function () { estado('Imagen copiada: pegala en el chat de WhatsApp (Ctrl+V).') })
        .catch(function () { estado('No se pudo copiar: usá "Descargar".') })
    })
    $('rdBajar').addEventListener('click', function () {
      if (!archivo) return
      var a = document.createElement('a')
      a.href = URL.createObjectURL(archivo); a.download = archivo.name
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(function () { URL.revokeObjectURL(a.href) }, 4000)
    })
  }

  function abrir() {
    pedirLetra()
    if (!dialogo) crearDialogo()
    $('rdFecha').max = hoyIso()
    $('rdFecha').value = hoyIso()
    dialogo.showModal()
    cargar()
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#btnReporteDia')) abrir()
  })
})()
