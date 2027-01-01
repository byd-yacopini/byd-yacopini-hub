// Ranking de Vendedores: el mismo en el Tablero, el panel del jefe y la
// pantalla de los vendedores.
//  · a la vista, sólo el podio (1°, 2° y 3°), que entra en 1 segundo;
//  · los demás puestos, detrás de "Ver más";
//  · cada uno con sus operaciones, su facturación y cómo vienen contra el mes
//    pasado. El sistema entrega siempre meses enteros: con el mes en curso se
//    compara contra todo el mes anterior, no contra los mismos días.
(function () {
  if (window.bydRanking) return

  var quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  var anteriores = {}   // facturación por vendedor del período anterior
  var abiertos = {}     // "Ver más" queda como estaba aunque los datos se refresquen

  function esc(s) {
    var d = document.createElement('div')
    d.textContent = (s === null || s === undefined) ? '' : String(s)
    return d.innerHTML
  }
  function iniciales(nombre) {
    var p = (nombre || '').trim().split(/\s+/).filter(Boolean)
    if (!p.length) return '?'
    return (p.length === 1 ? p[0].slice(0, 2) : p[0][0] + p[p.length - 1][0]).toUpperCase()
  }
  function usd(n) { return 'USD ' + Math.round(Number(n) || 0).toLocaleString('es-AR') }
  function aIso(f) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(f || '')
    return m ? m[3] + '-' + m[2] + '-' + m[1] : (/^\d{4}-\d{2}-\d{2}$/.test(f) ? f : '')
  }

  // El sistema manda las operaciones del mes anterior pero no su facturación:
  // se la pide aparte (tarda unos segundos; mientras, esa flecha muestra "…").
  function anterior(url, desde, hasta) {
    var clave = desde + '|' + hasta, c = anteriores[clave]
    if (!c || Date.now() - c.t > 15 * 60 * 1000) {
      c = anteriores[clave] = { t: Date.now() }
      c.pedido = fetch(url + '&desde=' + desde + '&hasta=' + hasta)
        .then(function (r) { return r.json() })
        .then(function (d) {
          if (d.error) throw new Error(d.error)
          c.montos = {}
          ;(d.rankingVendedores || []).forEach(function (v) { c.montos[v.nombre] = Number(v.facturado) || 0 })
        })
      c.pedido.catch(function () { c.fallo = true; delete anteriores[clave] })
    }
    return c
  }

  function cambio(dif, texto) {
    var tipo = dif > 0 ? 'sube' : (dif < 0 ? 'baja' : 'igual')
    var flecha = dif > 0 ? '▲ +' : (dif < 0 ? '▼ ' : '— ')
    return '<div class="rk-c ' + tipo + '">' + (dif === 0 ? '— igual' : flecha + texto) + '</div>'
  }
  function cambioOperaciones(v) {
    var dif = v.operaciones - (Number(v.operacionesPrev) || 0)
    return cambio(dif, dif)
  }
  function cambioMonto(v, previo) {
    if (!previo || previo.fallo) return '<div class="rk-c igual">— sin dato</div>'
    if (!previo.montos) return '<div class="rk-c igual">…</div>'
    var antes = previo.montos[v.nombre] || 0, ahora = Number(v.facturado) || 0
    if (!antes) return ahora ? '<div class="rk-c sube">▲ nuevo</div>' : '<div class="rk-c igual">— igual</div>'
    var pct = Math.round((ahora - antes) / antes * 100)
    return cambio(pct, pct + '%')
  }

  function carta(v, i, previo) {
    return '<div class="podio-card p' + (i + 1) + '">' +
      '<div class="podio-medal">' + (i + 1) + '</div>' +
      '<div class="podio-avatar">' + esc(iniciales(v.nombre)) + '</div>' +
      '<div class="podio-nombre">' + esc(v.nombre) + '</div>' +
      '<div class="podio-op">' + v.operaciones + '</div>' +
      '<div class="podio-op-label">operaciones</div>' +
      cambioOperaciones(v) +
      '<div class="rk-monto">' + usd(v.facturado) + '</div>' +
      cambioMonto(v, previo) +
      '</div>'
  }
  function fila(v, i, previo) {
    return '<div class="fila">' +
      '<div class="fila-pos">' + (i + 4) + '</div>' +
      '<div class="fila-avatar">' + esc(iniciales(v.nombre)) + '</div>' +
      '<div class="fila-info"><div class="fila-nombre">' + esc(v.nombre) + '</div><div class="fila-sucursal">' + esc(v.sucursal || 'Sin sucursal') + '</div></div>' +
      '<div class="fila-metricas">' +
      '<div class="rk-par"><div><span class="fila-op">' + v.operaciones + '</span> <span class="rk-u">' + (v.operaciones === 1 ? 'operación' : 'operaciones') + '</span></div>' + cambioOperaciones(v) + '</div>' +
      '<div class="rk-par"><div class="fila-monto">' + usd(v.facturado) + '</div>' + cambioMonto(v, previo) + '</div>' +
      '</div></div>'
  }

  // El podio entra una sola vez, cuando se lo ve: 3°, 2° y 1°, en 1 segundo.
  function entrada(podio) {
    if (quieto || podio._rkMirado || !window.IntersectionObserver || !podio.animate) return
    podio._rkMirado = true
    var ojo = new IntersectionObserver(function (es) {
      if (!es.some(function (e) { return e.isIntersecting })) return
      ojo.disconnect()
      if (document.body.classList.contains('imprimiendo')) return
      Array.prototype.forEach.call(podio.querySelectorAll('.podio-card'), function (c) {
        var turno = c.classList.contains('p3') ? 0 : (c.classList.contains('p2') ? 1 : 2)
        c.animate([{ opacity: 0, transform: 'translateY(40px) scale(.92)' }, { opacity: 1, transform: 'none' }],
          { duration: 600, delay: turno * 200, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })
      })
    })
    ojo.observe(podio)
  }

  function estilo() {
    if (document.getElementById('rkCss')) return
    var s = document.createElement('style')
    s.id = 'rkCss'
    s.textContent =
      'html body .podio-card,html body .lista .fila{animation:none!important}' +
      '.podio .podio-card{min-width:0;padding-left:4px;padding-right:4px}' +
      '.rk-monto{font-size:13px;font-weight:800;margin-top:10px;white-space:nowrap;font-variant-numeric:tabular-nums}' +
      '.rk-c{font-size:12px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;line-height:1.5}' +
      '.rk-c.sube{color:#2E7D32}.rk-c.baja{color:#5c6167}.rk-c.igual{color:#8a8f96;font-weight:600}' +
      '.rk-mas{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:44px;border:0;border-radius:999px;background:#f1f3f5;color:#15171a;font:700 13px/1 inherit;font-family:inherit;cursor:pointer}' +
      '.rk-mas:hover{background:#e8ebee}.rk-mas i{font-style:normal;transition:transform .25s}.rk-mas[aria-expanded="true"] i{transform:rotate(180deg)}' +
      '.rk-resto{display:none;flex-direction:column;gap:8px}.rk-resto.abierto{display:flex}' +
      '.rk-resto .fila{flex-wrap:wrap}' +
      '.rk-resto .fila-metricas{flex:1 1 100%;display:flex;justify-content:space-between;gap:12px;padding-left:30px;text-align:left}' +
      '.rk-resto .rk-par:last-child{text-align:right}' +
      '.rk-resto .fila-op,.rk-resto .fila-monto{font-size:14px;font-weight:800;color:inherit}.rk-u{font-size:12px;color:#6b7077}' +
      '.rk-pie{font-size:11.5px;color:#8a8f96;text-align:center;margin-top:2px}' +
      // En el PDF para compartir van todos los puestos.
      'body.imprimiendo .rk-resto{display:flex!important}body.imprimiendo .rk-mas{display:none!important}'
    document.head.appendChild(s)
  }

  function pintar(podio, lista, datos, previo) {
    var ranking = datos.rankingVendedores || []
    if (!ranking.length) {
      podio.innerHTML = ''
      lista.innerHTML = '<p class="note">Sin operaciones cargadas este mes todavía.</p>'
      return
    }
    var resto = ranking.slice(3), abierto = !!abiertos[lista.id]
    podio.setAttribute('data-an-dur', '1000')
    podio.innerHTML = ranking.slice(0, 3).map(function (v, i) { return carta(v, i, previo) }).join('')

    var html = ''
    if (resto.length) {
      html += '<button type="button" class="rk-mas" aria-expanded="' + abierto + '"><span>' + (abierto ? 'Ver menos' : 'Ver más (' + resto.length + ')') + '</span><i aria-hidden="true">▾</i></button>' +
        '<div class="rk-resto' + (abierto ? ' abierto' : '') + '">' + resto.map(function (v, i) { return fila(v, i, previo) }).join('') + '</div>'
    }
    var d = datos.periodoPrevDesde, h = datos.periodoPrevHasta
    if (d && h) html += '<div class="rk-pie">Las flechas comparan con todo el mes pasado (' + esc(d.slice(0, 5)) + ' al ' + esc(h.slice(0, 5)) + ').</div>'
    lista.innerHTML = html

    var boton = lista.querySelector('.rk-mas')
    if (boton) boton.addEventListener('click', function () {
      var ver = !abiertos[lista.id]
      abiertos[lista.id] = ver
      boton.setAttribute('aria-expanded', ver)
      boton.firstChild.textContent = ver ? 'Ver menos' : 'Ver más (' + resto.length + ')'
      var caja = lista.querySelector('.rk-resto')
      caja.classList.toggle('abierto', ver)
      if (ver && !quieto && caja.animate) caja.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' })
    })
    entrada(podio)
  }

  // url: la del Tablero, ya con su clave, para pedir el período anterior.
  window.bydRanking = function (podio, lista, datos, url) {
    estilo()
    var desde = aIso(datos.periodoPrevDesde), hasta = aIso(datos.periodoPrevHasta)
    var previo = url && desde && hasta && (datos.rankingVendedores || []).length ? anterior(url, desde, hasta) : null
    var turno = podio._rkTurno = (podio._rkTurno || 0) + 1
    pintar(podio, lista, datos, previo)
    if (previo && !previo.montos) {
      var repintar = function () { if (podio._rkTurno === turno) pintar(podio, lista, datos, previo) }   // si ya cambió el mes, no
      previo.pedido.then(repintar, repintar)
    }
  }
})()
