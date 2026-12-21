// Datos de prueba SOLO para desarrollo local. Uso: node db/seed.js  (lee backend/.env.localdb)
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env.localdb') });
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

// Credenciales de prueba locales (no usar en producción)
const USERS = [
  { nombre: 'Admin Local', email: 'admin@cine.local', password: 'Admin12345!', role: 'admin' },
  { nombre: 'Cliente Demo', email: 'cliente@cine.local', password: 'Cliente12345!', role: 'cliente' },
];

const MOVIES = [
  ['Dune', 'dune', 'Ciencia ficción', 2021, '2h 35m', 8.0, 'Denis Villeneuve', 'assets/studios/warner.png'],
  ['Oppenheimer', 'oppenheimer', 'Drama', 2023, '3h 00m', 8.4, 'Christopher Nolan', 'assets/studios/universal.png'],
  ['Spider-Man', 'spiderman', 'Acción', 2021, '2h 28m', 8.2, 'Jon Watts', 'assets/studios/sony.png'],
  ['The Batman', 'batman', 'Acción', 2022, '2h 56m', 7.8, 'Matt Reeves', 'assets/studios/warner.png'],
  ['Barbie', 'barbie', 'Comedia', 2023, '1h 54m', 7.0, 'Greta Gerwig', 'assets/studios/warner.png'],
  ['Titanic', 'titanic', 'Romance', 1997, '3h 14m', 7.9, 'James Cameron', 'assets/studios/paramount.png'],
  ['Top Gun', 'topgun', 'Acción', 2022, '2h 11m', 8.3, 'Joseph Kosinski', 'assets/studios/paramount.png'],
  ['La La Land', 'lalaland', 'Musical', 2016, '2h 08m', 8.0, 'Damien Chazelle', 'assets/studios/lionsgate.png'],
  ['Scream', 'scream', 'Terror', 2022, '1h 54m', 6.3, 'Matt Bettinelli-Olpin', 'assets/studios/paramount.png'],
  ['Smile', 'smile', 'Terror', 2022, '1h 55m', 6.5, 'Parker Finn', 'assets/studios/paramount.png'],
  ['Elemental', 'elemental', 'Animación', 2023, '1h 49m', 7.0, 'Peter Sohn', 'assets/studios/disney.png'],
  ['Encanto', 'encanto', 'Animación', 2021, '1h 42m', 7.2, 'Jared Bush', 'assets/studios/disney.png'],
  ['Jurassic World', 'jurassic', 'Aventura', 2022, '2h 27m', 6.1, 'Colin Trevorrow', 'assets/studios/universal.png'],
  ['John Wick 4', 'johnwick4', 'Acción', 2023, '2h 49m', 7.7, 'Chad Stahelski', 'assets/studios/lionsgate.png'],
];
const SOON = [['Tron', 'tron', 'Ciencia ficción'], ['Venom', 'venom', 'Acción'], ['Flash', 'flash', 'Acción']];

const BAR = [
  ['Palomitas clásicas', 'palomitas-clasicas', 'Palomitas', 4.5, false],
  ['Palomitas dulces', 'palomitas-dulces', 'Palomitas', 5.0, false],
  ['Nachos', 'nachos', 'Snacks', 4.0, false],
  ['Hot dog', 'hotdog', 'Snacks', 3.5, false],
  ['Pretzel', 'pretzel', 'Snacks', 3.0, false],
  ['Coca-Cola grande', 'coca-cola-grande', 'Bebidas', 3.0, false],
  ['Sprite grande', 'sprite-grande', 'Bebidas', 3.0, false],
  ['Agua', 'agua', 'Bebidas', 1.5, false],
  ['Café', 'cafe', 'Bebidas', 2.0, false],
  ['Skittles', 'skittles', 'Dulces', 2.5, false],
  ['KitKat', 'kitkat', 'Dulces', 2.5, false],
  ['Combo clásico', 'combo-clasico', 'Combos', 8.5, true],
  ['Combo familiar', 'combo-familiar', 'Combos', 14.0, true],
];
const REWARDS = [
  ['Descuento 15%', '15', 'descuentos', 150, 'descuento'], ['Descuento 25%', '25', 'descuentos', 250, 'descuento'],
  ['Descuento 50%', '50', 'descuentos', 500, 'descuento'], ['Combo de palomitas', 'combopalomitas', 'bar', 300, 'producto'],
  ['Combo de dulces', 'combodulces', 'bar', 200, 'producto'], ['Acceso VIP', 'vip', 'especial', 800, 'experiencia'],
];

