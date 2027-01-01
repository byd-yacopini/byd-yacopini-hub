// Estilo "Liquid Glass" (pedido de Gerencia): vidrio SÓLO en lo que flota
// (barra superior, menú, botones principales y ventanas emergentes). Tarjetas,
// tablas y números siguen sobre fondo sólido para que se lean bien.
//
// Lo carga tema.js, que está en todas las páginas del hub. Va aparte de
// estilo.css y visual.js porque esos los reescribe la sincronización.
(function () {
  if (document.getElementById('lgCss') || /[?&]embebido=1/.test(location.search)) return

  var H = 'html body '
  function junto(lista, sufijo) {
    return lista.map(function (s) { return H + s + (sufijo || '') }).join(',')
  }

  var BARRAS = ['.topbar', '.app-topbar', '.header-calc']
  var PRINCIPALES = ['.btn-primary', 'button.primary', '.df-btn-primary', '.btn-guardar', '.login button[type=submit]', '.fab', '.ficha-btn.ver', '#bydGate button[type=submit]', '.pt-btn.prim', '#rdDialogo button.principal']
  var SOLAPA_ACTIVA = ['.tabs button.active', '.tab-btn.active', '.tabs-bar button.active', '.tabbar button.active', '.lg-menu .tabs button.active']
  var VENTANAS = ['#rdDialogo', '.sheet', '.pt-modal', '.datero-modal', '.import-modal', '.modal .hoja', '#pdfOverlay>div']
  var AVISOS = ['.toast:not(.error)', '.ficha-toast', '.pt-toast', '#toast', '#fichaHoja']
  var REDONDOS = ['#hubBackBtn', '#bydBotonTema', '#volver']

  var DESENFOQUE = '-webkit-backdrop-filter:blur(22px) saturate(180%)!important;backdrop-filter:blur(22px) saturate(180%)!important;'
  // El brillo del borde: filo de luz arriba a la izquierda, más tenue abajo, y la sombra que lo despega.
  var BRILLO = 'box-shadow:inset 1px 1px 0 rgba(255,255,255,.95),inset -1px -1px 0 rgba(255,255,255,.5),0 0 0 .5px rgba(16,24,40,.14),0 10px 28px -10px rgba(16,24,40,.28)!important;'
  var VIDRIO = 'background:linear-gradient(160deg,rgba(255,255,255,.68),rgba(255,255,255,.44))!important;border:0!important;' + DESENFOQUE + BRILLO
  function tinte(color, luz) {
    return 'background:linear-gradient(180deg,rgba(255,255,255,' + (luz || .28) + '),rgba(255,255,255,0) 55%),' + color + '!important;border:0!important;' + DESENFOQUE +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -1px 0 rgba(255,255,255,.2),0 8px 20px -10px rgba(16,24,40,.45)!important;'
  }
  var TEXTO = '#15171a'

  var css = '@media screen{' +
    // ── Barra superior ──
    junto(BARRAS) + '{' + VIDRIO + 'margin:8px 8px 0!important;border-radius:24px!important;position:sticky!important;top:calc(8px + env(safe-area-inset-top))!important;z-index:900!important;padding-top:14px!important;padding-bottom:14px!important}' +
    junto(BARRAS, ' :is(h1,h2,p,b,span,div,a:not(#bydMiPanel),button)') + ',' + junto(BARRAS) + '{color:' + TEXTO + '!important;text-shadow:none!important}' +
    junto(BARRAS, ' svg path') + '{fill:#0a0a0a!important}' +
    junto(BARRAS, ' img') + '{filter:brightness(0)!important}' +
    H + '.topbar #bydSalir{border:0!important;background:rgba(16,24,40,.07)!important}' +
    H + '.topbar #bydMiPanel{color:#0f1c27!important}' +

    // Fichas Técnicas tiene fondo oscuro propio (visual.js): ahí el vidrio es oscuro y el logo queda blanco.
    'html:has(#fichasLindas) body .app-topbar{background:linear-gradient(160deg,rgba(70,75,86,.6),rgba(34,37,44,.48))!important;box-shadow:inset 1px 1px 0 rgba(255,255,255,.24),inset -1px -1px 0 rgba(255,255,255,.08),0 10px 28px -10px rgba(0,0,0,.65)!important}' +
    'html:has(#fichasLindas) body .app-topbar *{color:#fff!important}' +
    'html:has(#fichasLindas) body .app-topbar svg path{fill:#fff!important}' +
    'html:has(#fichasLindas) body .app-topbar img{filter:none!important}' +

    // ── Menú del inicio (desplegable y solapas): es lo que queda flotando ──
    'html.lg-con-menu body .topbar{position:relative!important;top:0!important}' +
    H + '.lg-menu{' + VIDRIO + 'position:sticky;top:calc(8px + env(safe-area-inset-top));z-index:900;margin:8px 8px 0;border-radius:26px}' +
    H + '.lg-menu .main-select-wrap,' + H + '.lg-menu .tabs{background:transparent!important}' +
    H + '.lg-menu .main-select-wrap{padding:10px 10px!important}' +
    H + '.lg-menu .tabs.sub-tabs{padding:0 10px 10px!important;scrollbar-width:none}' +
    H + '.lg-menu .tabs button{background:rgba(16,24,40,.06)!important;color:#2f343a!important;border:0!important}' +

    // ── Desplegable del menú: lista propia, porque la del teléfono o Windows no se puede vestir ──
    H + 'select.lg-nativo{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}' +
    H + '.lg-selector{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;padding:11px 18px;border:0;border-radius:999px;cursor:pointer;text-align:left;font-weight:700;font-size:13px;color:' + TEXTO + ';background:rgba(255,255,255,.55);box-shadow:inset 0 1px 0 #fff,0 0 0 .5px rgba(16,24,40,.16)}' +
    H + '.lg-selector[hidden]{display:none}' +
    H + '.lg-selector svg{flex:none;width:12px;height:8px;transition:transform .2s ease}' +
    H + '.lg-selector[aria-expanded="true"] svg{transform:rotate(180deg)}' +
    H + '.lg-velo{position:fixed;inset:0;z-index:1000001;background:transparent}' +
    H + '.lg-lista{position:fixed;z-index:1000002;box-sizing:border-box;padding:6px;border-radius:26px;overflow-y:auto;overscroll-behavior:contain;transform-origin:top center;' + VIDRIO +
      'background:linear-gradient(160deg,rgba(255,255,255,.8),rgba(255,255,255,.62))!important;-webkit-backdrop-filter:blur(30px) saturate(190%)!important;backdrop-filter:blur(30px) saturate(190%)!important}' +
    H + '.lg-lista button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;padding:10px 14px;border:0;border-radius:20px;background:transparent;box-shadow:none;cursor:pointer;text-align:left;font-weight:600;font-size:13px;color:' + TEXTO + '}' +
    H + '.lg-lista button:hover,' + H + '.lg-lista button:focus-visible{background:rgba(16,24,40,.07);outline:none}' +
    H + '.lg-lista button[aria-selected="true"]{' + tinte('rgba(69,182,247,.82)') + 'color:#0f1c27;font-weight:700}' +
    H + '.lg-lista button[aria-selected="true"]::after{content:"";width:6px;height:11px;margin-right:4px;border:solid #0f1c27;border-width:0 2px 2px 0;transform:rotate(45deg)}' +
    '@media (prefers-reduced-motion:no-preference){' + H + '.lg-lista{animation:lg-abrir .18s cubic-bezier(.2,.8,.2,1)}}' +
    '@keyframes lg-abrir{from{opacity:0;transform:translateY(-6px) scale(.96)}}' +

    // ── Solapas de la Calculadora de Créditos: su menú, que queda flotando ──
    'html.lg-con-menu body .header-calc{position:relative!important;top:0!important}' +
    H + '.tabs-bar{' + VIDRIO + 'position:sticky;top:calc(8px + env(safe-area-inset-top));z-index:900;margin:8px 8px 0;padding:6px!important;border-radius:999px;gap:4px}' +
    H + '.tabs-bar .tab-btn{background:transparent!important;color:#2f343a!important;border:0!important;border-radius:999px!important;padding:10px 14px!important}' +

    // ── Solapas activas y botones principales ──
    junto(SOLAPA_ACTIVA) + ',' + H + '.lg-menu .tabs button.active.active{' + tinte('rgba(69,182,247,.82)') + 'color:#0f1c27!important}' +
    junto(PRINCIPALES) + ',' + junto(PRINCIPALES, ':hover') + '{' + tinte('rgba(69,182,247,.8)') + 'color:#0f1c27!important;border-radius:999px!important}' +
    H + '#btnReporteDia{' + tinte('rgba(12,14,18,.86)', .12) + 'color:#fff!important;border-radius:999px!important}' +
    H + '#view-tablero .td-botones .td-mas{' + VIDRIO + '}' +

    // ── Botones redondos flotantes ──
    junto(REDONDOS) + '{' + VIDRIO + 'color:' + TEXTO + '!important;border-radius:50%!important}' +

    // ── Barras de guardar, al pie ──
    junto(['.savebar', '.cfg-savebar']) + '{' + VIDRIO + 'border-radius:24px!important}' +
    H + '.savebar{left:8px!important;right:8px!important;bottom:8px!important}' +

    // ── Ventanas emergentes: marco de vidrio, datos adentro sobre blanco ──
    junto(VENTANAS) + '{' + VIDRIO + 'border-radius:28px!important;background:linear-gradient(160deg,rgba(255,255,255,.88),rgba(250,251,253,.78))!important}' +
    junto(VENTANAS, ' table') + '{background:#fff;border-radius:12px}' +
    junto(VENTANAS, ' input:not([type=checkbox]):not([type=radio])') + ',' + junto(VENTANAS, ' select') + ',' + junto(VENTANAS, ' textarea') + '{background-color:#fff!important}' +
    H + '.datero-modal-body{background:#fff}' +
    H + '#rdDialogo::backdrop{background:rgba(10,12,16,.25);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
    junto(['.sheet-overlay', '.overlay', '.modal', '.import-overlay', '.datero-overlay', '.pt-fondo']) + '{background:rgba(10,12,16,.3)!important}' +

    // ── Avisos que aparecen abajo: vidrio oscuro ──
    junto(AVISOS) + '{' + tinte('rgba(22,24,28,.76)', .14) + 'color:#fff!important;border-radius:22px!important}' +

    // En oscuro, tema.js "salva" las barras negras para que no se inviertan.
    // Ya no son negras: se invierten como el resto y quedan de vidrio oscuro.
    'html[data-tema="oscuro"] body :is(.topbar,.app-topbar,.header-calc,.main-select-wrap,.main-select-wrap~.tabs){filter:none!important}' +
    'html[data-tema="oscuro"] body :is(.topbar,.app-topbar,.header-calc,.lg-menu) :is(#bydMiPanel,button.active){filter:invert(1) hue-rotate(180deg)!important}' +
  '}' +
  // Sin desenfoque, o con "reducir transparencia" activado en el equipo: casi sólido.
  '@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){' +
    junto(BARRAS) + ',' + H + '.lg-menu,' + H + '.lg-lista,' + junto(VENTANAS) + '{background:#fff!important}}' +
  '@media screen and (prefers-reduced-transparency:reduce){' +
    junto(BARRAS) + ',' + H + '.lg-menu,' + H + '.lg-lista,' + junto(VENTANAS) + '{background:#fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}}' +
  '@media print{.lg-velo,.lg-lista{display:none!important}}' +
  // "Generar PDF" aplica las reglas de impresión en pantalla: el menú tampoco va en la hoja.
  'html body.imprimiendo .lg-menu,html body.imprimiendo .lg-lista,html body.imprimiendo .lg-velo{display:none!important}' +
  // Con la altura fija en 100% lo pegado arriba se suelta al bajar una pantalla.
  'html.lg-barra,html.lg-barra body{height:auto!important;min-height:100%}'

  var lista = null, velo = null, abridor = null

  function cerrar(devolverFoco) {
    if (!lista) return
    lista.remove(); velo.remove(); lista = velo = null
    abridor.setAttribute('aria-expanded', 'false')
    if (devolverFoco) abridor.focus()
  }

  // Bajo su botón. Se recalcula si la página se mueve: en el celular la barra del navegador
  // cambia el alto al tocar, y cerrarla por eso la haría desaparecer sola.
  function ubicar() {
    if (!lista) return
    var r = abridor.getBoundingClientRect()
    lista.style.top = (r.bottom + 8) + 'px'
    lista.style.left = r.left + 'px'
    lista.style.width = Math.min(r.width, 360) + 'px'
    lista.style.maxHeight = Math.max(160, window.innerHeight - r.bottom - 20) + 'px'
  }

  function abrir(boton, sel) {
    cerrar()
    abridor = boton
    velo = document.createElement('div')
    velo.className = 'lg-velo'
    velo.addEventListener('click', function () { cerrar() })
    lista = document.createElement('div')
    lista.className = 'lg-lista'
    lista.setAttribute('role', 'listbox')
    // Las opciones se leen al abrir: otros archivos suman las suyas después de cargar.
    Array.prototype.forEach.call(sel.options, function (o) {
      if (o.hidden || o.disabled) return
      var fila = document.createElement('button')
      fila.type = 'button'
      fila.setAttribute('role', 'option')
      fila.setAttribute('aria-selected', o.value === sel.value ? 'true' : 'false')
      fila.textContent = o.textContent
      fila.addEventListener('click', function () {
        var cambia = sel.value !== o.value
        cerrar(true)
        if (!cambia) return
        sel.value = o.value
        // En el mismo toque: el Cronograma se abre aparte y el navegador lo exige así.
        sel.dispatchEvent(new Event('change', { bubbles: true }))
      })
      lista.appendChild(fila)
    })
    // Va en el body: dentro del menú de vidrio no podría desenfocar la página.
    document.body.appendChild(velo)
    document.body.appendChild(lista)
    boton.setAttribute('aria-expanded', 'true')
    ubicar()
    var elegida = lista.querySelector('[aria-selected="true"]') || lista.firstChild
    if (elegida) elegida.focus({ preventScroll: true })
    lista.addEventListener('keydown', function (e) {
      var filas = Array.prototype.slice.call(lista.children)
      var i = filas.indexOf(document.activeElement)
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); cerrar(true) }
      else if (e.key === 'ArrowDown') { e.preventDefault(); filas[(i + 1) % filas.length].focus() }
      else if (e.key === 'ArrowUp') { e.preventDefault(); filas[(i - 1 + filas.length) % filas.length].focus() }
    })
  }

  // El <select> sigue estando y manda: el botón sólo lo muestra y lo cambia.
  function vestirDesplegable(sel) {
    var boton = document.createElement('button')
    boton.type = 'button'
    boton.className = 'lg-selector'
    boton.setAttribute('aria-haspopup', 'listbox')
    boton.setAttribute('aria-expanded', 'false')
    boton.innerHTML = '<span></span><svg viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M1 1l5 5 5-5"/></svg>'

    function pintar() {
      var o = sel.options[sel.selectedIndex]
      boton.firstChild.textContent = o ? o.textContent : ''
      boton.hidden = sel.style.display === 'none'   // Administración no tiene desplegable
    }
    // Varias partes de la app cambian sel.value sin avisar: se escucha ahí mismo.
    var valor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
    Object.defineProperty(sel, 'value', {
      configurable: true,
      get: function () { return valor.get.call(sel) },
      set: function (v) { valor.set.call(sel, v); pintar() }
    })
    sel.addEventListener('change', pintar)
    new MutationObserver(pintar).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] })

    boton.addEventListener('click', function () { if (lista) cerrar(); else abrir(boton, sel) })
    sel.classList.add('lg-nativo')
    sel.tabIndex = -1
    sel.setAttribute('aria-hidden', 'true')
    sel.parentNode.insertBefore(boton, sel)
    pintar()
  }

  window.addEventListener('resize', ubicar)
  window.addEventListener('scroll', ubicar, { passive: true })

  function armar() {
    var estilo = document.createElement('style')
    estilo.id = 'lgCss'
    estilo.textContent = css
    document.head.appendChild(estilo)

    var raiz = document.documentElement
    if (document.querySelector(BARRAS.join(','))) raiz.classList.add('lg-barra')

    // En el inicio el desplegable y las solapas son hermanos sueltos: se juntan en un solo vidrio.
    var desplegable = document.querySelector('.topbar ~ .main-select-wrap')
    if (desplegable) {
      var menu = document.createElement('div')
      menu.className = 'lg-menu'
      var solapas = document.getElementById('subTabs')
      desplegable.parentNode.insertBefore(menu, desplegable)
      menu.appendChild(desplegable)
      if (solapas) menu.appendChild(solapas)
      raiz.classList.add('lg-con-menu')
    }
    if (document.querySelector('.tabs-bar')) raiz.classList.add('lg-con-menu')
    Array.prototype.forEach.call(document.querySelectorAll('select.main-select'), vestirDesplegable)
  }

  if (document.body && document.readyState !== 'loading') armar()
  else document.addEventListener('DOMContentLoaded', armar)
})()
