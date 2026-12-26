// Instala la base de datos local de una sola vez.
// Uso:  npm run db:setup            (esquema + usuarios y bar + cartelera, reseñas y compras de ejemplo)
//       npm run db:setup -- --sin-demo   (solo los datos mínimos de seed.js)
//       npm run migrate                  (solo aplica las migraciones a una base que ya existe)
// Lee backend/.env.localdb (cópialo desde .env.localdb.example). Es seguro repetirlo.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.localdb') });
const { Client } = require('pg');

const soloMigraciones = process.argv.includes('--solo-migraciones');
const sinDemo = process.argv.includes('--sin-demo');
const conf = {
  host: process.env.DB_HOST || 'localhost',
  port: +(process.env.DB_PORT || 5442),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || undefined,
};
const nombre = process.env.DB_NAME || 'cine_local';

async function ejecutarSql(archivo) {
  const c = new Client({ ...conf, database: nombre });
  await c.connect();
  try { await c.query(fs.readFileSync(path.join(__dirname, archivo), 'utf8')); } finally { await c.end(); }
}

// Las migraciones se pueden repetir: se aplican todas, en orden
async function migrar() {
  const archivos = fs.readdirSync(path.join(__dirname, 'migrations')).filter((f) => f.endsWith('.sql')).sort();
  for (const archivo of archivos) {
    await ejecutarSql(path.join('migrations', archivo));
    console.log(`Migración aplicada: ${archivo}`);
  }
}

(async () => {
  if (!fs.existsSync(path.join(__dirname, '..', '.env.localdb'))) {
    console.error('Falta backend/.env.localdb. Cópialo desde backend/.env.localdb.example y ajusta usuario y contraseña de PostgreSQL.');
    process.exit(1);
  }
  if (!/^[a-zA-Z0-9_]+$/.test(nombre)) { console.error('DB_NAME solo puede tener letras, números y guion bajo.'); process.exit(1); }

  if (soloMigraciones) return migrar();

  // 1) Crear la base si no existe
  const admin = new Client({ ...conf, database: 'postgres' });
  await admin.connect();
  const existe = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [nombre]);
  if (existe.rowCount === 0) { await admin.query(`CREATE DATABASE "${nombre}"`); console.log(`Base "${nombre}" creada.`); }
  else console.log(`La base "${nombre}" ya existe.`);
  await admin.end();

  // 2) Esquema (tablas, funciones, triggers). Si ya hay tablas, se omite.
  const c = new Client({ ...conf, database: nombre });
  await c.connect();
  const hayTablas = (await c.query("SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='usuarios'")).rowCount > 0;
  await c.end();
  if (hayTablas) { console.log('El esquema ya está aplicado; se conserva.'); await migrar(); }
  else { await ejecutarSql('schema.sql'); console.log('Esquema aplicado.'); }

  // 3) Datos de prueba
  const seed = spawnSync(process.execPath, [path.join(__dirname, 'seed.js')], { stdio: 'inherit' });
  if (seed.status !== 0) process.exit(seed.status || 1);

  // 4) Cartelera completa con reseñas y compras. Reemplaza películas, funciones y órdenes,
  //    así que en una base que ya existía no se ejecuta sola.
  if (hayTablas) console.log('Para renovar la cartelera de esta base:  npm run db:cartelera  (reemplaza películas, funciones y órdenes; conserva los usuarios)');
  else if (!sinDemo) {
    const cartelera = spawnSync(process.execPath, [path.join(__dirname, 'actualizar-catalogo.js')], { stdio: 'inherit' });
    if (cartelera.status !== 0) process.exit(cartelera.status || 1);
  }

  console.log('\nListo. Arranca el backend con:  npm run backend  (desde la raíz)');
  console.log('Usuario administrador de prueba: ver el arreglo USERS en backend/db/seed.js');
})().catch((e) => { console.error('Error:', e.message); process.exit(1); });
