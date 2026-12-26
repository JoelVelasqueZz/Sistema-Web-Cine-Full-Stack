// La configuración sale siempre de backend/.env.localdb y se carga antes que el resto
require('dotenv').config({ path: require('path').join(__dirname, '.env.localdb') });

const { checkSecrets, getSecret } = require('./src/config/secrets');

try {
  checkSecrets();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const express = require('express');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');

require('./src/config/passport');

const { connectDB } = require('./src/config/database');
const routes = require('./src/routes');

const app = express();
const PORT = process.env.PORT || 3100;

// ==================== MIDDLEWARES ====================

const allowedOrigins = [
  'http://localhost:4200',
  'http://127.0.0.1:4200',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Sin origen: peticiones que no vienen de una página (Postman, curl, redirecciones)
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('No permitido por CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization', 'Cache-Control'],
  exposedHeaders: ['Authorization'],
  maxAge: 86400
}));

// Sesión para el inicio con Google
app.use(session({
  secret: getSecret('SESSION_SECRET'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000
  }
}));
app.use(passport.initialize());
app.use(passport.session());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ==================== RUTAS ====================

app.use('/api', routes);

app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint no encontrado',
    path: req.originalUrl,
    method: req.method
  });
});

app.use((error, req, res, next) => {
  if (error.message === 'No permitido por CORS') {
    return res.status(403).json({ error: 'CORS: Origin no permitido' });
  }

  console.error('Error global:', error);
  res.status(500).json({
    error: 'Error interno del servidor',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// ==================== INICIO ====================

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => console.log(`Parky Films API en http://localhost:${PORT}/api`));
  } catch (error) {
    console.error('No se pudo iniciar el servidor:', error.message);
    process.exit(1);
  }
}

process.on('SIGTERM', () => process.exit(0));
process.on('SIGINT', () => process.exit(0));

startServer();
