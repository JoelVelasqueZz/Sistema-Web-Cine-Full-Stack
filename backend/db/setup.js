// Instala la base de datos local de una sola vez.
// Uso:  npm run db:setup            (esquema + datos de prueba + datos demo del panel admin)
//       npm run db:setup -- --sin-demo   (sin los pedidos/alertas de ejemplo)
// Lee backend/.env.localdb (cópialo desde .env.localdb.example). Es seguro repetirlo.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.localdb') });
const { Client } = require('pg');

const sinDemo = process.argv.includes('--sin-demo');
const conf = {
  host: process.env.DB_HOST || 'localhost',
  port: +(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || undefined,
};
const nombre = process.env.DB_NAME || 'cine_local';

async function ejecutarSql(archivo) {
  const c = new Client({ ...conf, database: nombre });
  await c.connect();
  try { await c.query(fs.readFileSync(path.join(__dirname, archivo), 'utf8')); } finally { await c.end(); }
}

(async () => {
  if (!fs.existsSync(path.join(__dirname, '..', '.env.localdb'))) {
    console.error('Falta backend/.env.localdb. Cópialo desde backend/.env.localdb.example y ajusta usuario y contraseña de PostgreSQL.');
    process.exit(1);
  }
  if (!/^[a-zA-Z0-9_]+$/.test(nombre)) { console.error('DB_NAME solo puede tener letras, números y guion bajo.'); process.exit(1); }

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
  if (hayTablas) console.log('El esquema ya está aplicado; se conserva.');
  else { await ejecutarSql('schema.sql'); console.log('Esquema aplicado.'); }

  // 3) Datos de prueba
  const seed = spawnSync(process.execPath, [path.join(__dirname, 'seed.js')], { stdio: 'inherit' });
  if (seed.status !== 0) process.exit(seed.status || 1);

  // 4) Datos demo del panel de administración
  if (!sinDemo) { await ejecutarSql('datos-demo-admin.sql'); console.log('Datos demo del panel admin cargados.'); }

  console.log('\nListo. Arranca el backend con:  npm run local');
  console.log('Usuario administrador de prueba: ver el arreglo USERS en backend/db/seed.js');
})().catch((e) => { console.error('Error:', e.message); process.exit(1); });
