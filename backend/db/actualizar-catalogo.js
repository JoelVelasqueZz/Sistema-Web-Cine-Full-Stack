// Pone al día una base LOCAL: cartelera, estrenos, funciones, reseñas y compras de ejemplo.
//
//   node db/actualizar-catalogo.js            (usa backend/.env.localdb)
//   DB_PORT=5439 node db/actualizar-catalogo.js
//
// - No toca la tabla `usuarios`: las compras, reseñas y favoritas se reparten entre los que ya existen.
// - Reemplaza todo lo demás que depende de la cartelera (películas, estrenos, funciones, órdenes,
//   puntos, historial, favoritas, reseñas, canjes, alertas y auditoría). Haz un respaldo antes si te importa.
// - Las fechas se calculan desde hoy, así que al repetirlo siempre quedan funciones para los próximos 14 días.
// - Todo va en una sola transacción: si algo falla, la base queda como estaba.
// - Solo acepta servidores locales. No está pensado para producción.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env.localdb') });
const { randomUUID } = require('crypto');
const { Pool } = require('pg');
const { PELICULAS, ESTRENOS, RESENAS, SUGERENCIAS } = require('./catalogo');

const HOST = process.env.DB_HOST || 'localhost';
if (!['localhost', '127.0.0.1', '::1'].includes(HOST)) {
  console.error(`Este script solo corre contra una base local (DB_HOST es "${HOST}").`);
  process.exit(1);
}

const DIAS_FUTUROS = 14;
const DIAS_VENTAS = 75;

// Salas: capacidad = filas x asientos, igual que en seatController (las últimas filas son VIP)
const SALAS = [
  { nombre: 'Sala IMAX', formato: 'IMAX', precio: 8, filas: 8, ancho: 12, vip: 3, abre: 11 * 60 },
  { nombre: 'Sala Premium', formato: '4DX', precio: 8.5, filas: 7, ancho: 10, vip: 3, abre: 12 * 60 },
  { nombre: 'Sala VIP', formato: '2D', precio: 9, filas: 6, ancho: 8, vip: 2, abre: 14 * 60 },
  { nombre: 'Sala 1', formato: '2D', precio: 5.5, filas: 6, ancho: 10, vip: 2, abre: 11 * 60 + 20 },
  { nombre: 'Sala 2', formato: '3D', precio: 6.5, filas: 8, ancho: 12, vip: 3, abre: 11 * 60 + 40 },
  { nombre: 'Sala 3', formato: '2D', precio: 5.5, filas: 6, ancho: 8, vip: 2, abre: 12 * 60 + 10 },
  { nombre: 'Sala 4', formato: '2D', precio: 5.5, filas: 6, ancho: 10, vip: 2, abre: 11 * 60 },
  { nombre: 'Sala 5', formato: '2D', precio: 5.5, filas: 6, ancho: 10, vip: 2, abre: 12 * 60 + 30 }
];

