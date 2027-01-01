// Gráficos y números con movimiento (pedido de Gerencia):
//  · al abrir, las barras crecen desde cero, las líneas se dibujan y los
//    números cuentan hasta su valor, en menos de 1 segundo y una sola vez;
//  · al cambiar de mes o vendedor, pasan del valor anterior al nuevo;
//  · al pasar el mouse o tocar, muestran el dato exacto.
//
// No cambia cómo se calculan ni se dibujan: mira lo que las páginas ya ponen
// en pantalla. Lo carga tema.js. Nada se toca hasta que está a la vista, así
// un PDF o una solapa cerrada nunca quedan en cero.
(function () {
  if (window.bydAnim) return
  window.bydAnim = true

  var DUR = 750
  var CURVA = 'cubic-bezier(.2,.8,.2,1)'
  var SVG = 'http://www.w3.org/2000/svg'
  var quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  var facil = function (p) { return 1 - Math.pow(1 - p, 3) }

  var NUMEROS = '.kpi .n, .kpi-usd, .podio-op, .fila-op, .fila-monto, .utilidad-acumulado-val, .bar-row .count, .progress-row .pval, .pie-legend .pct, .pie-legend .cnt, #tdPatentes, .rk-monto'
  var visto = {}   // lo último que se mostró en cada lugar: de ahí arranca el próximo movimiento
  var corriendo = []

  function imprimiendo() { return document.body.classList.contains('imprimiendo') }

  function aLaVista(el) {
    if (document.visibilityState === 'hidden' || !el.getClientRects().length) return false
    var r = el.getBoundingClientRect()
    return r.bottom > -60 && r.top < window.innerHeight + 60 && r.right > 0 && r.left < window.innerWidth + 60
  }

  var mirando = window.IntersectionObserver ? new IntersectionObserver(function (entradas) {
    var aparecio = false
    entradas.forEach(function (e) { if (e.isIntersecting) { mirando.unobserve(e.target); aparecio = true } })
    if (aparecio) revisar()
  }, { rootMargin: '60px' }) : null
  function esperar(el) { if (mirando) mirando.observe(el) }

  function correr(paso, fin, dur) {
    dur = dur || DUR
    var t0 = null, hecho = false, cuadro = 0
    function cerrar() {
      if (hecho) return
      hecho = true
      cancelAnimationFrame(cuadro)
      clearTimeout(reloj)
      corriendo.splice(corriendo.indexOf(cerrar), 1)
      fin()
    }
    function seguir(t) {
      if (t0 === null) t0 = t
      var p = (t - t0) / dur
      if (p >= 1) { cerrar(); return }
      paso(facil(p))
      cuadro = requestAnimationFrame(seguir)
    }
    // Si el navegador frena los cuadros (pestaña de fondo), igual queda el valor final.
    var reloj = setTimeout(cerrar, dur + 150)
    corriendo.push(cerrar)
    paso(0)
    cuadro = requestAnimationFrame(seguir)
  }

  function lugar(el, tipo) {
    if (el.id) return tipo + '#' + el.id
    var caja = el.closest('[id]')
    var fila = el.closest('.bar-row,.progress-row,.podio-card,.fila,.item,.kpi')
    var rotulo = fila && fila.querySelector('.name,.pname,.podio-nombre,.fila-nombre,.l')
    return tipo + '|' + (caja ? caja.id : '') + '|' + (rotulo ? rotulo.textContent : '') + '|' + (el.getAttribute('class') || '').split(' ')[0]
  }

  // ── Números ──
  var CIFRA = /\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g
  function valor(t) { return parseFloat(t.replace(/\./g, '').replace(',', '.')) }
  function comoEl(v, modelo) {
    var dec = (modelo.split(',')[1] || '').length
    if (modelo.indexOf('.') !== -1) return v.toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec })
    return v.toFixed(dec).replace('.', ',')
  }
  function contar(el, desde, hasta) {
    var antes = (desde || '').match(CIFRA) || []
    var despues = hasta.match(CIFRA) || []
    var parte = antes.length === despues.length ? antes : []
    var turno = el._anTurno = (el._anTurno || 0) + 1
    function poner(s) { el._anEscrito = s; el.textContent = s }
    function sigueSiendoMio() { return el._anTurno === turno && (el._anEscrito === undefined || el.textContent === el._anEscrito) }
    el._anEscrito = undefined
    var propia = el.closest && el.closest('[data-an-dur]')
    correr(function (p) {
      if (!sigueSiendoMio()) return
      var i = 0
      poner(hasta.replace(CIFRA, function (c) {
        var a = parte[i] ? valor(parte[i]) : 0
        i++
        return comoEl(a + (valor(c) - a) * p, c)
      }))
    }, function () { if (sigueSiendoMio()) poner(hasta) }, propia && +propia.getAttribute('data-an-dur'))
  }

  function numeros() {
    Array.prototype.forEach.call(document.querySelectorAll(NUMEROS), function (el) {
      if (el.childElementCount) return
      var txt = el.textContent
      var meta = txt === el._anEscrito ? el._anMeta : txt
      if (!/\d/.test(meta) || el._anMeta === meta) return   // "–" mientras carga: se recuerda el número anterior
      var donde = lugar(el, 'n'), antes = visto[donde]
      if (antes !== meta) {
        if (!aLaVista(el)) { esperar(el); return }
        visto[donde] = meta
        el._anMeta = meta
        if (!quieto) contar(el, antes, meta)
      } else el._anMeta = meta
    })
  }

  // ── Barras ──
  function barras() {
    Array.prototype.forEach.call(document.querySelectorAll('.bar-fill, .pfill, .barra > i'), function (el) {
      var meta = el.style.width
      if (!meta || el._anMeta === meta) return
      var donde = lugar(el, 'b'), antes = visto[donde]
      if (antes !== meta) {
        if (!aLaVista(el.parentNode)) { esperar(el.parentNode); return }
        visto[donde] = meta
        if (!quieto && el.animate) el.animate([{ width: antes || '0%' }, { width: meta }], { duration: DUR, easing: CURVA })
      }
      el._anMeta = meta
    })
  }

  // ── Gráficos dibujados (SVG) ──
  function esGrafico(svg) {
    var v = svg.viewBox && svg.viewBox.baseVal
    return !!v && v.width >= 200 && !svg.classList.contains('torta3d-svg') && !!svg.querySelector('polyline, rect, path[stroke]')
  }
  function num(el, a) { return parseFloat(el.getAttribute(a)) || 0 }
  function barrasDe(svg) {
    return Array.prototype.filter.call(svg.querySelectorAll('rect[rx="2"], rect[rx="3"]'), function (r) {
      return !r.getAttribute('stroke') && r.getAttribute('fill') !== 'transparent' && num(r, 'height') > 0
    })
  }
  function puntosDe(linea) {
    return (linea.getAttribute('points') || '').trim().split(/\s+/).filter(Boolean).map(function (p) {
      var c = p.split(','); return { x: parseFloat(c[0]), y: parseFloat(c[1]) }
    })
  }
  function textosEn(svg, x, desde, hasta) {
    return Array.prototype.filter.call(svg.querySelectorAll('text'), function (t) {
      var y = num(t, 'y')
      return Math.abs(num(t, 'x') - x) < 1 && y >= desde && y <= hasta
    })
  }
  function aparecer(el, demora) {
    if (el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: demora, fill: 'backwards' })
  }

  function crecerBarras(svg, donde, rects) {
    var nuevas = rects.map(function (r) {
      var neg = /Neg/.test(r.getAttribute('fill') || '')
      return (neg ? -1 : 1) * num(r, 'height')
    })
    var antes = visto[donde]
    if (antes && antes.join() === nuevas.join()) return
    visto[donde] = nuevas
    if (quieto) return
    rects.forEach(function (r, i) {
      var alto = num(r, 'height'), y = num(r, 'y'), neg = nuevas[i] < 0
      var previo = antes && antes[i] !== undefined && (antes[i] < 0) === neg ? Math.abs(antes[i]) : 0
      var base = neg ? y : y + alto
      r.style.transformOrigin = '0px ' + base + 'px'
      r.animate([{ transform: 'scaleY(' + previo / alto + ')' }, { transform: 'scaleY(1)' }], { duration: DUR, easing: CURVA })
      // El número de la barra viaja con ella y cuenta.
      var x = num(r, 'x') + num(r, 'width') / 2
      textosEn(svg, x, neg ? y + alto : y - 14, neg ? y + alto + 14 : y).forEach(function (t) {
        var corre = (neg ? -1 : 1) * (alto - previo)
        t.animate([{ transform: 'translateY(' + corre + 'px)' }, { transform: 'translateY(0)' }], { duration: DUR, easing: CURVA })
        if (/\d/.test(t.textContent)) contar(t, antes && t.textContent.replace(CIFRA, '0'), t.textContent)
      })
    })
  }

  function dibujarLinea(svg, linea, donde) {
    var pts = linea.tagName.toLowerCase() === 'polyline' ? puntosDe(linea) : null
    var firma = linea.getAttribute(pts ? 'points' : 'd')
    var antes = visto[donde]
    if (antes && antes.firma === firma) return
    visto[donde] = { firma: firma, ys: pts && pts.map(function (p) { return p.y }) }
    if (quieto || !linea.animate) return

    if (antes && antes.ys && pts && pts.length) {          // de la curva anterior a la nueva
      var desde = pts.map(function (p, i) {
        var pos = pts.length > 1 ? i / (pts.length - 1) * (antes.ys.length - 1) : 0
        var a = Math.floor(pos), b = Math.min(antes.ys.length - 1, a + 1)
        return antes.ys[a] + (antes.ys[b] - antes.ys[a]) * (pos - a)
      })
      var marcas = pts.map(function (p) {
        var c = Array.prototype.filter.call(svg.querySelectorAll('circle'), function (c) { return Math.abs(num(c, 'cx') - p.x) < 1 && Math.abs(num(c, 'cy') - p.y) < 1 })[0]
        var t = textosEn(svg, p.x, p.y - 16, p.y + 16)[0]
        return { circulo: c, texto: t, ty: t ? num(t, 'y') : 0 }
      })
      var poner = function (k) {
        linea.setAttribute('points', pts.map(function (p, i) { return p.x + ',' + (desde[i] + (p.y - desde[i]) * k).toFixed(1) }).join(' '))
        pts.forEach(function (p, i) {
          var dy = (desde[i] - p.y) * (1 - k), m = marcas[i]
          if (m.circulo) m.circulo.setAttribute('cy', p.y + dy)
          if (m.texto) m.texto.setAttribute('y', m.ty + dy)
        })
      }
      correr(poner, function () { poner(1); linea.setAttribute('points', firma) })
      return
    }

    var largo = linea.getTotalLength ? linea.getTotalLength() : 0
    if (!largo) return
    linea.animate([
      { strokeDasharray: largo + 'px', strokeDashoffset: largo + 'px' },
      { strokeDasharray: largo + 'px', strokeDashoffset: '0px' }
    ], { duration: DUR, easing: 'ease-out' })
    // Puntos y valores aparecen a medida que la línea llega a ellos.
    var ancho = svg.viewBox.baseVal.width
    Array.prototype.forEach.call(svg.querySelectorAll('circle, text'), function (el) {
      if (el.parentNode.closest && el.parentNode.closest('defs')) return
      aparecer(el, Math.min(1, num(el, el.tagName.toLowerCase() === 'circle' ? 'cx' : 'x') / ancho) * (DUR - 160))
    })
  }

  function graficos() {
    Array.prototype.forEach.call(document.querySelectorAll('svg'), function (svg) {
      if (svg._anListo || !esGrafico(svg)) return
      var caja = svg.parentElement
      if (!aLaVista(caja)) { esperar(caja); return }
      svg._anListo = true
      var id = svg.closest('[id]')
      var donde = 's|' + (id ? id.id : '') + '|' + Array.prototype.indexOf.call((id || document).querySelectorAll('svg'), svg)
      var rects = barrasDe(svg)
      if (rects.length) crecerBarras(svg, donde, rects)
      Array.prototype.forEach.call(svg.querySelectorAll('polyline, path[fill="none"][stroke]'), function (l, i) { dibujarLinea(svg, l, donde + '|' + i) })
    })
  }

  function revisar() {
    if (!document.body || imprimiendo()) { corriendo.slice().forEach(function (c) { c() }); return }
    numeros(); barras(); graficos()
  }

  // ── Dato exacto al pasar o tocar ──
  var cartel = null, marcado = null

  function ocultar() {
    if (cartel) cartel.style.display = 'none'
    if (marcado) { marcado.deshacer(); marcado = null }
  }
  function mostrar(d, x, y) {
    if (!cartel) {
      cartel = document.createElement('div')
      cartel.id = 'anTip'
      cartel.setAttribute('role', 'status')
      document.body.appendChild(cartel)
    }
    if (!marcado || marcado.clave !== d.el) {
      if (marcado) marcado.deshacer()
      marcado = { clave: d.el, deshacer: d.marcar ? d.marcar() : function () {} }
    }
    cartel.textContent = ''
    var t = document.createElement('span'); t.textContent = d.titulo
    var v = document.createElement('b'); v.textContent = d.dato
    cartel.appendChild(t); cartel.appendChild(v)
    cartel.style.display = 'block'
    var ancho = cartel.offsetWidth, alto = cartel.offsetHeight
    cartel.style.left = Math.max(8, Math.min(window.innerWidth - ancho - 8, x - ancho / 2)) + 'px'
    cartel.style.top = (y - alto - 16 > 8 ? y - alto - 16 : y + 22) + 'px'
  }

  function texto(el) { return el ? (el._anMeta || el.textContent).trim() : '' }
  function conClase(el) { return function () { el.classList.add('an-sobre'); return function () { el.classList.remove('an-sobre') } } }

  var UNIDAD = { entregasDaily: 'entregas', leadsDaily: 'leads' }

  function datoDe(e) {
    var obj = e.target
    if (!obj || !obj.closest) return null

    var marca = obj.closest('[data-tip]')
    if (marca) {
      var partes = marca.getAttribute('data-tip').split('|')
      return { el: marca, titulo: partes[0], dato: partes.slice(1).join(' · ') }
    }

    var fila = obj.closest('.bar-row')
    if (fila) {
      var cuenta = texto(fila.querySelector('.count'))
      var pct = /^(\d+%) \((\d+)\/(\d+)\)$/.exec(cuenta)
      var dato = cuenta
      if (pct) dato = pct[1] + ' · ' + pct[2] + ' de ' + pct[3]
      else if (/^\d+$/.test(cuenta)) {
        var total = 0
        Array.prototype.forEach.call(fila.parentNode.querySelectorAll('.bar-row .count'), function (c) { total += parseInt(texto(c), 10) || 0 })
        if (total) dato = cuenta + ' · ' + (Math.round(cuenta / total * 1000) / 10).toLocaleString('es-AR') + '% del total'
      }
      return { el: fila, titulo: texto(fila.querySelector('.name')), dato: dato, marcar: conClase(fila) }
    }

    var avance = obj.closest('.progress-row')
    if (avance) {
      var par = /^(\d+)\s*\/\s*(\d+)$/.exec(texto(avance.querySelector('.pval')))
      if (!par) return null
      var real = +par[1], meta = +par[2]
      var linea = real + ' de ' + meta
      if (meta) linea += ' · ' + Math.round(real / meta * 100) + '%' + (real < meta ? ' · faltan ' + (meta - real) : ' · cumplido')
      return { el: avance, titulo: texto(avance.querySelector('.pname')), dato: linea, marcar: conClase(avance) }
    }

    var porcion = obj.closest('path.tapa')
    if (porcion) {
      var torta = porcion.closest('.pie-chart')
      var items = torta && torta.parentNode.querySelectorAll('.pie-legend .item')
      var i = torta ? Array.prototype.indexOf.call(torta.querySelectorAll('path.tapa'), porcion) : -1
      var item = items && items[i]
      if (!item) return null
      return {
        el: porcion, titulo: texto(item.querySelector('.name')),
        dato: texto(item.querySelector('.cnt')).replace(/[()]/g, '') + ' · ' + texto(item.querySelector('.pct')),
        marcar: function () { porcion.style.filter = 'brightness(1.15)'; return function () { porcion.style.filter = '' } }
      }
    }

    // Curvas y barras por día: manda la columna que está bajo el dedo.
    var svg = obj.closest('svg')
    if (!svg || !esGrafico(svg)) return null
    var puntos = Array.prototype.slice.call(svg.querySelectorAll('circle'))
    var rects = barrasDe(svg)
    var marcas = puntos.map(function (c) { return { el: c, x: num(c, 'cx'), y: num(c, 'cy') } })
      .concat(rects.map(function (r) { return { el: r, barra: true, x: num(r, 'x') + num(r, 'width') / 2, y: num(r, 'y') } }))
    if (!marcas.length || !svg.getScreenCTM()) return null
    var p = svg.createSVGPoint()
    p.x = e.clientX; p.y = e.clientY
    p = p.matrixTransform(svg.getScreenCTM().inverse())
    var m = marcas.reduce(function (a, b) { return Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a })
    var enColumna = Array.prototype.filter.call(svg.querySelectorAll('text'), function (t) { return Math.abs(num(t, 'x') - m.x) < 1 })
    if (!enColumna.length) return null
    var dia = enColumna.reduce(function (a, b) { return num(b, 'y') > num(a, 'y') ? b : a })
    var cifra = enColumna.filter(function (t) { return t !== dia }).sort(function (a, b) { return Math.abs(num(a, 'y') - m.y) - Math.abs(num(b, 'y') - m.y) })[0]
    var propio = m.el.querySelector('title')
    if (!cifra && !propio) return null
    var caja = svg.closest('[id]'), unidad = (caja && UNIDAD[caja.id]) || ''
    var v = cifra ? texto(cifra) : ''
    if (m.barra && caja && /utilidad/i.test(caja.id)) v = (/Neg/.test(m.el.getAttribute('fill')) ? 'Pérdida ' : 'Ganancia ') + v.replace(/^-/, '')
    else if (unidad) v += ' ' + (v === '1' ? unidad.slice(0, -1) : unidad)
    return {
      el: m.el,
      titulo: propio ? propio.textContent.split(':')[0] : texto(dia),
      dato: propio ? propio.textContent.split(':').slice(1).join(':').trim() : v,
      marcar: function () {
        if (m.barra) { m.el.style.filter = 'brightness(1.18)'; return function () { m.el.style.filter = '' } }
        var r = m.el.getAttribute('r'); m.el.setAttribute('r', 5.5)
        return function () { m.el.setAttribute('r', r) }
      }
    }
  }

  function apuntar(e) {
    var d = datoDe(e)
    if (d) mostrar(d, e.clientX, e.clientY); else ocultar()
  }

  var css = '#anTip{position:fixed;display:none;z-index:1000005;pointer-events:none;max-width:min(260px,calc(100vw - 16px));box-sizing:border-box;padding:9px 13px;border-radius:14px;' +
    'background:#fff;color:#15171a;border:1px solid rgba(16,24,40,.08);box-shadow:0 10px 28px -8px rgba(16,24,40,.35);font:13px/1.35 Inter,system-ui,sans-serif;text-align:left}' +
    '#anTip span{display:block;color:#6b7077;font-weight:600}#anTip b{display:block;font-size:15px;font-weight:700}' +
    '.bar-row,.progress-row{border-radius:8px}.bar-row.an-sobre,.progress-row.an-sobre{background:rgba(69,182,247,.1);box-shadow:0 0 0 6px rgba(69,182,247,.1)}' +
    // La hoja común volvía a hacer crecer las barras y entrar las tarjetas cada vez que se abría una solapa.
    'html body .bar-fill,html body .progress-row .pfill,html body .barra i{animation:none!important}' +
    'html.an-ya body :is(.tcard,.kpi,.date-filter-bar,.mainview>h1,.mainview>.lead,.torta3d-svg){animation:none!important}' +
    '@media print{#anTip{display:none!important}}body.imprimiendo #anTip{display:none!important}'

  function arrancar() {
    var estilo = document.createElement('style')
    estilo.textContent = css
    document.head.appendChild(estilo)

    new MutationObserver(function (cambios) {
      var ajenos = cambios.some(function (c) {
        var el = c.target.nodeType === 3 ? c.target.parentNode : c.target
        if (el && el.id === 'anTip') return false
        return !(el && el._anEscrito !== undefined && el.textContent === el._anEscrito)
      })
      if (ajenos) revisar()
    }).observe(document.body, { childList: true, subtree: true, characterData: true })

    // Al cambiar de solapa o de filtro se revisa en el acto, antes de que se vea el valor final.
    document.addEventListener('click', revisar)
    document.addEventListener('change', revisar)
    document.addEventListener('visibilitychange', revisar)

    document.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') apuntar(e) })
    document.addEventListener('click', apuntar)   // en el celular: tocar
    document.documentElement.addEventListener('mouseleave', ocultar)
    window.addEventListener('scroll', ocultar, { passive: true, capture: true })

    revisar()
    setTimeout(function () { document.documentElement.classList.add('an-ya') }, 1500)
  }

  if (document.body && document.readyState !== 'loading') arrancar()
  else document.addEventListener('DOMContentLoaded', arrancar)
})()
