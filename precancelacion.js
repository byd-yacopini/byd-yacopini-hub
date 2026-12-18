// Calculadora de Créditos: solapa "Precancelación".
//
// calculadora_creditos.html la regenera la sincronización: no se reescribe, se le suma la solapa desde acá
// (la carga tema.js). No guarda nada: el crédito que se simula no queda cargado y las condiciones de cada banco no se editan desde la pantalla.
;(function () {
  'use strict'

  var IVA = 0.21

  // Relevado el 17/12/2026 en la web de cada banco. Regla del Banco Central (Protección de usuarios, 2.3.2.1):
  // la cancelación TOTAL no paga comisión pasado el mayor entre el 25% del plazo y 180 días.
  var BANCOS = {
    SANTANDER: { n: 'Santander', total: 5, parcial: 5, nota: 'Se hace en sucursal. Si adelantó la próxima cuota, hay que esperar a que venza.' },
    BBVA: { n: 'BBVA', total: 5, parcial: 5, nota: 'La cancelación total se hace en sucursal. La prenda se pide por Banca Online 24 h después, tarda unos 2 meses y se levanta en el Registro Automotor.' },
    ICBC: { n: 'ICBC', total: 5, parcial: 5, duda: 'parcial', nota: 'El porcentaje de la cancelación parcial falta confirmarlo con ICBC.' },
    BNA: { n: 'BNA · Cartera abierta', total: 4, parcial: 4, soloPlazo: true, nota: 'Un pago parcial acorta el plazo; la cuota sigue igual desde el mes siguiente.' },
    BNA_SUELDO: { n: 'BNA · Haberes (cobra sueldo)', total: 4, parcial: 4, soloPlazo: true, duda: 'total y parcial', nota: 'Los términos dicen que hay comisión pero no el porcentaje: falta confirmarlo con BNA.' }
  }

  var bancos = BANCOS
  var tasas = [] // filas de "Tasas Vigentes"
  var plazos = [] // opciones del selector de plazo, en el mismo orden
  var PLAZOS = [12, 18, 24, 36, 48, 60, 72] // por si la planilla no carga
  var serieUva = [] // valores diarios del Banco Central, del más nuevo al más viejo
  var pasos = [] // precancelaciones que decide el cliente: { cuota, monto, todo }
  var ultimo = null // última simulación, para redibujar el gráfico y leerlo al pasar el dedo
  var COLOR_SIN = '#eb6834', COLOR_CON = '#2a78d6'

  function $(id) { return document.getElementById(id) }
  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML.replace(/"/g, '&quot;') }
  function plata(n) { return '$ ' + Math.round(n).toLocaleString('es-AR') }
  // "25.000.000" y "25000000" son 25 millones; la coma es el decimal. En tasas y UVA también vale el punto decimal.
  function monto(s) { return parseFloat(String(s || '').replace(/[^\d,]/g, '').replace(',', '.')) || 0 }
  function decimal(s) { s = String(s || '').trim(); if (s.indexOf(',') !== -1) s = s.replace(/\./g, '').replace(',', '.'); return parseFloat(s) || 0 }

  function clave(c) {
    var b = String(c.banco || '').toUpperCase().trim()
    if (b.indexOf('BNA') === 0) return b === 'BNA_SUELDO' || /HABERES/i.test(c.linea || '') ? 'BNA_SUELDO' : 'BNA'
    return b
  }

  // ---- fechas ----
  function dia(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])) }
  function iso(d) { return d.toISOString().slice(0, 10) }
  function hoy() { var d = new Date(); return iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))) }
  function fecha(s) { return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) }
  function masDias(s, n) { return iso(new Date(dia(s).getTime() + n * 86400000)) }
  function diasEntre(a, b) { return Math.round((dia(b) - dia(a)) / 86400000) }
  function masMeses(s, n) {
    var d = dia(s), m = d.getUTCMonth() + n
    var tope = new Date(Date.UTC(d.getUTCFullYear(), m + 1, 0)).getUTCDate()
    return iso(new Date(Date.UTC(d.getUTCFullYear(), m, Math.min(d.getUTCDate(), tope))))
  }
  // Primer día en que la cancelación total no paga comisión.
  function sinComisionDesde(c) {
    var cuarto = Math.ceil(diasEntre(c.alta, masMeses(c.alta, c.plazo)) * 0.25)
    return masDias(c.alta, Math.max(180, cuarto))
  }

  // ---- cuentas (sistema francés, igual que la Calculadora) ----
  function cuotaPura(saldo, i, n) { return i ? saldo * i * Math.pow(1 + i, n) / (Math.pow(1 + i, n) - 1) : saldo / n }
  function cuotasVencidas(c, al) {
    var k = 0
    while (k < c.plazo && masMeses(c.alta, k + 1) <= al) k++
    return k
  }
  // En UVA todo se calcula en UVAs y se pasa a pesos con la UVA del día de la cancelación.
  function unidades(c) {
    var uva = c.modalidad === 'UVA' && c.uvaAlta > 0 && c.uvaHoy > 0
    return { capital: uva ? c.monto / c.uvaAlta : c.monto, pesos: uva ? c.uvaHoy : 1, conUva: uva }
  }

  // Recorre el crédito cuota por cuota, adelantando al pagar la cuota que indica cada paso.
  function simular(c, lista, modo) {
    var u = unidades(c), b = bancos[clave(c)], i = c.tna / 1200, n = c.plazo
    var cuota = cuotaPura(u.capital, i, n), saldo = u.capital, total = 0, comisiones = 0
    var meses = [{ cuota: 0, antes: saldo * u.pesos, saldo: saldo * u.pesos }], eventos = [], desde = sinComisionDesde(c), porCuota = {}
    lista.forEach(function (p) {
      if (!(p.cuota >= 1 && p.cuota < n && (p.todo || p.monto > 0))) return
      var g = porCuota[p.cuota] || (porCuota[p.cuota] = { monto: 0, todo: false })
      g.monto += p.monto || 0
      g.todo = g.todo || p.todo
    })
    for (var m = 1; m <= n && saldo > 0.005; m++) {
      var interes = saldo * i, amort = m === n ? saldo : Math.min(saldo, cuota - interes)
      var pagoCuota = amort + interes * (1 + IVA)
      saldo -= amort
      total += pagoCuota
      var antes = Math.max(0, saldo)
      var g = porCuota[m]
      if (g && saldo > 0.005) {
        var x = g.todo ? saldo : Math.min(saldo, g.monto / u.pesos), todo = x >= saldo - 0.005
        if (todo) x = saldo
        var al = masMeses(c.alta, m), libre = todo && al >= desde
        var com = x * (todo ? (libre ? 0 : b.total) : b.parcial) / 100 * (1 + IVA)
        total += x + com
        comisiones += com
        saldo -= x
        eventos.push({ m: m, fecha: al, adelanto: x * u.pesos, comision: com * u.pesos, paga: (x + com) * u.pesos, saldo: Math.max(0, saldo) * u.pesos, todo: todo, libre: libre })
        if (modo === 'cuota' && !b.soloPlazo && saldo > 0.005) cuota = cuotaPura(saldo, i, n - m)
      }
      meses.push({ cuota: pagoCuota * u.pesos, antes: antes * u.pesos, saldo: Math.max(0, saldo) * u.pesos })
    }
    return { meses: meses, total: total * u.pesos, plazo: meses.length - 1, comisiones: comisiones * u.pesos, eventos: eventos, desde: desde, conUva: u.conUva }
  }

  // ---- formulario ----
  function campo(id, etiqueta, extra, ancho) {
    return '<div class="pc-campo' + (ancho ? ' pc-ancho' : '') + '" id="pcw-' + id + '"><label for="pc-' + id + '">' + etiqueta + '</label>' + extra + '</div>'
  }
  function input(id, tipo, ph, modo) { return '<input class="form-control" id="pc-' + id + '" type="' + tipo + '"' + (ph ? ' placeholder="' + ph + '"' : '') + (modo ? ' inputmode="' + modo + '"' : '') + '>' }

  function armazon() {
    return '<div class="pc">' +
      '<div class="pc-col">' +
      '<div class="pc-caja"><h3>Cargar un crédito</h3>' +
      '<button type="button" class="pc-btn" id="pc-traer">Traer lo que está en la Calculadora</button>' +
      '<p class="pc-aviso pc-ambar" id="pc-sintasas" style="display:none">No pude leer las Tasas Vigentes: completá la tasa a mano.</p>' +
      '<p class="pc-aviso pc-ambar" id="pc-sinuva" style="display:none">No pude traer la UVA del Banco Central: cargá los dos valores a mano.</p>' +
      '<div class="pc-grilla">' +
      campo('banco', 'Banco', '<select class="form-control" id="pc-banco"></select>', true) +
      campo('linea', 'Línea de crédito', '<select class="form-control" id="pc-linea"></select>', true) +
      campo('modalidad', 'Tipo', '<select class="form-control" id="pc-modalidad"></select>') +
      campo('plazo', 'Plazo', '<select class="form-control" id="pc-plazo"></select>') +
      // La tasa la pone Tasas Vigentes; sólo se puede escribir si la planilla no carga (ver cargarTasas).
      campo('tna', 'TNA %', '<input class="form-control" id="pc-tna" type="text" inputmode="decimal" readonly>') +
      campo('monto', 'Monto financiado ($)', input('monto', 'text', 'Ej: 25.000.000', 'numeric')) +
      campo('alta', 'Fecha de otorgamiento', input('alta', 'date')) +
      // Sólo se ve el valor de hoy. El del otorgamiento sale solo de la fecha; el campo aparece si el Banco Central no responde.
      campo('uvaHoy', 'Valor UVA hoy ($)', '<input class="form-control" id="pc-uvaHoy" type="text" inputmode="decimal" readonly>') +
      campo('uvaAlta', 'Valor UVA al otorgar', input('uvaAlta', 'text', 'Ej: 1.500', 'decimal')) +
      '</div></div>' +
      '<div class="pc-caja"><h3>Qué quiere hacer</h3>' +
      '<p class="pc-sub">Armá las precancelaciones que piensa hacer el cliente. Cada una se paga junto con la cuota que elijas.</p>' +
      '<div class="pc-grilla">' + campo('modo', 'Al adelantar', '<select class="form-control" id="pc-modo"><option value="plazo">Acortar el plazo</option><option value="cuota">Bajar la cuota</option></select>', true) + '</div>' +
      '<div id="pc-plan"></div>' +
      '<div class="pc-botones"><button type="button" class="pc-btn" data-pc="agregar">+ Precancelación</button><button type="button" class="pc-btn" data-pc="todo">+ Cancelar todo</button></div>' +
      '<div class="pc-serie"><h4>Armar una serie repetida</h4><div class="pc-grilla">' +
      campo('cada', 'Cada cuántos meses', input('cada', 'number', 'Ej: 6')) +
      campo('desde', 'Desde la cuota', input('desde', 'number', 'Ej: 6')) +
      campo('cuanto', 'Monto de cada una ($)', input('cuanto', 'text', 'Ej: 1.000.000', 'numeric'), true) +
      '</div><div class="pc-botones"><button type="button" class="pc-btn" data-pc="serie">Armar serie</button></div></div>' +
      '<div class="pc-botones pc-sep"><button type="button" class="pc-btn" id="pc-nuevo">Limpiar</button></div></div>' +
      '</div>' +
      '<div class="pc-col">' +
      '<div class="pc-caja" id="pc-resultado"></div>' +
      '</div></div>'
  }

  // ---- opciones de Tasas Vigentes ----
  function unicos(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i }) }
  function num(n) { return n || n === 0 ? String(n).replace('.', ',') : '' }

  function llenar(id, opciones, elegido) {
    var s = $(id)
    s.innerHTML = opciones.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>' }).join('')
    if (opciones.some(function (o) { return String(o[0]) === String(elegido) })) s.value = elegido
    s.disabled = !opciones.length
  }
  function mismas(a) { return a.map(function (x) { return [x, x] }) }

  // Arma banco → línea → tipo → plazo y completa la tasa. "q" es lo que se quiere dejar elegido.
  function armarOpciones(q) {
    var lista = unicos(tasas.map(function (t) { return t.banco }))
    if (!lista.length) lista = ['SANTANDER', 'BBVA', 'ICBC', 'BNA +']
    if (q.banco && lista.indexOf(q.banco) === -1) lista.push(q.banco)
    llenar('pc-banco', mismas(lista), q.banco)

    var delBanco = tasas.filter(function (t) { return t.banco === $('pc-banco').value })
    var lineas = unicos(delBanco.map(function (t) { return t.linea }))
    if (q.linea && lineas.indexOf(q.linea) === -1) lineas.push(q.linea)
    llenar('pc-linea', mismas(lineas), q.linea)

    var deLinea = delBanco.filter(function (t) { return t.linea === $('pc-linea').value })
    var tipos = unicos(deLinea.map(function (t) { return t.modalidad }))
    if (!tipos.length) tipos = ['FIJA', 'UVA']
    llenar('pc-modalidad', tipos.map(function (m) { return [m, m === 'UVA' ? 'UVA' : 'Tasa fija'] }), q.modalidad)

    plazos = deLinea.filter(function (t) { return t.modalidad === $('pc-modalidad').value })
    if (!plazos.length) plazos = PLAZOS.map(function (p) { return { plazo: p } })
    if (q.plazo && !plazos.some(function (f) { return f.plazo === q.plazo })) plazos = plazos.concat({ plazo: q.plazo })
    plazos.sort(function (a, b) { return a.plazo - b.plazo })

    var exacto = -1, parecido = -1
    plazos.forEach(function (f, i) {
      if (f.plazo !== q.plazo) return
      if (parecido < 0) parecido = i
      if (exacto < 0 && f.tna === q.tna) exacto = i
    })
    var elegido = exacto >= 0 ? exacto : Math.max(parecido, 0)
    llenar('pc-plazo', plazos.map(function (f, i) {
      // Hay líneas con dos tasas para el mismo plazo: se distinguen en la lista.
      var repetido = plazos.filter(function (g) { return g.plazo === f.plazo }).length > 1
      return [i, f.plazo + ' meses' + (repetido ? ' · TNA ' + num(f.tna) + '%' : '')]
    }), elegido)

    if (q.tna != null) $('pc-tna').value = num(q.tna)
    else if (plazos[elegido].tna != null) $('pc-tna').value = num(plazos[elegido].tna)
  }

  function elegirEnCascada(id) {
    var q = { plazo: (plazos[$('pc-plazo').value] || {}).plazo }
    if (id === 'pc-plazo') {
      var f = plazos[$('pc-plazo').value]
      if (f && f.tna != null) $('pc-tna').value = num(f.tna)
      return
    }
    q.banco = $('pc-banco').value
    if (id !== 'pc-banco') q.linea = $('pc-linea').value
    if (id === 'pc-modalidad') q.modalidad = $('pc-modalidad').value
    armarOpciones(q)
  }

  // La misma planilla publicada que usa la solapa "Tasas Vigentes".
  function cargarTasas() {
    var codigo = Array.prototype.map.call(document.scripts, function (s) { return s.textContent }).join('\n')
    var url = (codigo.match(/TASAS_SHEET_CSV_URL\s*=\s*'(https:[^']+)'/) || [])[1]
    var fallo = function () { $('pc-sintasas').style.display = ''; $('pc-tna').readOnly = false }
    if (!url) { fallo(); return }
    fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text() }).then(function (texto) {
      tasas = texto.split(/\r\n|\n|\r/).slice(1).map(function (l) {
        var p = l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(function (x) { return x.trim().replace(/^"|"$/g, '').trim() })
        return { banco: p[0], linea: p[1], modalidad: /uva/i.test(p[2]) ? 'UVA' : 'FIJA', plazo: parseInt(p[3], 10), tna: parseFloat(String(p[4]).replace('%', '').replace(',', '.')) }
      }).filter(function (t) { return t.banco && t.linea && t.plazo && !isNaN(t.tna) })
      if (!tasas.length) { fallo(); return }
      armarOpciones({})
      calcular()
    }).catch(fallo)
  }

  function uvaDe(f) {
    for (var i = 0; i < serieUva.length; i++) if (serieUva[i].fecha <= f) return serieUva[i].valor
    return 0
  }
  function cargarUva() {
    var fallo = function () { $('pc-sinuva').setAttribute('data-fallo', '1'); $('pc-uvaHoy').readOnly = false; calcular() }
    fetch('https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/31?limit=3000', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json() }).then(function (j) {
      var r = (j.results || [])[0] || {}
      serieUva = (r.detalle || []).filter(function (d) { return d.fecha && d.valor > 0 }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1 })
      if (!serieUva.length) { fallo(); return }
      $('pc-uvaHoy').value = num(uvaDe(hoy()))
      calcular()
    }).catch(fallo)
  }

  function delForm() {
    return {
      banco: $('pc-banco').value, linea: $('pc-linea').value, modalidad: $('pc-modalidad').value,
      tna: decimal($('pc-tna').value), monto: monto($('pc-monto').value), plazo: (plazos[$('pc-plazo').value] || {}).plazo || 0,
      alta: $('pc-alta').value, modo: $('pc-modo').value,
      plan: pasos.map(function (p) { return { cuota: p.cuota, monto: p.monto, todo: p.todo } }),
      uvaAlta: serieUva.length ? uvaDe($('pc-alta').value) : decimal($('pc-uvaAlta').value),
      uvaHoy: serieUva.length ? uvaDe(hoy()) : decimal($('pc-uvaHoy').value)
    }
  }
  function limpiar() {
    armarOpciones({})
    $('pc-monto').value = $('pc-cada').value = $('pc-desde').value = $('pc-cuanto').value = $('pc-uvaAlta').value = ''
    $('pc-alta').value = hoy()
    $('pc-modo').value = 'plazo'
    $('pc-uvaHoy').value = serieUva.length ? num(uvaDe(hoy())) : ''
    pasos = []
    dibujarPlan()
  }

  function aviso(t, tono) { return '<p class="pc-aviso' + (tono ? ' pc-' + tono : '') + '">' + t + '</p>' }
  function pesos(n) { return n ? Math.round(n).toLocaleString('es-AR') : '' }

  function dibujarPlan() {
    $('pc-plan').innerHTML = pasos.map(function (p, i) {
      return '<div class="pc-paso"><div class="pc-campo"><label>Cuota n°</label><input class="form-control" type="number" min="1" data-paso="' + i + '" data-c="cuota" value="' + (p.cuota || '') + '"></div>' +
        '<div class="pc-campo"><label>Adelanta ($)</label><input class="form-control" inputmode="numeric" data-paso="' + i + '" data-c="monto" value="' + (p.todo ? '' : pesos(p.monto)) + '"' + (p.todo ? ' disabled placeholder="Todo lo que debe"' : ' placeholder="Ej: 1.000.000"') + '></div>' +
        '<label class="pc-todo"><input type="checkbox" data-paso="' + i + '" data-c="todo"' + (p.todo ? ' checked' : '') + '> Todo</label>' +
        '<button type="button" class="pc-quitar" data-pc="quitar" data-n="' + i + '" aria-label="Quitar">×</button>' +
        '<span class="pc-nota" id="pc-nota-' + i + '"></span></div>'
    }).join('') || '<p class="pc-sub" style="margin-top:10px">Todavía no hay precancelaciones.</p>'
  }

  function anotarPasos(c, r) {
    pasos.forEach(function (p, i) {
      var e = $('pc-nota-' + i), t = '', mal = false
      if (!e) return
      if (!(p.cuota >= 1)) { t = 'Indicá en qué cuota.'; mal = true }
      else if (p.cuota >= c.plazo) { t = 'El crédito tiene ' + c.plazo + ' cuotas: poné una anterior.'; mal = true }
      else if (r && p.cuota > r.plazo) { t = 'No se aplica: para esa cuota ya está cancelado.'; mal = true }
      else if (c.alta) t = 'Se paga el ' + fecha(masMeses(c.alta, p.cuota))
      e.textContent = t
      e.classList.toggle('pc-t-ambar', mal)
    })
  }

  function cuotaSugerida(c) {
    var ultima = pasos.length ? pasos[pasos.length - 1].cuota : 0
    var desde = ultima ? ultima + 6 : (cuotasVencidas(c, hoy()) || 5) + 1
    return Math.max(1, Math.min(desde, c.plazo - 1))
  }

  function agregarPaso(todo) {
    var c = delForm()
    if (!c.plazo || !c.alta) return
    var cuota = cuotaSugerida(c)
    if (todo) { // la primera cuota que ya cancela sin comisión
      var desde = sinComisionDesde(c)
      cuota = Math.max(1, cuotasVencidas(c, hoy()) + 1)
      while (cuota < c.plazo - 1 && masMeses(c.alta, cuota) < desde) cuota++
    }
    var anterior = pasos.filter(function (p) { return !p.todo }).pop()
    pasos.push({ cuota: cuota, monto: todo ? 0 : (anterior ? anterior.monto : 0), todo: todo })
    pasos.sort(function (a, b) { return a.cuota - b.cuota })
    dibujarPlan()
  }

  function armarSerie() {
    var c = delForm()
    var cada = parseInt($('pc-cada').value, 10), desde = parseInt($('pc-desde').value, 10) || cada, cuanto = monto($('pc-cuanto').value)
    if (!(cada >= 1) || !cuanto || !c.plazo || !c.monto) { alert('Para armar la serie completá el monto del crédito, cada cuántos meses y el monto de cada precancelación.'); return }
    pasos = []
    for (var m = desde; m < c.plazo; m += cada) pasos.push({ cuota: m, monto: cuanto, todo: false })
    var r = simular(c, pasos, $('pc-modo').value) // las que caen después de cancelado no hacen falta
    pasos = pasos.filter(function (p) { return p.cuota <= r.plazo })
    dibujarPlan()
  }

  // ---- resultado ----
  function calcular() {
    var c = delForm()
    var b = bancos[clave(c)]
    var sinUva = $('pc-sinuva').hasAttribute('data-fallo')
    $('pcw-uvaHoy').style.display = c.modalidad === 'UVA' ? '' : 'none'
    $('pcw-uvaAlta').style.display = c.modalidad === 'UVA' && sinUva ? '' : 'none'
    $('pc-sinuva').style.display = c.modalidad === 'UVA' && sinUva ? '' : 'none'
    $('pc-modo').disabled = !!(b && b.soloPlazo)
    if (b && b.soloPlazo) { $('pc-modo').value = 'plazo'; c.modo = 'plazo' }

    var caja = $('pc-resultado')
    ultimo = null
    var falta = []
    if (!c.monto) falta.push('el monto')
    if (!c.plazo) falta.push('el plazo')
    if (!c.tna && $('pc-tna').value.trim() === '') falta.push('la tasa')
    if (!c.alta) falta.push('la fecha de otorgamiento')
    if (!b || falta.length) {
      anotarPasos(c, null)
      caja.innerHTML = '<h3>Comparación</h3>' + (b ? aviso('Completá ' + falta.join(', ') + '.') : aviso('No tengo las condiciones de precancelación de ' + esc(c.banco) + '.', 'rojo'))
      return
    }

    var sin = simular(c, [], 'plazo'), con = simular(c, c.plan, c.modo)
    var hay = con.eventos.length > 0, ahorro = sin.total - con.total, antes = sin.plazo - con.plazo
    anotarPasos(c, con)
    ultimo = { c: c, sin: sin, con: hay ? con : null }

    var fin = function (r) { return r.plazo + ' meses<small>' + fecha(masMeses(c.alta, r.plazo)).slice(3) + '</small>' }
    var fila = function (t, a, z) { return '<tr><th>' + t + '</th><td>' + a + '</td><td>' + (hay ? z : '—') + '</td></tr>' }
    var h = '<h3>Con y sin precancelar · ' + esc(b.n) + '</h3>' +
      '<table class="pc-comp"><tr><th></th><th><i style="background:' + COLOR_SIN + '"></i>Sin precancelar</th><th><i style="background:' + COLOR_CON + '"></i>Con precancelar</th></tr>' +
      fila('Paga en total', plata(sin.total), plata(con.total)) +
      fila('Termina en', fin(sin), fin(con)) +
      fila('Comisiones con IVA', plata(0), plata(con.comisiones))
    if (hay && c.modo === 'cuota') {
      var m = con.eventos[con.eventos.length - 1].m + 1
      if (con.meses[m]) h += fila('Cuota n° ' + m, plata(sin.meses[m].cuota), plata(con.meses[m].cuota))
    }
    h += '</table>'

    if (hay) {
      h += '<div class="pc-grande' + (ahorro < 0 ? ' pc-peor' : '') + '"><span>' + (ahorro < 0 ? 'Gasta de más' : 'Se ahorra') + '</span><strong>' + plata(Math.abs(ahorro)) + '</strong>' +
        '<span>' + (antes > 0 ? 'y termina ' + antes + (antes === 1 ? ' mes antes' : ' meses antes') : 'en el mismo plazo') + '</span></div>'
    } else h += aviso('Agregá una precancelación para comparar.', 'ambar')

    h += '<h4 class="pc-titulo">Lo que debe de capital, mes a mes</h4><div class="pc-grafico" id="pc-grafico"></div>'

    if (hay) {
      h += '<div class="pc-scroll"><table class="pc-detalle"><tr><th>Cuota</th><th>Fecha</th><th>Adelanta</th><th>Comisión + IVA</th><th>Queda debiendo</th></tr>' +
        con.eventos.map(function (e) {
          return '<tr><td>' + e.m + '</td><td>' + fecha(e.fecha) + '</td><td>' + plata(e.adelanto) + '</td><td>' + (e.libre ? 'Sin cargo' : plata(e.comision)) + '</td><td>' + plata(e.saldo) + '</td></tr>'
        }).join('') + '</table></div>'
    }

    h += aviso('La cancelación total no paga comisión desde el <strong>' + fecha(sin.desde) + '</strong>. Las parciales pagan siempre.')
    if (c.modalidad === 'UVA') h += sin.conUva
      ? aviso('Crédito UVA: todo está expresado en pesos con la UVA de hoy, sin inflación futura.', 'ambar')
      : aviso('Falta el valor de la UVA: los montos están en pesos del día del otorgamiento, no en pesos de hoy.', 'ambar')
    if (b.duda && (b.duda !== 'parcial' || con.eventos.some(function (e) { return !e.todo }))) h += aviso('Porcentaje sin confirmar (' + b.duda + ').', 'ambar')
    h += aviso(esc(b.nota)) + aviso('Es una estimación para orientar al cliente: suma pesos de distintos meses sin ajustar por inflación y no incluye seguro. El monto exacto lo da la liquidación del banco.')
    caja.innerHTML = h
    graficar()
  }

  // ---- gráfico ----
  function millones(n) { return !n ? '$ 0' : '$ ' + (n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' }

  function graficar() {
    var caja = $('pc-grafico')
    if (!caja || !ultimo) return
    var sin = ultimo.sin, con = ultimo.con, W = Math.max(260, caja.clientWidth || 500), H = 270
    var izq = 56, der = 16, arr = 22, aba = 34, ancho = W - izq - der, alto = H - arr - aba
    var tope = sin.meses[0].saldo
    var base = Math.pow(10, Math.floor(Math.log(tope / 4) / Math.LN10))
    var salto = [1, 2, 2.5, 5, 10].map(function (k) { return k * base }).filter(function (v) { return v >= tope / 4 })[0]
    var max = salto * Math.ceil(tope / salto)
    var x = function (m) { return izq + ancho * m / sin.plazo }
    var y = function (v) { return arr + alto * (1 - v / max) }
    var linea = function (r, color) {
      return '<path fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linejoin="round" d="' +
        r.meses.map(function (p, m) {
          var px = x(m).toFixed(1)
          // Al adelantar, la deuda cae de golpe en esa cuota.
          return (m ? 'L' : 'M') + px + ' ' + y(p.antes).toFixed(1) + (p.antes - p.saldo > 0.5 ? 'L' + px + ' ' + y(p.saldo).toFixed(1) : '')
        }).join('') + '"/>'
    }
    var punto = function (m, v, color, radio) { return '<circle cx="' + x(m) + '" cy="' + y(v) + '" r="' + radio + '" fill="' + color + '" stroke="#fff" stroke-width="2"/>' }
    var texto = function (tx, ty, t, ancla, clase) { return '<text x="' + tx + '" y="' + ty + '" text-anchor="' + ancla + '"' + (clase ? ' class="' + clase + '"' : '') + '>' + t + '</text>' }

    var s = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Deuda de capital mes a mes, con y sin precancelaciones">'
    for (var v = 0; v <= max + 1; v += salto) s += '<line x1="' + izq + '" x2="' + (W - der) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="pc-rejilla"/>' + texto(izq - 6, y(v) + 4, millones(v), 'end')
    var cada = sin.plazo <= 24 ? (ancho < 300 ? 6 : 3) : sin.plazo <= 48 ? (ancho < 300 ? 12 : 6) : 12
    for (var m = 0; m <= sin.plazo; m += cada) s += texto(x(m), H - 18, m, 'middle')
    s += texto(izq + ancho / 2, H - 3, 'Meses', 'middle')
    s += linea(sin, COLOR_SIN) + punto(sin.plazo, 0, COLOR_SIN, 5)
    if (con) {
      s += linea(con, COLOR_CON)
      con.eventos.forEach(function (e) { s += punto(e.m, con.meses[e.m].saldo, COLOR_CON, 4) })
      s += punto(con.plazo, 0, COLOR_CON, 5)
    }
    // En qué mes queda sin deuda cada opción.
    s += texto(x(sin.plazo), y(0) - 10, sin.plazo + ' meses', 'end', 'pc-final')
    if (con && con.plazo < sin.plazo) {
      var cerca = x(sin.plazo) - x(con.plazo) < 90
      // A la derecha del punto, que es donde no pasa la línea; si las dos terminan cerca, más arriba.
      s += texto(x(con.plazo) + (cerca ? 0 : 6), y(0) - (cerca ? 26 : 10), con.plazo + ' meses', cerca ? 'middle' : 'start', 'pc-final')
    }
    s += '<line id="pc-guia" class="pc-guia" y1="' + arr + '" y2="' + (arr + alto) + '" style="display:none"/></svg>'
    caja.innerHTML = s + '<div class="pc-globo" style="display:none"></div>'
    caja.pcEscala = { izq: izq, ancho: ancho, W: W }
  }

  function leerGrafico(e) {
    var caja = e.target.closest && e.target.closest('.pc-grafico')
    var globo = document.querySelector('#pc-grafico .pc-globo'), guia = $('pc-guia')
    if (!globo || !guia || !ultimo) return
    if (!caja) { globo.style.display = guia.style.display = 'none'; return }
    var esc_ = caja.pcEscala, px = e.clientX - caja.getBoundingClientRect().left
    var m = Math.max(0, Math.min(ultimo.sin.plazo, Math.round((px - esc_.izq) / esc_.ancho * ultimo.sin.plazo)))
    var gx = esc_.izq + esc_.ancho * m / ultimo.sin.plazo
    guia.setAttribute('x1', gx)
    guia.setAttribute('x2', gx)
    guia.style.display = ''
    var con = ultimo.con
    globo.innerHTML = '<b>Mes ' + m + ' · ' + fecha(masMeses(ultimo.c.alta, m)).slice(3) + '</b>' +
      '<span><i style="background:' + COLOR_SIN + '"></i>Sin, debe: ' + plata(ultimo.sin.meses[m].saldo) + '</span>' +
      (con ? '<span><i style="background:' + COLOR_CON + '"></i>Con, debe: ' + plata(m > con.plazo ? 0 : con.meses[m].saldo) + '</span>' : '')
    globo.style.display = ''
    globo.style.left = Math.max(0, Math.min(esc_.W - globo.offsetWidth, gx - globo.offsetWidth / 2)) + 'px'
  }

  // Toma banco, tipo, plazo, tasa y monto de la solapa Calculadora.
  function traer() {
    var texto = function (id) { var e = $(id); return e ? e.textContent.trim() : '' }
    var banco = ($('sel-banco') || {}).value, linea = ($('sel-linea') || {}).value
    var plazo = parseInt(texto('lblPlazo'), 10), tna = parseFloat(texto('lblTasa'))
    var total = monto(($('inp-monto') || {}).value)
    if (!plazo || isNaN(tna) || !total) { alert('Primero armá la simulación en la solapa Calculadora (banco, línea, plazo y monto).'); return }
    armarOpciones({ banco: banco, linea: linea, modalidad: $('modUva') && $('modUva').checked ? 'UVA' : 'FIJA', plazo: plazo, tna: tna })
    var q = parseFloat(texto('lblQuebranto'))
    if (q > 0 && $('qAutofinanciacion') && $('qAutofinanciacion').checked) total = total / (1 - q / 100)
    $('pc-monto').value = Math.round(total).toLocaleString('es-AR')
    if (!$('pc-alta').value) $('pc-alta').value = hoy()
    calcular()
  }

  var CSS = '.pc{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;padding:16px;max-width:1100px;margin:0 auto;align-items:start}' +
    '@media(max-width:860px){.pc{grid-template-columns:minmax(0,1fr)}}' +
    '.pc-col{display:flex;flex-direction:column;gap:16px;min-width:0}' +
    '.pc-caja{background:var(--blanco,#fff);border:1px solid var(--gris-claro,#d4d4d4);border-radius:12px;padding:16px}' +
    '.pc-caja h3{margin:0 0 10px;font-size:15px}.pc-caja h4{margin:0 0 6px;font-size:13px}' +
    '.pc-grilla{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:10px}' +
    '.pc-ancho{grid-column:1/-1}.pc-campo label{display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.3px;color:var(--gris-medio,#8c8c8c);margin-bottom:4px}' +
    '.pc-campo .form-control{width:100%;box-sizing:border-box;font-size:16px}' +
    '.pc-campo .form-control[readonly]{background:var(--gris-fondo,#f2f2f2);border-style:dashed;cursor:default;font-weight:700}' +
    '.pc-botones{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}' +
    '.pc-btn{font:inherit;font-size:13px;font-weight:700;padding:10px 14px;border-radius:8px;border:1px solid var(--gris-claro,#d4d4d4);background:transparent;color:inherit;cursor:pointer}' +
    '.pc-sub{font-size:12px;color:var(--gris-medio,#8c8c8c);margin:0 0 10px;line-height:1.45}' +
    '.pc-grande{background:#0a0a0a;color:#fff;border-radius:10px;padding:14px;text-align:center;margin-bottom:10px}.pc-grande span{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.5px;opacity:.75}.pc-grande strong{font-size:28px;font-variant-numeric:tabular-nums}' +
    '.pc-fila{display:flex;justify-content:space-between;gap:12px;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.18)}.pc-fila strong{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.pc-botones.pc-sep{padding-top:12px;border-top:2px solid rgba(128,128,128,.25)}' +
    '.pc-paso{display:grid;grid-template-columns:80px minmax(0,1fr) auto 34px;gap:8px;align-items:end;margin-top:10px}.pc-nota{grid-column:1/-1;font-size:11.5px;color:var(--gris-medio,#8c8c8c);margin-top:-4px}.pc-nota.pc-t-ambar{color:#a66a00}' +
    '.pc-todo{display:flex;align-items:center;gap:5px;font-size:12.5px;font-weight:700;height:42px;cursor:pointer}' +
    '.pc-quitar{height:42px;border:1px solid var(--gris-claro,#d4d4d4);border-radius:8px;background:transparent;color:inherit;font-size:20px;cursor:pointer}' +
    '.pc-serie{margin-top:14px;padding-top:12px;border-top:1px solid rgba(128,128,128,.25)}.pc-serie h4{margin:0}' +
    // La calculadora le pone 700px de ancho mínimo a todas las tablas.
    '.pc-comp,.pc-detalle{min-width:0!important}' +
    '.pc-comp,.pc-detalle{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}.pc-comp{font-size:13px;margin-bottom:12px}' +
    '.pc-comp td,.pc-comp th{padding:6px 0 6px 8px;text-align:right;border-bottom:1px solid rgba(128,128,128,.18);vertical-align:top}.pc-comp th:first-child{text-align:left;padding-left:0;font-weight:400}.pc-comp tr:first-child th{font-size:11px;font-weight:700}.pc-comp td{font-weight:700}.pc-comp small{display:block;font-weight:400;color:var(--gris-medio,#8c8c8c)}' +
    '.pc-comp i,.pc-globo i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px}' +
    '.pc-titulo{margin:14px 0 4px!important}.pc-grafico{position:relative;touch-action:pan-y}.pc-grafico svg{display:block;font-size:11px;fill:var(--gris-medio,#777)}.pc-grafico .pc-final{font-weight:700;fill:var(--negro,#0a0a0a)}.pc-rejilla{stroke:rgba(128,128,128,.2)}.pc-guia{stroke:rgba(128,128,128,.7);stroke-dasharray:3 3}' +
    '.pc-globo{position:absolute;top:0;pointer-events:none;background:#0a0a0a;color:#fff;border-radius:8px;padding:8px 10px;font-size:12px;white-space:nowrap}.pc-globo b,.pc-globo span{display:block}' +
    '.pc-scroll{overflow:auto;max-height:260px;margin-top:10px}.pc-detalle{font-size:12px}.pc-detalle th{text-align:right;font-size:10.5px;text-transform:uppercase;color:var(--gris-medio,#8c8c8c);padding:4px 0 4px 8px}.pc-detalle td{text-align:right;padding:5px 0 5px 8px;border-top:1px solid rgba(128,128,128,.18);white-space:nowrap}.pc-detalle th:first-child,.pc-detalle td:first-child{text-align:left;padding-left:0}' +
    '.pc-grande.pc-peor{background:#8a1f1f}.pc-grande span+strong+span{margin-top:2px}' +
    '.pc-opcion{margin-top:12px}' +
    '.pc-aviso{font-size:12.5px;line-height:1.45;margin:10px 0 0;color:var(--gris-medio,#8c8c8c)}' +
    '.pc-verde,.pc-ambar,.pc-rojo{color:#1a1a1a;border-radius:8px;padding:10px 12px}.pc-verde{background:#e6f4e7}.pc-ambar{background:#fff3d6}.pc-rojo{background:#fbeaea}' +
    '.pc-t-ambar{color:#a66a00;font-weight:700}'

  function iniciar() {
    var barra = document.querySelector('.tabs-bar')
    if (!barra || $('view-precancel')) return
    var estilo = document.createElement('style')
    estilo.textContent = CSS
    document.head.appendChild(estilo)

    var boton = document.createElement('button')
    boton.className = 'tab-btn'
    boton.setAttribute('data-view', 'precancel')
    boton.textContent = 'Precancelación'
    barra.insertBefore(boton, barra.querySelector('[data-view="ayuda"]'))

    var vista = document.createElement('div')
    vista.className = 'view'
    vista.id = 'view-precancel'
    vista.innerHTML = armazon()
    var ultima = document.getElementById('view-ayuda')
    if (ultima) ultima.parentNode.insertBefore(vista, ultima)
    else barra.parentNode.appendChild(vista)

    boton.addEventListener('click', function () {
      document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active') })
      document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active') })
      boton.classList.add('active')
      vista.classList.add('active')
      graficar() // recién ahora se conoce el ancho
    })
    window.addEventListener('resize', graficar)
    vista.addEventListener('pointermove', leerGrafico)
    vista.addEventListener('pointerdown', leerGrafico)

    armarOpciones({})
    $('pc-alta').value = hoy()
    dibujarPlan()
    vista.addEventListener('input', function (e) {
      if (/^pc-(banco|linea|modalidad|plazo)$/.test(e.target.id)) elegirEnCascada(e.target.id)
      var i = e.target.getAttribute('data-paso')
      if (i !== null && pasos[i]) {
        var campo_ = e.target.getAttribute('data-c')
        if (campo_ === 'todo') { pasos[i].todo = e.target.checked; dibujarPlan() }
        else pasos[i][campo_] = campo_ === 'cuota' ? parseInt(e.target.value, 10) || 0 : monto(e.target.value)
      }
      calcular()
    })
    vista.addEventListener('change', function (e) {
      // Al salir del campo, los montos quedan con puntos de miles.
      if (e.target.getAttribute('data-c') === 'monto' || /^pc-(monto|cuanto)$/.test(e.target.id)) e.target.value = pesos(monto(e.target.value))
      calcular()
    })
    vista.addEventListener('click', function (e) {
      var b = e.target.closest('button')
      if (!b) return
      var accion = b.getAttribute('data-pc'), n = Number(b.getAttribute('data-n'))
      if (b.id === 'pc-traer') { traer(); return }
      if (b.id === 'pc-nuevo') limpiar()
      else if (accion === 'agregar' || accion === 'todo') agregarPaso(accion === 'todo')
      else if (accion === 'quitar') { pasos.splice(n, 1); dibujarPlan() }
      else if (accion === 'serie') armarSerie()
      else return
      calcular()
    })

    calcular()
    cargarTasas()
    cargarUva()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar)
  else iniciar()
})()
