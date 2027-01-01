// Tablero: jerarquía visual.
//
// Primero y más grande: Solicitudes y Facturación promedio. Después: Entregas y Patentamientos.
// Detrás de "Ver más" quedan sólo los otros números sueltos (leads, test drives, stock, etc.);
// las tarjetas (Marketing, Post venta, Ranking...) siguen a la vista. Sin bordes ni líneas de más, tres tamaños de letra
// (44, 24 y 13) y rojo sólo para lo que pide una acción.
;(function () {
  'use strict'

  var vista = document.getElementById('view-tablero')
  var general = document.getElementById('tab-general')
  if (!vista || !general || general.querySelector('.td-hero')) return

  var T = '#view-tablero'
  var CSS = '@media screen{' +
    ':root{--td-xl:44px;--td-m:24px;--td-s:13px}' +
    'html body{background:#f5f6f8!important;background-image:none!important}' +

    // Tres tamaños de letra: todo en el chico, salvo los números que se marcan abajo.
    'html body .topbar *,html body .main-select,html body #subTabs button,' +
    'html body ' + T + ' *{font-size:var(--td-s)!important}' +
    'html body ' + T + ' svg text{font-size:var(--td-s)!important}' +

    // Sin bordes, sombras ni líneas; las cajas se separan con aire.
    'html body ' + T + ' .tcard,html body ' + T + ' .kpi,html body ' + T + ' .podio-card,' +
    'html body ' + T + ' .date-filter-bar,html body ' + T + ' .snapshot-banner,html body ' + T + ' .filter-select,' +
    'html body ' + T + ' select,html body ' + T + ' button,html body #subTabs button,html body .main-select' +
    '{border:0!important;box-shadow:none!important}' +
    'html body ' + T + ' .pie-legend .item,html body ' + T + ' .progress-row,html body ' + T + ' table.data-table th,' +
    'html body ' + T + ' table.data-table td,html body ' + T + ' .stock-variantes,html body ' + T + ' .mov-row{border:0!important}' +
    'html body ' + T + ' .tcard h2::before,html body ' + T + ' .kpi-ico{display:none!important}' +
    'html body ' + T + ' .tcard{padding:24px!important;margin-bottom:24px!important;border-radius:18px!important}' +
    'html body ' + T + ' .tcard h2{margin:0 0 20px!important;font-weight:700!important;letter-spacing:.06em!important}' +
    'html body ' + T + ' .kpi-grid{gap:16px!important;margin-bottom:24px!important}' +
    // El filtro en un solo renglón, para que los números queden arriba.
    'html body ' + T + ' .date-filter-bar{background:transparent!important;padding:0!important;margin-bottom:20px!important;flex-wrap:nowrap;gap:8px}' +
    'html body ' + T + ' .date-filter-bar label,html body ' + T + ' .df-note{display:none!important}' +
    'html body ' + T + ' .date-filter-bar .df-field:first-child{flex:1;min-width:0;max-width:200px}' +
    'html body ' + T + ' .date-filter-bar .df-field select{width:100%;padding:9px 28px 9px 12px!important}' +
    'html body ' + T + ' .date-filter-bar .df-btn{padding:9px 14px!important;white-space:nowrap}' +
    'html body ' + T + ' #dataBanner{margin-bottom:14px!important}' +
    'html body ' + T + ' .snapshot-banner.live{background:transparent!important;color:#6b7077!important;padding:0!important}' +
    'html body ' + T + ' .note{margin-top:14px}' +

    // Con la letra de 13 los tres del podio tienen que poder angostarse.
    'html body ' + T + ' .podio-card{min-width:0;padding-left:4px!important;padding-right:4px!important}' +
    'html body ' + T + ' .podio-nombre{overflow-wrap:anywhere;letter-spacing:0!important}' +
    // En mayúsculas "OPERACIONES" no entraba y se partía.
    'html body ' + T + ' .podio-op-label{text-transform:none!important;letter-spacing:0!important;white-space:nowrap}' +

    // Todas las fichas iguales: nada de la primera en celeste y la segunda en negro.
    'html body ' + T + ' .kpi-grid>.kpi,html body ' + T + ' .tcard .kpi{background:#fff!important;border-radius:18px!important;padding:20px!important}' +
    'html body ' + T + ' .tcard .kpi{background:#f5f6f8!important}' +
    'html body ' + T + ' .kpi .n{font-size:var(--td-m)!important;color:#15171a!important;line-height:1.15}' +
    'html body ' + T + ' .kpi .l,html body ' + T + ' .kpi .kpi-usd,html body ' + T + ' .kpi .kpi-origen{color:#6b7077!important}' +
    'html body ' + T + ' .utilidad-acumulado-val,html body ' + T + ' .podio-op{font-size:var(--td-m)!important}' +

    // Rojo sólo para lo que pide una acción: una baja contra el mes pasado no lo es.
    'html body ' + T + ' .pct-badge{background:transparent!important;padding:0!important}' +
    'html body ' + T + ' .pct-badge.down,html body ' + T + ' .pct-badge.neutral{color:#6b7077!important}' +
    'html body ' + T + ' .fila-trend.down{color:#5c6167!important}' +
    'html body ' + T + ' .progress-row .pfill.rojo{background-color:#9aa3ad!important}' +
    'html body ' + T + ' #leadsConversionOrigenList .bar-fill.rojo,html body ' + T + ' #pruebasOrigenList .bar-fill.rojo' +
    '{background-color:#9aa3ad!important}' +
    'html body ' + T + ' .td-accion{color:#c0392b!important}' +
    // Los gráficos diarios se desplazan de costado en vez de achicarse (si no, la letra queda ilegible).
    'html body ' + T + ' .chart-daily svg{flex:0 0 auto;max-width:none!important}' +

    // 1) Lo más importante.
    '.td-hero{display:grid;grid-template-columns:1fr;gap:16px;margin-bottom:28px;column-span:all}' +
    '@media (min-width:640px){.td-hero{grid-template-columns:1fr 1fr}}' +
    'html body ' + T + ' .td-hero .kpi{padding:22px 24px!important}' +
    'html body ' + T + ' .td-hero .kpi .n{font-size:var(--td-xl)!important;letter-spacing:-.02em!important;line-height:1.05}' +
    'html body ' + T + ' .td-hero .kpi .l{font-weight:700!important;margin-top:8px!important;color:#15171a!important}' +
    // 2) Lo que sigue.
    '.td-segundo{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:32px;column-span:all}' +
    // 3) El resto.
    '.td-botones{display:flex;flex-direction:column;gap:12px;margin-bottom:28px;column-span:all}' +
    'html body ' + T + ' .td-botones button{width:100%;padding:14px!important;border-radius:999px!important;font-weight:700!important;cursor:pointer;justify-content:center}' +
    'html body ' + T + ' .td-mas{background:#fff!important;color:#15171a!important}' +
    'html body ' + T + ' .utilidad-acumulado-val{white-space:nowrap}' +
    '.td-resto{display:none;column-span:all}.td-resto.abierto{display:block}' +
    // Las unidades sin cliente se abren desde su botón, dentro de Autos en trámite.
    'html body ' + T + ' #stockLlegadosLibresBlock:not(.abierto){display:none}' +
    'html body ' + T + ' #stockLlegadosLibresBlock div{border:0!important}' +
    'html body ' + T + ' .td-libres{width:100%;margin-top:16px;padding:12px!important;border-radius:999px!important;background:#f5f6f8!important;color:#15171a!important;font-weight:700!important;cursor:pointer}' +
    // Dentro de "Ver más" los números van como renglones, sin caja propia.
    'html body ' + T + ' .td-resto>.kpi-grid{grid-template-columns:1fr!important;gap:18px!important;background:#fff;border-radius:18px;padding:24px}' +
    'html body ' + T + ' .td-resto>.kpi-grid>.kpi{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;padding:0!important;background:transparent!important;transform:none!important}' +
    'html body ' + T + ' .td-resto>.kpi-grid .kpi .n{order:2;margin-left:auto;font-size:var(--td-s)!important}' +
    'html body ' + T + ' .td-resto>.kpi-grid .kpi .l{order:1;margin:0!important}' +
    'html body ' + T + ' .td-resto>.kpi-grid .kpi>:not(.n):not(.l):not(.kpi-ico){order:3;flex-basis:100%;margin:0!important;text-align:right}' +
    '@media (min-width:900px){' +
    'html body ' + T + ' .section.active{column-gap:24px}' +
    'html body ' + T + ' .td-resto>.kpi-grid{grid-template-columns:1fr 1fr!important;column-gap:48px!important}' +
    '.td-botones{flex-direction:row;justify-content:center}html body ' + T + ' .td-botones button{width:auto;min-width:240px}' +
    '}' +
    '}'

  var estilo = document.createElement('style')
  estilo.textContent = CSS
  document.head.appendChild(estilo)

  function nuevo(clase, html) {
    var d = document.createElement('div')
    d.className = clase
    if (html) d.innerHTML = html
    return d
  }
  function ficha(id) {
    var n = document.getElementById(id)
    return n && n.closest('.kpi')
  }

  var actual = document.getElementById('dfHoy')
  if (actual) { actual.textContent = 'Actual'; actual.title = 'Mes actual' }

  var hero = nuevo('td-hero')
  var segundo = nuevo('td-segundo')
  var botones = nuevo('td-botones no-print')
  var resto = nuevo('td-resto')

  var reporte = document.getElementById('btnReporteDia')
  var cajaReporte = reporte && reporte.parentNode

  ;['kpiSolicitudesTotal', 'kpiFacturacionPromedio'].forEach(function (id) { var f = ficha(id); if (f) hero.appendChild(f) })
  var entregas = ficha('kpiEntregasTotal')
  if (entregas) segundo.appendChild(entregas)
  var patentes = nuevo('kpi', '<div class="n" id="tdPatentes">–</div><div class="l">Patentamientos BYD (mes)</div><div class="kpi-usd" id="tdPatentesSub"></div>')
  segundo.appendChild(patentes)

  var mas = document.createElement('button')
  mas.type = 'button'
  mas.className = 'td-mas'
  mas.textContent = 'Ver más'
  mas.setAttribute('aria-expanded', 'false')
  botones.appendChild(mas)
  if (reporte) {
    reporte.style.cssText = 'background:#15171a;color:#fff'
    botones.appendChild(reporte)
    if (!cajaReporte.children.length) cajaReporte.remove()
  }

  // A "Ver más" van sólo los números sueltos que quedaron; las tarjetas no se esconden.
  var numeros = general.querySelector(':scope > .kpi-grid')
  var antes = general.firstChild
  ;[hero, segundo, botones, resto].forEach(function (c) { general.insertBefore(c, antes) })
  if (numeros) resto.appendChild(numeros)

  var libres = document.getElementById('stockLlegadosLibresBlock')
  if (libres) {
    var ver = document.createElement('button')
    ver.type = 'button'
    ver.className = 'td-libres no-print'
    var rotular = function () {
      var abierto = libres.classList.contains('abierto')
      var titulo = libres.querySelector('h3')
      var cuantas = titulo && (titulo.textContent.match(/\((\d+)\)/) || [])[1]
      ver.textContent = (abierto ? 'Ocultar' : 'Ver') + ' unidades sin cliente asociado' + (cuantas ? ' (' + cuantas + ')' : '')
      ver.setAttribute('aria-expanded', String(abierto))
      ver.style.display = libres.childNodes.length ? '' : 'none'
    }
    libres.parentNode.insertBefore(ver, libres)
    ver.addEventListener('click', function () { libres.classList.toggle('abierto'); rotular() })
    new MutationObserver(rotular).observe(libres, { childList: true })
    rotular()
  }

  mas.addEventListener('click', function () {
    var abierto = resto.classList.toggle('abierto')
    mas.textContent = abierto ? 'Ver menos' : 'Ver más'
    mas.setAttribute('aria-expanded', String(abierto))
    // Los gráficos que se dibujaron ocultos recién ahora conocen su ancho.
    window.dispatchEvent(new Event('resize'))
  })

  // "Sin pagar" pide una acción (BYD no las manda hasta que se paguen): en rojo si hay alguna.
  ;['kpiStockSinPagar', 'kpiStockSinPagarGen'].forEach(function (id) {
    var n = document.getElementById(id)
    if (!n) return
    var pintar = function () { n.classList.toggle('td-accion', parseInt(n.textContent, 10) > 0) }
    new MutationObserver(pintar).observe(n, { childList: true })
    pintar()
  })

  // El dato de Patentamientos sale del resumen que ya carga la pantalla de patentamiento.
  var marco = document.getElementById('marcoResumenPat')
  function leerPatentes() {
    var doc
    try { doc = marco.contentDocument } catch (e) { return }
    if (!doc) return
    var fila = doc.querySelector('#resumenTabla tr.byd')
    var titulo = doc.getElementById('resumenTitulo')
    if (!fila || fila.cells.length < 3) return
    var dato = document.getElementById('tdPatentes'), sub = document.getElementById('tdPatentesSub')
    var texto = fila.cells[1].textContent.trim()
    var detalle = (titulo ? titulo.textContent.split('·')[0].trim() + ' · ' : '') + fila.cells[2].textContent.trim() + ' del mercado'
    if (dato.textContent !== texto) dato.textContent = texto
    if (sub.textContent !== detalle) sub.textContent = detalle
  }
  function prepararMarco() {
    var doc
    try { doc = marco.contentDocument } catch (e) { return }
    if (!doc || !doc.body || !marco.getAttribute('src')) return
    if (!doc.getElementById('tdEstilo')) {
      // Adentro del recuadro, las mismas reglas: un solo tamaño chico y sin líneas.
      var s = doc.createElement('style')
      s.id = 'tdEstilo'
      s.textContent = 'body *{font-size:13px!important}table.rank th,table.rank td,.btn-mas{border:0!important;box-shadow:none!important}' +
        'html,body{background:transparent!important}table.rank td{padding-top:9px!important;padding-bottom:9px!important}' +
        '.neg{color:#6b7077!important}'
      doc.head.appendChild(s)
    }
    leerPatentes()
    new MutationObserver(leerPatentes).observe(doc.body, { childList: true, subtree: true })
  }
  if (marco) {
    marco.addEventListener('load', prepararMarco)
    prepararMarco()
  }
})()
