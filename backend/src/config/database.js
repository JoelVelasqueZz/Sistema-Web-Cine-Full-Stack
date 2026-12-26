const { Pool } = require('pg');

// Configuración de la conexión a PostgreSQL
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5442,
  database: process.env.DB_NAME || 'cine_local',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000
});

// Función para conectar a la base de datos
const connectDB = async () => {
  try {
    const { rows } = await pool.query('SELECT current_database() AS base');
    console.log(`Conectado a PostgreSQL (base ${rows[0].base})`);
    return pool;
  } catch (error) {
    console.error('Error conectando a PostgreSQL:', error.message);
    throw error;
  }
};

// Función para ejecutar queries
const query = async (text, params) => {
  try {
    return await pool.query(text, params);
  } catch (error) {
    // Sin los parámetros: pueden llevar datos personales
    console.error('Error en query:', error.message);
    console.error('Query:', text);
    throw error;
  }
};

// Función para transacciones
const transaction = async (callback) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

// Función para cerrar la conexión (útil para tests)
const closeDB = async () => {
  await pool.end();
};

pool.on('error', (err) => {
  console.error('💥 Error inesperado en el pool de PostgreSQL:', err);
  process.exit(-1);
});

module.exports = {
  pool,
  query,
  connectDB,
  transaction,
  closeDB
};