(async () => {
  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost', port: +(process.env.DB_PORT || 5433),
    user: process.env.DB_USER || 'postgres', password: process.env.DB_PASSWORD || undefined,
    database: process.env.DB_NAME || 'cine_local',
  });
  const q = (s, p) => pool.query(s, p);
  try {
    for (const u of USERS) {
      const hash = await bcrypt.hash(u.password, 10);
      const r = await q(`INSERT INTO usuarios (nombre,email,password_hash,role) VALUES ($1,$2,$3,$4)
        ON CONFLICT (email) WHERE is_active DO UPDATE SET password_hash=EXCLUDED.password_hash RETURNING id`, [u.nombre, u.email, hash, u.role]);
      await q(`INSERT INTO puntos_usuario (usuario_id,puntos_actuales,total_ganados) VALUES ($1,500,500) ON CONFLICT (usuario_id) DO NOTHING`, [r.rows[0].id]);
    }
    if ((await q('SELECT 1 FROM peliculas LIMIT 1')).rowCount === 0) {
      for (const [t, f, g, a, d, r, dir, est] of MOVIES) {
        const m = await q(`INSERT INTO peliculas (titulo,sinopsis,poster,fecha_estreno,estudio,genero,anio,duracion,rating,director,trailer)
          VALUES ($1,$2,$3,make_date($4,1,1),$5,$6,$4,$7,$8,$9,'') RETURNING id`,
          [t, `Sinopsis de ${t} (dato de prueba).`, `assets/movies/${f}.png`, a, est, g, d, r, dir]);
        for (let day = 0; day < 7; day++) for (const [hora, sala, fmt] of [['15:00', 'Sala 1', '2D'], ['18:30', 'Sala 2', '3D'], ['21:00', 'Sala 1', '2D']])
          await q(`INSERT INTO funciones_cine (pelicula_id,fecha,hora,sala,precio,formato,asientos_disponibles)
            VALUES ($1, CURRENT_DATE + $2::int, $3, $4, $5, $6, 80)`, [m.rows[0].id, day, hora, sala, fmt === '3D' ? 7 : 5.5, fmt]);
      }
      for (const [t, f, g] of SOON)
        await q(`INSERT INTO proximos_estrenos (titulo,sinopsis,poster,fecha_estreno,estudio,genero,director,trailer,duracion,actores)
          VALUES ($1,$2,$3,CURRENT_DATE+45,'assets/studios/warner.png',$4,'Por confirmar','','2h 00m',ARRAY['Reparto por confirmar'])`, [t, `Próximamente: ${t}.`, `assets/movies/${f}.png`, g]);
    }
    if ((await q('SELECT 1 FROM productos_bar LIMIT 1')).rowCount === 0)
      for (const [n, f, c, p, combo] of BAR)
        await q(`INSERT INTO productos_bar (nombre,descripcion,precio,categoria,imagen,es_combo) VALUES ($1,$2,$3,$4,$5,$6)`,
          [n, `${n} (dato de prueba)`, p, c, `assets/bar/${f}.png`, combo]);
    if ((await q('SELECT 1 FROM recompensas LIMIT 1')).rowCount === 0)
      for (const [n, f, c, pts, tipo] of REWARDS)
        await q(`INSERT INTO recompensas (nombre,descripcion,categoria,puntos_requeridos,imagen,tipo,valor) VALUES ($1,$2,$3,$4,$5,$6,10)`,
          [n, `${n} (dato de prueba)`, c, pts, `assets/recompensas/${f}.png`, tipo]);
    for (const [k, v] of [['puntos_por_dolar', '10'], ['puntos_bienvenida', '100'], ['puntos_referido', '200'], ['puntos_nuevo_usuario', '100']])
      await q(`INSERT INTO configuracion_sistema (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING`, [k, v]);
    const c = await q(`SELECT (SELECT count(*) FROM usuarios) u,(SELECT count(*) FROM peliculas) p,(SELECT count(*) FROM funciones_cine) f,(SELECT count(*) FROM productos_bar) b,(SELECT count(*) FROM recompensas) r`);
    console.log('Seed OK:', c.rows[0]);
  } catch (e) { console.error('Seed ERROR:', e.message); process.exitCode = 1; } finally { await pool.end(); }
})();