// ---------- utilidades ----------
let semilla = 20261223;            // azar repetible
const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));
const uno = lista => lista[Math.floor(azar() * lista.length)];
const porPeso = (lista, peso) => {
  let r = azar() * lista.reduce((s, x) => s + peso(x), 0);
  for (const x of lista) if ((r -= peso(x)) <= 0) return x;
  return lista[lista.length - 1];
};
const baraja = lista => lista.map(x => [azar(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const dos = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const marca = d => `${iso(d)} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
const mas = (d, dias) => { const x = new Date(d); x.setDate(x.getDate() + dias); return x; };
const minutos = dur => { const m = dur.match(/(\d+)h (\d+)/); return +m[1] * 60 + +m[2]; };

const AHORA = new Date();
const HOY = new Date(AHORA.getFullYear(), AHORA.getMonth(), AHORA.getDate());

/** Inserta muchas filas de una vez. */
async function insertar(c, tabla, columnas, filas) {
  const porLote = Math.floor(60000 / columnas.length);
  for (let i = 0; i < filas.length; i += porLote) {
    const lote = filas.slice(i, i + porLote);
    const valores = lote.map((_, f) => `(${columnas.map((_, k) => `$${f * columnas.length + k + 1}`).join(',')})`).join(',');
    await c.query(`INSERT INTO ${tabla} (${columnas.join(',')}) VALUES ${valores}`, lote.flat());
  }
}

/** Programación de un día: llena cada sala sin que dos funciones se pisen y reparte los horarios según `peso`. */
const deuda = new Map();   // funciones que le "faltan" a cada película; pasa de un día al siguiente
function programar(dia, peliculas) {
  const fecha = iso(dia);
  const finde = [0, 5, 6].includes(dia.getDay());
  const enCartelera = peliculas.filter(p => p.estreno <= fecha);
  const total = enCartelera.reduce((s, p) => s + p.peso, 0);
  const puestos = SALAS.map(s => ({ s, t: s.abre }));
  const funciones = [];
  for (;;) {
    const libre = puestos.filter(x => x.t <= (finde ? 22 * 60 + 40 : 21 * 60 + 50)).sort((a, b) => a.t - b.t)[0];
    if (!libre) break;
    const { s, t } = libre;
    const encaja = p =>
      (s.formato === '2D' || p.gran || (s.formato === '3D' && p.genero === 'Animación')) &&
      (p.publico !== 'familiar' || t <= 18 * 60 + 30) && (p.publico !== 'noche' || t >= 15 * 60 + 30) &&
      (s.nombre !== 'Sala VIP' || p.publico !== 'familiar');
    const opciones = enCartelera.filter(encaja);
    if (!opciones.length) { libre.t += 30; continue; }
    enCartelera.forEach(p => deuda.set(p, (deuda.get(p) || 0) + p.peso / total));
    // Va la que más funciones debe; antes de las 18:30 las familiares tienen preferencia
    const p = opciones.map(p => [deuda.get(p) + (p.publico === 'familiar' ? .5 : 0) + azar() * .25, p]).sort((a, b) => b[0] - a[0])[0][1];
    deuda.set(p, deuda.get(p) - 1);
    funciones.push({
      id: randomUUID(), pelicula: p, fecha, hora: `${dos(Math.floor(t / 60))}:${dos(t % 60)}`, sala: s, precio: s.precio,
      inicio: new Date(`${fecha}T${dos(Math.floor(t / 60))}:${dos(t % 60)}`), ocupados: new Set()
    });
    libre.t = Math.ceil((t + minutos(p.duracion) + 20) / 10) * 10;
  }
  return funciones;
}

const letra = i => String.fromCharCode(65 + i);
const esVip = (s, fila) => fila >= s.filas - s.vip;

/** Asientos juntos en una fila; prefiere el centro y las filas de atrás. */
function sentar(f, cuantos, vip) {
  const { filas, ancho } = f.sala;
  const opciones = [];
  for (let fila = 0; fila < filas; fila++) {
    if (vip !== undefined && esVip(f.sala, fila) !== vip) continue;
    for (let n = 1; n + cuantos - 1 <= ancho; n++) {
      const refs = Array.from({ length: cuantos }, (_, k) => letra(fila) + (n + k));
      if (refs.some(r => f.ocupados.has(r))) continue;
      const centro = Math.abs(n + (cuantos - 1) / 2 - (ancho + 1) / 2) / ancho;
      opciones.push([centro * 2 + Math.abs(fila - filas * .62) / filas + azar() * .9, refs]);
    }
  }
  if (!opciones.length) return null;
  const refs = opciones.sort((a, b) => a[0] - b[0])[0][1];
  refs.forEach(r => f.ocupados.add(r));
  return refs;
}

(async () => {
  const pool = new Pool({
    host: HOST, port: +(process.env.DB_PORT || 5433), user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || undefined, database: process.env.DB_NAME || 'cine_local'
  });
  const c = await pool.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  try {
    await c.query('BEGIN');

    const usuarios = await q(`SELECT id, nombre, email, role, fecha_registro FROM usuarios WHERE is_active ORDER BY id`);
    if (!usuarios.length) throw new Error('No hay usuarios. Corre primero db/seed.js.');
    const ajustes = Object.fromEntries((await q('SELECT clave, valor FROM configuracion_sistema')).map(r => [r.clave, +r.valor]));
    const pct = (k, def) => (Number.isFinite(ajustes[k]) ? ajustes[k] : def);

    // Puntos que cada usuario tenía sin contar compras (bienvenida, referidos, carga inicial): se conservan
    const base = Object.fromEntries((await q(`
      SELECT pu.usuario_id id, GREATEST(pu.total_ganados - COALESCE((SELECT SUM(t.puntos) FROM transacciones_puntos t
        WHERE t.usuario_id = pu.usuario_id AND t.tipo = 'ganancia' AND t.concepto LIKE 'Compra -%'), 0), 0)::int n
      FROM puntos_usuario pu`)).map(r => [r.id, r.n]));

    // ---------- limpiar ----------
    for (const t of ['ordenes', 'productos_bar', 'recompensas']) await c.query(`ALTER TABLE ${t} DISABLE TRIGGER USER`);
    await c.query(`TRUNCATE orden_items_peliculas, orden_items_bar, ordenes, asientos, funciones_cine, favoritas, historial,
      comentarios_reacciones, respuestas_comentarios, comentarios, canjes_recompensas, transacciones_puntos,
      alertas_sistema, auditoria_sistema, peliculas, proximos_estrenos RESTART IDENTITY`);
    await c.query(`DELETE FROM productos_bar WHERE nombre LIKE 'Prueba CRUD%'`);
    await c.query(`DELETE FROM recompensas WHERE nombre LIKE 'Prueba CRUD%'`);

    // ---------- películas y estrenos ----------
    // La web las lista por fecha_creacion descendente: la primera del catálogo queda arriba
    for (const [i, p] of PELICULAS.entries()) {
      const creada = marca(new Date(+mas(new Date(p.estreno + 'T09:00'), -21) - i * 60000));
      p.id = (await q(`INSERT INTO peliculas (titulo,sinopsis,poster,fecha_estreno,estudio,genero,anio,duracion,rating,director,trailer,fecha_creacion,fecha_actualizacion)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12) RETURNING id`,
        [p.titulo, p.sinopsis, p.poster, p.estreno, p.estudio, p.genero, p.anio, p.duracion, p.rating, p.director, p.trailer, creada]))[0].id;
    }
    await insertar(c, 'proximos_estrenos',
      ['titulo', 'sinopsis', 'poster', 'fecha_estreno', 'estudio', 'genero', 'director', 'trailer', 'duracion', 'actores'],
      ESTRENOS.filter(e => e.estreno > iso(HOY)).map(e => [e.titulo, e.sinopsis, e.poster, e.estreno, e.estudio, e.genero, e.director, e.trailer, e.duracion, e.actores]));

    // ---------- programación ----------
    const dias = new Map();
    for (let d = -DIAS_VENTAS; d < DIAS_FUTUROS; d++) dias.set(iso(mas(HOY, d)), programar(mas(HOY, d), PELICULAS));

    // Boletos vendidos en taquilla: llenan las salas según la película, la hora y lo cerca que esté la función
    for (const [fecha, funciones] of dias) {
      const faltan = Math.round((new Date(fecha + 'T00:00') - HOY) / 864e5);
      if (faltan < 0) continue;
      for (const f of funciones) {
        const h = f.inicio.getHours();
        const hora = h >= 18 && h <= 21 ? 1 : h >= 15 ? .75 : .45;
        const interes = Math.min(1, .25 + f.pelicula.peso / 11);
        const meta = f.sala.filas * f.sala.ancho * Math.min(.9, hora * interes * ([.85, .6, .42, .3, .22, .15, .1, .07, .05][faltan] ?? .03) * (.75 + azar() * .5));
        while (f.ocupados.size < meta) if (!sentar(f, porPeso([1, 2, 3, 4], n => [1, 5, 2, 2][n - 1]))) break;
      }
    }

    // ---------- compras ----------
    const productos = await q(`SELECT p.id, p.nombre, p.precio::float precio, p.categoria, p.es_combo, p.descuento::float descuento, p.imagen,
        COALESCE((SELECT json_agg(json_build_object('nombre', t.nombre, 'precio', t.precio::float) ORDER BY t.precio) FROM producto_tamanos t WHERE t.producto_id = p.id), '[]') tamanos,
        COALESCE((SELECT json_agg(json_build_object('nombre', e.nombre, 'precio', e.precio::float) ORDER BY e.id) FROM producto_extras e WHERE e.producto_id = p.id), '[]') extras
      FROM productos_bar p WHERE p.disponible AND NOT COALESCE(p.eliminado, false) ORDER BY p.id`);
    const gusto = p => (p.es_combo ? 3.2 : /palomitas/i.test(p.nombre) ? 2.6 : p.categoria.toLowerCase() === 'bebidas' ? 1.6 : 1);

    const clientes = usuarios.filter(u => u.role !== 'admin');
    const cupos = [21, 16, 13, 11, 9, 7];
    const compras = [];
    [...clientes, ...usuarios.filter(u => u.role === 'admin')].forEach((u, i) => {
      const desde = Math.max(+new Date(u.fecha_registro), +mas(HOY, -DIAS_VENTAS + 2));
      const antiguedad = (AHORA - desde) / 864e5;
      const n = antiguedad < 7 ? 3 : u.role === 'admin' ? 4 : cupos[i % cupos.length];
      for (let k = 0; k < n; k++) {
        // Más compras recientes y más en fin de semana
        let t;
        do { t = new Date(+AHORA - Math.pow(azar(), 1.45) * (AHORA - desde)); t.setHours(porPeso([10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21], h => (h >= 16 ? 3 : 1)), entre(0, 59), entre(0, 59)); }
        while (t > AHORA || +t < desde || (![0, 5, 6].includes(t.getDay()) && azar() < .35));
        compras.push({ u, t });
      }
    });
    // Que hoy siempre haya movimiento en el panel
    const minutosHoy = Math.max(30, (AHORA - HOY) / 60000 - 20);
    compras.filter(x => +new Date(x.u.fecha_registro) < +HOY).sort((a, b) => b.t - a.t).filter((x, i, l) => l.findIndex(y => y.u === x.u) === i).slice(0, 5)
      .forEach((x, i) => { x.t = new Date(+AHORA - (12 + (minutosHoy * (i + azar() * .6)) / 7) * 60000); });
    compras.sort((a, b) => a.t - b.t);

    const usadas = new Set();
    for (const [i, o] of compras.entries()) {
      o.id = randomUUID();
      const reciente = AHORA - o.t < 864e5 * 2;
      o.estado = i % 19 === 11 ? 'cancelada' : i % 31 === 17 ? 'reembolsada' : reciente && i === compras.length - 2 ? 'pendiente' : 'completada';
      o.metodo = azar() < .56 ? 'Tarjeta de Crédito' : 'PayPal';
      o.entradas = []; o.bar = [];

      if (azar() > .1) {
        const dia = mas(o.t, porPeso([0, 1, 2, 3], d => [5, 4, 2, 1][d]));
        const posibles = (dias.get(iso(dia)) || []).filter(f => f.inicio > +o.t + 15 * 60000);
        if (posibles.length) {
          const vistas = new Set(compras.slice(0, i).filter(x => x.u === o.u).flatMap(x => x.entradas.map(e => e.f.pelicula)));
          const f = porPeso(posibles, x => x.pelicula.peso * (vistas.has(x.pelicula) ? .15 : 1) * (x.inicio.getHours() >= 17 ? 2 : 1));
          const cantidad = porPeso([1, 2, 3, 4], n => [2, 6, 2, 2][n - 1]);
          const vip = azar() < .22;
          const asientos = sentar(f, cantidad, vip) || sentar(f, cantidad, !vip);
          if (asientos) {
            const enVip = esVip(f.sala, asientos[0].charCodeAt(0) - 65);
            const precio = enVip ? r2(f.precio * pct('precio_vip_multiplicador', 1.5)) : f.precio;
            if (o.estado === 'cancelada' || o.estado === 'reembolsada') asientos.forEach(a => f.ocupados.delete(a));
            o.entradas.push({ f, asientos, precio, tipo: enVip ? 'vip' : 'estandar' });
            usadas.add(f);
          }
        }
      }
      const cuantosBar = !o.entradas.length ? entre(1, 2) : porPeso([0, 1, 2], n => [3, 5, 2][n]);
      for (const p of baraja(productos).sort((a, b) => gusto(b) * azar() - gusto(a) * azar()).slice(0, cuantosBar)) {
        const tamano = p.tamanos.length ? uno(p.tamanos) : null;
        const extras = p.extras.length && azar() < .5 ? [uno(p.extras)] : [];
        const precio = r2((tamano ? tamano.precio : p.precio) - (p.es_combo ? p.descuento : 0) + extras.reduce((s, e) => s + e.precio, 0));
        o.bar.push({ p, tamano, extras, precio, cantidad: p.es_combo ? 1 : entre(1, 2) });
      }
      o.subtotal = r2(o.entradas.reduce((s, e) => s + e.precio * e.asientos.length, 0) + o.bar.reduce((s, b) => s + b.precio * b.cantidad, 0));
      o.impuestos = r2(o.subtotal * pct('impuesto_porcentaje', 8) / 100);
      o.servicio = r2(o.subtotal * pct('cargo_servicio_porcentaje', 5) / 100);
      o.total = r2(o.subtotal + o.impuestos + o.servicio);
      o.cambio = o.estado === 'completada' || o.estado === 'pendiente' ? o.t : new Date(Math.min(+AHORA, +o.t + entre(20, 90) * 60000));
    }

    // ---------- funciones y asientos ----------
    // De los días pasados solo se guardan las funciones que tuvieron compras en la web
    const funciones = [...dias].flatMap(([fecha, l]) => (fecha >= iso(HOY) ? l : l.filter(f => usadas.has(f))));
    await insertar(c, 'funciones_cine', ['id', 'pelicula_id', 'fecha', 'hora', 'sala', 'precio', 'formato', 'asientos_disponibles', 'fecha_creacion'],
      funciones.map(f => [f.id, f.pelicula.id, f.fecha, f.hora, f.sala.nombre, f.precio, f.sala.formato, f.sala.filas * f.sala.ancho - f.ocupados.size, marca(mas(new Date(f.fecha + 'T09:00'), -10))]));
    await insertar(c, 'asientos', ['funcion_id', 'fila', 'numero', 'es_vip', 'esta_ocupado', 'precio'],
      funciones.flatMap(f => Array.from({ length: f.sala.filas * f.sala.ancho }, (_, k) => {
        const fila = Math.floor(k / f.sala.ancho), numero = (k % f.sala.ancho) + 1, vip = esVip(f.sala, fila);
        return [f.id, letra(fila), numero, vip, f.ocupados.has(letra(fila) + numero), vip ? r2(f.precio * pct('precio_vip_multiplicador', 1.5)) : f.precio];
      })));

    await insertar(c, 'ordenes', ['id', 'usuario_id', 'total', 'subtotal', 'impuestos', 'cargo_servicio', 'metodo_pago', 'estado', 'email_cliente', 'nombre_cliente', 'paypal_status', 'fecha_creacion', 'fecha_actualizacion'],
      compras.map(o => [o.id, o.u.id, o.total, o.subtotal, o.impuestos, o.servicio, o.metodo, o.estado, o.u.email, o.u.nombre,
        o.metodo === 'PayPal' ? { completada: 'COMPLETED', pendiente: 'PENDING', cancelada: 'VOIDED', reembolsada: 'REFUNDED' }[o.estado] : null, marca(o.t), marca(o.cambio)]));
    await insertar(c, 'orden_items_peliculas', ['orden_id', 'funcion_id', 'cantidad', 'precio_unitario', 'subtotal', 'asientos_seleccionados', 'tipo_asiento'],
      compras.flatMap(o => o.entradas.map(e => [o.id, e.f.id, e.asientos.length, e.precio, r2(e.precio * e.asientos.length), e.asientos, e.tipo])));
    await insertar(c, 'orden_items_bar', ['orden_id', 'producto_id', 'cantidad', 'precio_unitario', 'subtotal', 'tamano_seleccionado', 'extras_seleccionados'],
      compras.flatMap(o => o.bar.map(b => [o.id, b.p.id, b.cantidad, b.precio, r2(b.precio * b.cantidad), b.tamano && JSON.stringify(b.tamano), JSON.stringify(b.extras)])));

    // ---------- historial y favoritas ----------
    const historial = [];
    for (const o of compras.filter(x => x.estado === 'completada')) for (const e of o.entradas) {
      historial.push([o.u.id, e.f.pelicula.id, 'comprada', o.t]);
      const fin = new Date(+e.f.inicio + minutos(e.f.pelicula.duracion) * 60000);
      if (fin < AHORA) historial.push([o.u.id, e.f.pelicula.id, 'vista', fin]);
    }
    historial.sort((a, b) => a[3] - b[3]);
    await insertar(c, 'historial', ['usuario_id', 'pelicula_id', 'tipo_accion', 'fecha_vista'], historial.map(h => [h[0], h[1], h[2], marca(h[3])]));

    const favoritas = usuarios.flatMap(u => {
      const elegidas = new Set();
      while (elegidas.size < 3 + (u.id % 4)) elegidas.add(porPeso(PELICULAS, p => p.rating - 5 + p.peso / 4));
      return [...elegidas].map(p => {
        const desde = Math.max(+new Date(u.fecha_registro), +new Date(p.estreno + 'T12:00'), +mas(HOY, -DIAS_VENTAS));
        return [u.id, p.id, marca(new Date(desde + azar() * (AHORA - desde)))];
      });
    });
    await insertar(c, 'favoritas', ['usuario_id', 'pelicula_id', 'fecha_agregada'], favoritas);

    // ---------- reseñas ----------
    const escritas = new Map();   // usuario -> películas que ya reseñó
    const cargas = new Map(usuarios.map(u => [u, 0]));
    const vio = new Map();        // usuario|película -> cuándo terminó la función
    for (const h of historial.filter(h => h[2] === 'vista')) if (!vio.has(h[0] + '|' + h[1])) vio.set(h[0] + '|' + h[1], h[3]);
    const autorPara = p => usuarios.filter(u => u.role !== 'admin' && !(escritas.get(u) || new Set()).has(p)).sort((a, b) =>
      (vio.has(b.id + '|' + p.id) - vio.has(a.id + '|' + p.id)) || cargas.get(a) - cargas.get(b))[0] || usuarios[0];
    const publicar = async (u, tipo, p, puntos, titulo, texto, cuando, respuestas = []) => {
      const { id } = (await q(`INSERT INTO comentarios (usuario_id,tipo,pelicula_id,titulo,contenido,puntuacion,fecha_creacion,fecha_actualizacion)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$7) RETURNING id`, [u.id, tipo, p && p.id, titulo, texto, puntos, marca(cuando)]))[0];
      const despues = () => new Date(+cuando + (.05 + azar() * .9) * Math.min(AHORA - cuando, 864e5 * 6));
      const otros = baraja(usuarios.filter(x => x !== u && new Date(x.fecha_registro) < cuando));
      for (const [k, texto] of respuestas.entries()) if (otros[k]) {
        const f = marca(despues());
        await c.query(`INSERT INTO respuestas_comentarios (comentario_id,usuario_id,contenido,fecha_creacion,fecha_actualizacion) VALUES ($1,$2,$3,$4,$4)`, [id, otros[k].id, texto, f]);
      }
      for (const x of baraja(usuarios.filter(x => x !== u)).slice(0, entre(0, puntos >= 4 ? 6 : 3))) {
        const f = despues();
        if (f > new Date(x.fecha_registro)) await c.query(`INSERT INTO comentarios_reacciones (comentario_id,usuario_id,tipo,fecha_creacion) VALUES ($1,$2,$3,$4)`, [id, x.id, azar() < .92 ? 'like' : 'dislike', marca(f)]);
      }
    };
    for (const [titulo, puntos, encabezado, texto, respuestas] of RESENAS) {
      const p = PELICULAS.find(x => x.titulo === titulo);
      const u = autorPara(p);
      const desde = Math.max(+(vio.get(u.id + '|' + p.id) || 0), +new Date(u.fecha_registro), +new Date(p.estreno + 'T20:00'), +mas(HOY, -DIAS_VENTAS));
      const cuando = new Date(desde + (.04 + azar() * .7) * Math.min(AHORA - desde, 864e5 * 25));
      escritas.set(u, (escritas.get(u) || new Set()).add(p)); cargas.set(u, cargas.get(u) + 1);
      await publicar(u, 'pelicula', p, puntos, encabezado, texto, cuando, respuestas);
    }
    for (const [i, [puntos, titulo, texto]] of SUGERENCIAS.entries())
      await publicar(clientes[i % clientes.length] || usuarios[0], 'sugerencia', null, puntos, titulo, texto, new Date(+AHORA - (2 + i * 5 + azar() * 3) * 864e5 / (clientes[i % clientes.length] ? 1 : 9)));

    // ---------- puntos y canjes ----------
    const recompensas = await q(`SELECT id, nombre, categoria, puntos_requeridos, tipo, valor, validez_dias FROM recompensas WHERE disponible ORDER BY puntos_requeridos`);
    const movimientos = [];
    for (const u of usuarios) {
      const registro = new Date(u.fecha_registro);
      const bienvenida = pct('puntos_bienvenida', 50);
      const previos = base[u.id] || 0;
      let saldo = 0, ganados = 0, usados = 0;
      const mover = (tipo, n, concepto, metadata, fecha) => {
        const antes = saldo; saldo += tipo === 'ganancia' ? n : -n;
        if (tipo === 'ganancia') ganados += n; else usados += n;
        movimientos.push([u.id, tipo, n, concepto, antes, saldo, JSON.stringify(metadata), fecha]);
      };
      mover('ganancia', bienvenida, 'Puntos de bienvenida', { tipo: 'bienvenida' }, registro);
      if (previos > bienvenida) mover('ganancia', previos - bienvenida, 'Puntos promocionales', { tipo: 'promocion' }, new Date(+registro + 60000));
      let canjes = 0;
      for (const o of compras.filter(x => x.u === u && x.estado === 'completada')) {
        const puntos = Math.floor(o.total * pct('puntos_por_dolar', 1));
        const items = [
          ...o.entradas.map(e => ({ tipo: 'pelicula', nombre: e.f.pelicula.titulo, cantidad: e.asientos.length, precio: e.precio, subtotal: r2(e.precio * e.asientos.length) })),
          ...o.bar.map(b => ({ tipo: 'bar', nombre: b.p.nombre, cantidad: b.cantidad, precio: b.precio, subtotal: r2(b.precio * b.cantidad) }))
        ];
        mover('ganancia', puntos, `Compra - Orden ${o.id} ($${o.total.toFixed(2)})`, { items, orden_id: o.id, order_id: o.id, total: o.total, metodo_pago: o.metodo === 'PayPal' ? 'paypal' : 'tarjeta' }, o.t);
        const r = u.role !== 'admin' && previos <= bienvenida && recompensas.find(x => x.puntos_requeridos <= saldo - 20);
        if (r && canjes < 2) {
          canjes++;
          const id = randomUUID();
          const codigo = Array.from({ length: 8 }, () => uno([...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'])).join('');
          const f = new Date(Math.min(+AHORA - 60000, +o.t + entre(2, 40) * 60000));
          const usado = AHORA - f > 864e5 * 5;
          await c.query(`INSERT INTO canjes_recompensas (id,usuario_id,recompensa_id,codigo_canje,puntos_usados,usado,fecha_canje,fecha_expiracion,fecha_uso,metadata) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
            [id, u.id, r.id, codigo, r.puntos_requeridos, usado, marca(f), marca(mas(f, r.validez_dias || 30)), usado ? marca(new Date(+f + 864e5 * 3)) : null,
              { recompensa_tipo: r.tipo, recompensa_valor: r.valor, recompensa_nombre: r.nombre, recompensa_categoria: r.categoria }]);
          mover('uso', r.puntos_requeridos, `Canje de recompensa: ${r.nombre}`, { reward_id: r.id, codigo_canje: codigo, redemption_id: id }, f);
        }
      }
      await c.query(`INSERT INTO puntos_usuario (usuario_id,puntos_actuales,total_ganados,total_usados,fecha_actualizacion) VALUES ($1,$2,$3,$4,now())
        ON CONFLICT (usuario_id) DO UPDATE SET puntos_actuales=EXCLUDED.puntos_actuales, total_ganados=EXCLUDED.total_ganados, total_usados=EXCLUDED.total_usados, fecha_actualizacion=now()`, [u.id, saldo, ganados, usados]);
    }
    movimientos.sort((a, b) => a[7] - b[7]);
    await insertar(c, 'transacciones_puntos', ['usuario_id', 'tipo', 'puntos', 'concepto', 'puntos_anteriores', 'puntos_nuevos', 'metadata', 'fecha'], movimientos.map(m => [...m.slice(0, 7), marca(m[7])]));

    // ---------- alertas y auditoría, sacadas de los datos de arriba ----------
    const dinero = n => `$${n.toFixed(2)}`;
    const alertas = [];
    for (const o of compras) {
      if (o.estado === 'cancelada') alertas.push(['orden_cancelada', `${o.u.nombre} canceló una orden de ${dinero(o.total)}`, 'alta', o.cambio]);
      if (o.estado === 'reembolsada') alertas.push(['orden_reembolsada', `Se reembolsó una orden de ${dinero(o.total)} a ${o.u.nombre}`, 'alta', o.cambio]);
      if (o.total >= pct('alerta_orden_monto', 100)) alertas.push(['orden_alto_valor', `Orden de ${dinero(o.total)} de ${o.u.nombre}`, 'media', o.t]);
    }
    const ventana = mas(AHORA, -pct('alerta_cliente_dias', 30));
    for (const u of usuarios) {
      const suyas = compras.filter(o => o.u === u && o.estado === 'completada' && o.t >= ventana);
      const total = suyas.reduce((s, o) => s + o.total, 0);
      if (total >= pct('alerta_cliente_monto', 100) * 2) alertas.push(['cliente_compras_altas', `${u.nombre} acumula ${dinero(total)} en compras de los últimos ${pct('alerta_cliente_dias', 30)} días`, 'media', suyas[suyas.length - 1].t]);
    }
    const llena = funciones.filter(f => f.inicio > AHORA).map(f => [f, f.sala.filas * f.sala.ancho - f.ocupados.size]).filter(x => x[1] <= 22).sort((a, b) => a[0].inicio - b[0].inicio).slice(0, 2);
    llena.forEach(([f, libres], i) => alertas.push(['pocos_asientos', `Quedan ${libres} asientos para ${f.pelicula.titulo}, ${f.fecha === iso(HOY) ? 'hoy' : 'mañana'} a las ${f.hora} en ${f.sala.nombre}`, 'baja', new Date(+AHORA - (25 + i * 40) * 60000)]));
    alertas.sort((a, b) => a[3] - b[3]);
    await insertar(c, 'alertas_sistema', ['tipo', 'mensaje', 'severidad', 'revisada', 'fecha_creacion', 'fecha_revision'], alertas.map(([t, m, s, f]) => {
      const vieja = AHORA - f > 864e5 * 4;
      return [t, m, s, vieja, marca(f), vieja ? marca(new Date(+f + 36e5 * 5)) : null];
    }));

    const admin = usuarios.find(u => u.role === 'admin') || usuarios[0];
    const auditoria = compras.filter(o => ['cancelada', 'reembolsada'].includes(o.estado)).map(o =>
      ['ordenes', 'UPDATE', o.id, null, { id: o.id, estado: 'completada', total: o.total }, { id: o.id, estado: o.estado, total: o.total }, o.cambio]);
    compras.slice(-25).forEach(o => auditoria.push(['ordenes', 'INSERT', o.id, o.u.id, null, { id: o.id, usuario_id: o.u.id, total: o.total, estado: 'completada', metodo_pago: o.metodo }, o.t]));
    productos.filter(p => p.es_combo).forEach((p, i) => auditoria.push(['productos_bar', 'UPDATE', String(p.id), admin.id, { id: p.id, nombre: p.nombre, precio: p.precio }, { id: p.id, nombre: p.nombre, precio: p.precio, imagen: p.imagen }, new Date(+AHORA - (26 + i) * 36e5)]));
    auditoria.sort((a, b) => a[6] - b[6]);
    await insertar(c, 'auditoria_sistema', ['tabla_afectada', 'accion', 'registro_id', 'usuario_id', 'datos_anteriores', 'datos_nuevos', 'fecha_accion'],
      auditoria.map(a => [...a.slice(0, 4), a[4] && JSON.stringify(a[4]), JSON.stringify(a[5]), marca(a[6])]));

    for (const t of ['ordenes', 'productos_bar', 'recompensas']) await c.query(`ALTER TABLE ${t} ENABLE TRIGGER USER`);
    await c.query('COMMIT');
    console.log('Catálogo al día:', {
      peliculas: PELICULAS.length, estrenos: ESTRENOS.filter(e => e.estreno > iso(HOY)).length, funciones: funciones.length,
      ordenes: compras.length, vendido: r2(compras.filter(o => o.estado === 'completada').reduce((s, o) => s + o.total, 0)), resenas: RESENAS.length + SUGERENCIAS.length
    });
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    console.error('No se cambió nada. Error:', e.message);
    process.exitCode = 1;
  } finally {
    c.release();
    await pool.end();
  }
})();
