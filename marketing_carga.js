// Carga del reporte de campañas (exportación de Meta Ads, .csv o .xlsx).
// Lo usan Marketing (marketing.html) e Importar reportes. Se guarda SOLO el último reporte cargado:
// cada carga reemplaza por completo a la anterior, sin importar las fechas que traiga.
(function () {
  var SUPA_URL = 'https://mgicnwnvtfkrxmkmewnt.supabase.co'
  var SUPA_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1naWNud252dGZrcnhta21ld250Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk1Nzk5MDIsImV4cCI6MjEwNTE1NTkwMn0.GLWN_wI6Q_6Qu1EGi02oPNrL9wgTj-zbGsJCoIE-HQE'
  var APPS_URL = 'https://script.google.com/macros/s/AKfycbzTYBoM56BBMj2B-8hUG_MIuOh7r5qG4qq2sGlTRM-y6QyFm0XHqgE6XUG5OQB022iy/exec'
  var APPS_KEY = 'i4uH92SO1sFyNYi8PJ2dsGb9LDM-Xoq3'
  var db = null

  function llamar(accion, extra) {
    if (!db && window.supabase) db = window.supabase.createClient(SUPA_URL, SUPA_ANON)
    if (!db) return Promise.reject(new Error('No se pudo cargar el acceso del hub. Recargá la página.'))
    return db.auth.getSession().then(function (r) {
      var ses = r && r.data && r.data.session
      if (!ses) throw new Error('Tu sesión venció. Volvé a entrar a la app.')
      var cuerpo = { key: APPS_KEY, action: accion, token: ses.access_token }
      Object.keys(extra || {}).forEach(function (k) { cuerpo[k] = extra[k] })
      return fetch(APPS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo) })
    }).then(function (r) { return r.json() }).then(function (j) {
      if (!j || j.error) throw new Error(j && j.error ? j.error : 'El servidor no devolvió datos.')
      // Si la versión publicada del servidor todavía no conoce estas acciones, responde otra cosa.
      if (j.ok !== true) throw new Error('El servidor todavía no tiene publicada la función de Marketing.')
      return j
    })
  }

  function limpio(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim() }

  // CSV con comillas y saltos de línea dentro de un campo; detecta coma o punto y coma.
  function leerCsv(texto) {
    texto = texto.replace(/^﻿/, '')
    var primera = texto.split(/\r?\n/)[0] || ''
    var sep = (primera.split(';').length > primera.split(',').length) ? ';' : ','
    var filas = [], fila = [], campo = '', dentro = false
    for (var i = 0; i < texto.length; i++) {
      var c = texto[i]
      if (dentro) {
        if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++ } else dentro = false }
        else campo += c
      } else if (c === '"') dentro = true
      else if (c === sep) { fila.push(campo); campo = '' }
      else if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = '' }
      else if (c !== '\r') campo += c
    }
    if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila) }
    return filas
  }

  function numero(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0
    var s = String(v == null ? '' : v).replace(/[^\d.,-]/g, '')
    if (!s) return 0
    if (s.indexOf(',') !== -1 && s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    var n = Number(s)
    return isFinite(n) ? n : 0
  }

  function fecha(v) {
    if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2) + '-' + ('0' + v.getDate()).slice(-2)
    var s = String(v == null ? '' : v).trim()
    var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (iso) return iso[1] + '-' + iso[2] + '-' + iso[3]
    var dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
    if (dmy) return dmy[3] + '-' + ('0' + dmy[2]).slice(-2) + '-' + ('0' + dmy[1]).slice(-2)
    return ''
  }

  // Columnas del reporte: la primera que coincida (sin acentos ni mayúsculas).
  var COLUMNAS = {
    d: [/^inicio del informe/], h: [/^fin del informe/],
    c: [/^nombre de la campana/], e: [/^entrega de la campana/],
    i: [/^indicador de resultado$/, /^indicador de resultados?$/], r: [/^resultados$/],
    g: [/^importe gastado/], im: [/^impresiones/], al: [/^alcance/], cl: [/^clics en el enlace/],
    f: [/^fin$/, /^finalizacion/], ini: [/^inicio$/, /^comienzo$/, /^fecha de inicio/],
    p: [/^presupuesto/], tp: [/^tipo de presupuesto/],
    // Solo aparecen si en Meta se exporta con "Desglose > Por tiempo".
    dia: [/^dia$/], sem: [/^semana$/], mes: [/^mes$/]
  }

  function aFilas(matriz) {
    if (!matriz.length) throw new Error('El archivo está vacío.')
    var cab = -1
    for (var k = 0; k < Math.min(matriz.length, 15); k++) {
      var n = (matriz[k] || []).map(limpio)
      if (n.some(function (x) { return /^nombre de la campana/.test(x) })) { cab = k; break }
    }
    if (cab === -1) throw new Error('No parece un reporte de campañas de Meta: falta la columna "Nombre de la campaña".')
    var nombres = matriz[cab].map(limpio)
    var idx = {}
    Object.keys(COLUMNAS).forEach(function (key) {
      var lista = COLUMNAS[key]
      for (var a = 0; a < lista.length && idx[key] === undefined; a++) {
        for (var b = 0; b < nombres.length; b++) {
          // "Presupuesto..." no debe tomar "Tipo de presupuesto..."
          if (lista[a].test(nombres[b])) { idx[key] = b; break }
        }
      }
    })
    var faltan = []
    if (idx.g === undefined) faltan.push('Importe gastado')
    if (idx.r === undefined) faltan.push('Resultados')
    if (idx.i === undefined) faltan.push('Indicador de resultado')
    if (faltan.length) throw new Error('Al reporte le faltan columnas: ' + faltan.join(', ') + '. Volvé a exportarlo desde Meta con esas columnas.')
    var cabeceraGasto = String(matriz[cab][idx.g])
    var moneda = (cabeceraGasto.match(/\(([A-Z]{3})\)/) || [])[1] || 'ARS'

    var filas = []
    for (var j = cab + 1; j < matriz.length; j++) {
      var fila = matriz[j] || []
      var v = function (key) { return idx[key] === undefined ? '' : fila[idx[key]] }
      var nombre = String(v('c') == null ? '' : v('c')).trim()
      if (!nombre) continue
      // Con desglose por tiempo, el período de la fila es el del desglose y no el del informe entero.
      var d = fecha(v('d')), h = fecha(v('h'))
      var dia = fecha(v('dia'))
      if (dia) { d = dia; h = dia }
      else {
        var tramo = String(v('sem') || v('mes') || '').match(/\d{4}-\d{2}-\d{2}/g)
        if (tramo) { d = tramo[0]; h = tramo[1] || tramo[0] }
      }
      filas.push({
        d: d, h: h, c: nombre, e: String(v('e') || '').trim(), i: String(v('i') || '').trim(),
        r: numero(v('r')), g: numero(v('g')), im: numero(v('im')), al: numero(v('al')), cl: numero(v('cl')),
        f: fecha(v('f')), ini: fecha(v('ini')), p: numero(v('p')), tp: String(v('tp') || '').trim()
      })
    }
    if (!filas.length) throw new Error('El reporte no tiene campañas.')
    return { filas: filas, moneda: moneda }
  }

  function parsear(file) {
    return file.arrayBuffer().then(function (buf) {
      var matriz
      if (/\.csv$/i.test(file.name)) {
        var texto = new TextDecoder('utf-8').decode(buf)
        if (texto.indexOf('�') !== -1) texto = new TextDecoder('windows-1252').decode(buf)
        matriz = leerCsv(texto)
      } else {
        if (!window.XLSX) throw new Error('No se pudo cargar el lector de Excel. Probá con el archivo .csv.')
        var wb = window.XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: true })
        matriz = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' })
      }
      var r = aFilas(matriz)
      r.archivo = file.name
      return r
    })
  }

  // Un resultado es "lead" solo si es un formulario o una conversación iniciada. Las visitas a la
  // página (campañas de tráfico) NO son leads y se cuentan aparte.
  function claseResultado(indicador) {
    var s = String(indicador || '').toLowerCase()
    if (!s) return ''
    if (/messaging|conversation/.test(s)) return 'whatsapp'
    if (/lead/.test(s)) return 'formulario'
    if (/landing_page|link_click|page_view/.test(s)) return 'trafico'
    return 'otro'
  }

  function resumen(filas) {
    var nombres = {}, gasto = 0, leads = 0
    filas.forEach(function (x) {
      nombres[x.c] = true
      gasto += x.g
      var k = claseResultado(x.i)
      if (k === 'whatsapp' || k === 'formulario') leads += x.r
    })
    var desde = filas.map(function (x) { return x.d }).filter(Boolean).sort()[0] || ''
    var hasta = filas.map(function (x) { return x.h }).filter(Boolean).sort().pop() || ''
    return { campanias: Object.keys(nombres).length, gasto: gasto, leads: leads, desde: desde, hasta: hasta }
  }

  // Una fila por campaña (solo las que gastaron), con su estado, costo por lead y nombre corto.
  // La usan Marketing y el Tablero, para que los dos muestren los mismos números.
  function agrupar(filas) {
    var por = {}
    var hoy = new Date().toISOString().slice(0, 10)
    filas.forEach(function (f) {
      var c = por[f.c] || (por[f.c] = { n: f.c, gasto: 0, leads: 0, visitas: 0, ultimo: '', estadoMeta: '', fin: '', form: false })
      c.gasto += f.g
      var k = claseResultado(f.i)
      if (k === 'whatsapp' || k === 'formulario') { c.leads += f.r; if (k === 'formulario') c.form = true }
      if (k === 'trafico') c.visitas += f.r
      if (f.h >= c.ultimo) { c.ultimo = f.h; c.estadoMeta = f.e }
      if (f.f > c.fin) c.fin = f.f
    })
    return Object.keys(por).map(function (k) { return por[k] }).filter(function (c) { return c.gasto > 0 }).map(function (c) {
      c.activa = !(/completed|inactive|archived|deleted/i.test(c.estadoMeta) || (c.fin && c.fin < hoy))
      c.cpl = c.leads ? c.gasto / c.leads : null
      var partes = c.n.split('|').map(function (p) { return p.trim() }).filter(function (p) { return p && !/^(BYD|BYD ?VD|CBO|ABO|C\.POT.*)$/i.test(p) && !/^TR[ÁA]FICO/i.test(p) })
      c.corto = partes.map(function (p) { return /^SR$/i.test(p) ? 'SAN RAFAEL' : p }).join(' · ') + (c.form ? ' · Formulario' : '')
      return c
    })
  }

  function zonaDe(n) {
    var s = String(n).toUpperCase()
    if (/MENDOZA|\bMZA\b/.test(s)) return 'Mendoza'
    if (/SAN JUAN/.test(s)) return 'San Juan'
    if (/SAN LUIS/.test(s)) return 'San Luis'
    if (/NEUQU/.test(s)) return 'Neuquén'
    if (/SAN RAFAEL|(^|[|\s])SR([|\s]|$)/.test(s)) return 'San Rafael'
    return 'Sin zona'
  }

  window.bydMarketing = {
    agrupar: agrupar,
    zonaDe: zonaDe,
    parsear: parsear,
    aFilas: aFilas,
    leerCsv: leerCsv,
    claseResultado: claseResultado,
    resumen: resumen,
    leer: function () { return llamar('mktLeer') },
    guardar: function (filas, archivo) { return llamar('mktGuardar', { filas: filas, archivo: archivo }) }
  }
})()
