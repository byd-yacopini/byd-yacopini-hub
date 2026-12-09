// Marketing dentro del Tablero (index.html): la tarjeta de la solapa General y la solapa Marketing.
//
// Solo Gerencia lo ve (el Apps Script además lo controla al entregar los datos). Los números salen del último
// reporte de Meta cargado en Marketing y respetan el filtro de Mes/Año del Tablero. Los leads son los de Meta
// (conversaciones de WhatsApp y formularios), no los del CRM.
;(function () {
  'use strict'

  var M = window.bydMarketing
  var REFRESCO_MS = 5 * 60 * 1000
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  var reporte = null, leido = 0, cargando = false, fallo = '', mes = ''

  function $(id) { return document.getElementById(id) }
  function poner(id, v) { var e = $(id); if (e) e.textContent = v }
  function html(id, v) { var e = $(id); if (e) e.innerHTML = v }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML.replace(/"/g, '&quot;') }
  function num(n) { return Math.round(n).toLocaleString('es-AR') }
  function plata(n) { return '$' + num(n) }
  function millones(n) { return n >= 1e6 ? '$' + (n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' : plata(n) }
  function dm(iso) { return Number(iso.slice(8, 10)) + '/' + Number(iso.slice(5, 7)) }
  function masDias(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10) }
  function esLead(f) { var k = M.claseResultado(f.i); return k === 'whatsapp' || k === 'formulario' }

  function esGerencia() {
    try { var a = window.bydAcceso && window.bydAcceso.leer(); return !!a && a.tipo === 'gerencia' } catch (e) { return false }
  }
  function mesDeHoy() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) }

  // Totales de un grupo de campañas. El costo por lead usa solo lo gastado en campañas que trajeron leads.
  function sumar(lista) {
    var t = { n: lista.length, gasto: 0, leads: 0, gastoConLeads: 0 }
    lista.forEach(function (c) { t.gasto += c.gasto; t.leads += c.leads; if (c.leads) t.gastoConLeads += c.gasto })
    t.cpl = t.leads ? t.gastoConLeads / t.leads : 0
    return t
  }

  // La meta es la que se escribió en Marketing (se guarda en el equipo); si no hay, el promedio del reporte.
  function leerMeta() {
    var v = 0
    try { v = Number(localStorage.getItem('bydMktMeta')) || 0 } catch (e) {}
    if (v) return { valor: v, propia: true }
    return { valor: Math.round(sumar(M.agrupar(reporte.filas)).cpl), propia: false }
  }

  function contraMeta(id, cpl, meta) {
    var e = $(id)
    if (!e) return
    if (!cpl || !meta) { e.className = 'pct-badge neutral'; e.textContent = ''; return }
    var dif = Math.round((cpl - meta) / meta * 100)
    e.className = 'pct-badge ' + (dif > 0 ? 'down' : 'up')   // en costo, estar arriba de la meta es malo
    e.textContent = dif === 0 ? 'en la meta' : Math.abs(dif) + '% ' + (dif > 0 ? 'sobre' : 'bajo') + ' la meta'
  }

  var NUMEROS = ['mkgLeads', 'mkgActivas', 'mkgCpl', 'mkgInversion', 'mkLeads', 'mkCpl', 'mkInversion', 'mkActivas']
  function vaciar(texto) {
    NUMEROS.forEach(function (id) { poner(id, '–') })
    ;['mkgLeadsSub', 'mkgActivasSub', 'mkgInversionSub', 'mkLeadsSub', 'mkInversionSub', 'mkActivasSub', 'mkgCplPct', 'mkCplPct'].forEach(function (id) { poner(id, '') })
    ;['mkCurva', 'mkRevisar', 'mkMejores', 'mkZonas'].forEach(function (id) { html(id, '<p class="note">Sin datos.</p>') })
    poner('mkTendencia', '')
    poner('mkgNota', texto)
    poner('mkNota', texto)
  }

  function fila(c, color) {
    return '<div class="bar-row"><div class="top"><span class="name" title="' + esc(c.n) + '">' + esc(c.corto) + '</span>' +
      '<span class="count" style="color:' + color + ';white-space:nowrap">' + plata(c.cpl) + '</span></div>' +
      '<div style="font-size:11px;color:var(--gris-medio)">' + num(c.leads) + ' leads · ' + plata(c.gasto) + ' invertidos</div></div>'
  }

  // Leads de cada día del tramo (los días sin datos del reporte quedan en cero).
  function curva(filas, desde, hasta) {
    var por = {}
    filas.forEach(function (f) { if (esLead(f)) por[f.d] = (por[f.d] || 0) + f.r })
    var dias = []
    for (var d = desde; d <= hasta; d = masDias(d, 1)) dias.push(d)
    var max = Math.max.apply(null, [1].concat(dias.map(function (d) { return por[d] || 0 })))
    var w = Math.max(320, dias.length * 22), h = 118, arriba = 16, abajo = 18, alto = h - arriba - abajo
    var paso = (w - 20) / Math.max(1, dias.length - 1)
    var puntos = dias.map(function (d, i) { return { x: dias.length > 1 ? 10 + i * paso : w / 2, y: arriba + alto - (por[d] || 0) / max * alto, v: por[d] || 0, d: d } })
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="display:block;width:100%;height:auto;max-height:170px" role="img" aria-label="Leads por día">' +
      '<polyline fill="none" stroke="#1565D8" stroke-width="2" points="' + puntos.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1) }).join(' ') + '"></polyline>' +
      puntos.map(function (p) {
        return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3" fill="#1565D8"><title>' + dm(p.d) + ': ' + p.v + ' leads</title></circle>' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 6).toFixed(1) + '" font-size="8.5" fill="#4A4A4A" text-anchor="middle">' + p.v + '</text>' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (h - 4) + '" font-size="8.5" fill="#8C8C8C" text-anchor="middle">' + Number(p.d.slice(8)) + '</text>'
      }).join('') + '</svg>'
  }

  // Últimos 7 días con datos contra los 7 anteriores (puede cruzar al mes anterior).
  function tendencia(hasta, desdeReporte) {
    var ini = masDias(hasta, -6), antesIni = masDias(hasta, -13)
    if (antesIni < desdeReporte) return 'Todavía no hay 14 días de datos para comparar semanas.'
    var a = sumar(M.agrupar(reporte.filas.filter(function (f) { return f.d >= ini && f.d <= hasta })))
    var b = sumar(M.agrupar(reporte.filas.filter(function (f) { return f.d >= antesIni && f.d < ini })))
    var dif = b.leads ? Math.round((a.leads - b.leads) / b.leads * 100) : 0
    var cambio = !b.leads || !dif ? '' : ', <strong style="color:' + (dif > 0 ? 'var(--verde-dm)' : 'var(--rojo)') + '">' + (dif > 0 ? '▲ ' : '▼ ') + Math.abs(dif) + '% ' + (dif > 0 ? 'más' : 'menos') + '</strong>'
    return 'Del ' + dm(ini) + ' al ' + dm(hasta) + ' entraron <strong>' + num(a.leads) + ' leads</strong>' + cambio + ' que los 7 días anteriores (' + num(b.leads) + ').' +
      (a.cpl ? ' Cada uno costó <strong>' + plata(a.cpl) + '</strong>' + (b.cpl ? ' (antes ' + plata(b.cpl) + ')' : '') + '.' : '')
  }

  function dibujar() {
    if (!esGerencia()) return
    if (!reporte) { vaciar(fallo || (leido ? 'Todavía no hay ningún reporte cargado. Se carga desde Marketing.' : 'Cargando…')); return }
    var todas = reporte.filas.filter(function (f) { return f.d && f.h })
    var total = M.resumen(todas)
    var nombreMes = MESES[Number(mes.slice(5, 7)) - 1] + ' ' + mes.slice(0, 4)
    var primero = mes + '-01', ultimo = masDias(masDias(primero, 32).slice(0, 7) + '-01', -1)
    var porDia = todas.every(function (f) { return f.d === f.h })
    // Si el reporte viene sumado por tramos, solo entran los tramos que caen enteros dentro del mes.
    var filas = todas.filter(function (f) { return f.d >= primero && f.h <= ultimo })
    if (!filas.length) {
      vaciar('El último reporte cargado va del ' + dm(total.desde) + ' al ' + dm(total.hasta) + ' y no tiene datos ' + (porDia ? 'de ' : 'por día de ') + nombreMes + '.')
      return
    }
    var tramo = M.resumen(filas)
    // El estado (activa o finalizada) es el del reporte completo, no el del mes elegido.
    var activa = {}
    M.agrupar(todas).forEach(function (c) { activa[c.n] = c.activa })
    var camp = M.agrupar(filas)
    camp.forEach(function (c) { c.activa = activa[c.n] })
    var activas = camp.filter(function (c) { return c.activa })
    var t = sumar(camp), ta = sumar(activas), meta = leerMeta()

    // Tarjeta de General
    poner('mkgLeads', num(t.leads)); poner('mkgLeadsSub', num(ta.leads) + ' de campañas activas')
    poner('mkgActivas', ta.n); poner('mkgActivasSub', 'de ' + t.n + ' con gasto en el mes')
    poner('mkgCpl', t.cpl ? plata(t.cpl) : '–'); contraMeta('mkgCplPct', t.cpl, meta.valor)
    poner('mkgInversion', millones(ta.gasto)); poner('mkgInversionSub', 'de ' + millones(t.gasto) + ' invertidos en el mes')

    // Solapa Marketing
    poner('mkLeads', num(t.leads)); poner('mkLeadsSub', num(ta.leads) + ' de campañas activas')
    poner('mkCpl', t.cpl ? plata(t.cpl) : '–'); contraMeta('mkCplPct', t.cpl, meta.valor)
    poner('mkInversion', millones(t.gasto)); poner('mkInversionSub', millones(ta.gasto) + ' en campañas activas')
    poner('mkActivas', ta.n); poner('mkActivasSub', 'de ' + t.n + ' con gasto en el mes')
    html('mkTendencia', porDia ? tendencia(tramo.hasta, total.desde) : '')
    html('mkCurva', porDia ? curva(filas, primero, tramo.hasta) : '<p class="note">Para ver la curva, cargá en Marketing un reporte por día.</p>')

    var caras = activas.filter(function (c) { return c.leads >= 10 && c.cpl > meta.valor * 1.15 }).sort(function (a, b) { return b.cpl - a.cpl })
    var mejores = activas.filter(function (c) { return c.leads >= 10 && c.cpl <= meta.valor * 1.15 }).sort(function (a, b) { return a.cpl - b.cpl }).slice(0, 3)
    var sinLeads = sumar(activas.filter(function (c) { return !c.leads }))
    html('mkRevisar', (caras.length ? caras.map(function (c) { return fila(c, 'var(--rojo)') }).join('') : '<p class="note">Ninguna campaña activa está cara.</p>') +
      (sinLeads.n ? '<p class="note">Además hay ' + sinLeads.n + (sinLeads.n === 1 ? ' campaña activa' : ' campañas activas') + ' sin leads (' + plata(sinLeads.gasto) + ' invertidos).</p>' : ''))
    html('mkMejores', mejores.length ? mejores.map(function (c) { return fila(c, 'var(--verde-dm)') }).join('') : '<p class="note">Ninguna campaña activa está en la meta con al menos 10 leads.</p>')

    var zonas = {}
    camp.forEach(function (c) { var z = M.zonaDe(c.n); (zonas[z] || (zonas[z] = [])).push(c) })
    html('mkZonas', '<table style="width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums">' +
      '<tr style="color:var(--gris-medio);font-size:10.5px;text-transform:uppercase"><th style="text-align:left;padding:4px 0">Zona</th><th style="text-align:right">Inversión</th><th style="text-align:right">Leads</th><th style="text-align:right">Por lead</th></tr>' +
      Object.keys(zonas).map(function (z) { var s = sumar(zonas[z]); s.z = z; return s }).sort(function (a, b) { return b.gasto - a.gasto }).map(function (s) {
        return '<tr style="border-top:1px solid var(--gris-claro)"><td style="padding:7px 0;font-weight:700">' + esc(s.z) + '</td><td style="text-align:right">' + millones(s.gasto) + '</td><td style="text-align:right">' + num(s.leads) + '</td><td style="text-align:right;font-weight:700">' + (s.cpl ? plata(s.cpl) : '–') + '</td></tr>'
      }).join('') + '</table>')

    var viejo = total.hasta < masDias(new Date().toISOString().slice(0, 10), -7)
    var nota = 'Del ' + dm(tramo.desde) + ' al ' + dm(tramo.hasta) + ' según el último reporte cargado en Marketing. Meta: ' + plata(meta.valor) + ' por lead' +
      (meta.propia ? '.' : ' (promedio del reporte; podés fijar la tuya en Marketing).') + (viejo ? ' El reporte tiene más de una semana: conviene cargar uno nuevo.' : '')
    poner('mkgNota', nota + ' Los leads son los de las campañas, no los del CRM.')
    poner('mkNota', nota)
  }

  function leer() {
    if (cargando || !M || !esGerencia() || document.body.classList.contains('gate-locked')) return
    if (leido && Date.now() - leido < REFRESCO_MS) return
    cargando = true
    M.leer().then(function (j) {
      reporte = j.vacio ? null : j
      fallo = ''
    }).catch(function (e) {
      fallo = 'No se pudo leer el reporte de Marketing: ' + e.message
    }).then(function () {
      cargando = false
      leido = Date.now()
      dibujar()
    })
  }

  // Muestra u oculta todo lo de Marketing según quién entró.
  function aplicar() {
    var si = esGerencia()
    var boton = document.querySelector('.tab-btn[data-tab="marketing"]'), tarjeta = $('tarjetaMktGeneral')
    if (boton) boton.style.display = si ? '' : 'none'
    if (tarjeta) tarjeta.style.display = si ? '' : 'none'
    if (!si) {
      if (boton && boton.classList.contains('active')) {
        var general = document.querySelector('.tab-btn[data-tab="general"]')
        if (general) general.click()
      }
      return
    }
    leer()
  }

  function iniciar() {
    mes = mesDeHoy()
    var aplicarMes = function () {
      mes = $('dfAnio').value + '-' + ('0' + $('dfMes').value).slice(-2)
      dibujar()
    }
    ;['dfAplicar', 'dfHoy'].forEach(function (id) { if ($(id)) $(id).addEventListener('click', aplicarMes) })
    var ver = $('mkgVer')
    if (ver) ver.addEventListener('click', function () {
      var boton = document.querySelector('.tab-btn[data-tab="marketing"]')
      if (boton) { boton.click(); window.scrollTo(0, 0) }
    })
    vaciar('Cargando…')
    aplicar()
    // El acceso se marca al entrar (después de cargar la página): se vuelve a mirar cuando se abre la puerta.
    new MutationObserver(aplicar).observe(document.body, { attributes: true, attributeFilter: ['class'] })
    document.addEventListener('visibilitychange', function () { if (!document.hidden) leer() })
  }

  window.bydTableroMarketing = { aplicar: aplicar }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar)
  else iniciar()
})()
