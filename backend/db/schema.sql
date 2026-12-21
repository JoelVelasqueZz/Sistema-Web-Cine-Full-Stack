-- Esquema reconstruido a partir de las consultas del backend (el original no estaba en el repo).
-- Uso: psql -f backend/db/schema.sql <base>

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash TEXT,
  role VARCHAR(20) NOT NULL DEFAULT 'cliente',
  avatar TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  oauth_provider VARCHAR(30),
  oauth_provider_id VARCHAR(120),
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_activo_uq ON usuarios (email) WHERE is_active;

CREATE TABLE IF NOT EXISTS peliculas (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL,
  sinopsis TEXT,
  poster TEXT,
  fecha_estreno DATE,
  estudio VARCHAR(80),
  genero VARCHAR(80),
  anio INTEGER,
  duracion VARCHAR(30),
  rating NUMERIC(3,1) DEFAULT 0,
  director VARCHAR(120),
  trailer TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS proximos_estrenos (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL,
  sinopsis TEXT,
  poster TEXT,
  fecha_estreno DATE,
  estudio VARCHAR(80),
  genero VARCHAR(80),
  director VARCHAR(120),
  trailer TEXT,
  duracion VARCHAR(30),
  actores TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS funciones_cine (
  id SERIAL PRIMARY KEY,
  pelicula_id INTEGER NOT NULL REFERENCES peliculas(id),
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  sala VARCHAR(40) NOT NULL,
  precio NUMERIC(8,2) NOT NULL DEFAULT 5,
  formato VARCHAR(20) DEFAULT '2D',
  asientos_disponibles INTEGER NOT NULL DEFAULT 0,
  activo BOOLEAN NOT NULL DEFAULT true,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS asientos (
  id SERIAL PRIMARY KEY,
  funcion_id INTEGER NOT NULL REFERENCES funciones_cine(id) ON DELETE CASCADE,
  fila CHAR(1) NOT NULL,
  numero INTEGER NOT NULL,
  es_vip BOOLEAN NOT NULL DEFAULT false,
  precio NUMERIC(8,2) NOT NULL DEFAULT 5,
  esta_ocupado BOOLEAN NOT NULL DEFAULT false,
  esta_deshabilitado BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (funcion_id, fila, numero)
);

CREATE TABLE IF NOT EXISTS favoritas (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  pelicula_id INTEGER NOT NULL REFERENCES peliculas(id),
  fecha_agregada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (usuario_id, pelicula_id)
);

CREATE TABLE IF NOT EXISTS historial (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  pelicula_id INTEGER NOT NULL REFERENCES peliculas(id),
  tipo_accion VARCHAR(30) DEFAULT 'vista',
  fecha_vista TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS productos_bar (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  descripcion TEXT,
  precio NUMERIC(8,2) NOT NULL,
  categoria VARCHAR(40),
  imagen TEXT,
  disponible BOOLEAN NOT NULL DEFAULT true,
  es_combo BOOLEAN NOT NULL DEFAULT false,
  descuento NUMERIC(5,2) DEFAULT 0,
  eliminado BOOLEAN NOT NULL DEFAULT false,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS producto_tamanos (
  id SERIAL PRIMARY KEY, producto_id INTEGER NOT NULL REFERENCES productos_bar(id) ON DELETE CASCADE,
  nombre VARCHAR(60) NOT NULL, precio NUMERIC(8,2) NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS producto_extras (
  id SERIAL PRIMARY KEY, producto_id INTEGER NOT NULL REFERENCES productos_bar(id) ON DELETE CASCADE,
  nombre VARCHAR(60) NOT NULL, precio NUMERIC(8,2) NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS combo_items (
  id SERIAL PRIMARY KEY, producto_id INTEGER NOT NULL REFERENCES productos_bar(id) ON DELETE CASCADE,
  item_nombre VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS ordenes (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  total NUMERIC(10,2) NOT NULL DEFAULT 0,
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  impuestos NUMERIC(10,2) NOT NULL DEFAULT 0,
  cargo_servicio NUMERIC(10,2) NOT NULL DEFAULT 0,
  metodo_pago VARCHAR(30),
  estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
  email_cliente VARCHAR(160),
  nombre_cliente VARCHAR(120),
  telefono_cliente VARCHAR(40),
  paypal_transaction_id VARCHAR(120),
  paypal_payer_id VARCHAR(120),
  paypal_status VARCHAR(40),
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS orden_items_peliculas (
  id SERIAL PRIMARY KEY,
  orden_id INTEGER NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  funcion_id INTEGER NOT NULL REFERENCES funciones_cine(id),
  cantidad INTEGER NOT NULL DEFAULT 1,
  precio_unitario NUMERIC(8,2) NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL,
  asientos_seleccionados TEXT,
  tipo_asiento VARCHAR(20)
);
CREATE TABLE IF NOT EXISTS orden_items_bar (
  id SERIAL PRIMARY KEY,
  orden_id INTEGER NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos_bar(id),
  cantidad INTEGER NOT NULL DEFAULT 1,
  precio_unitario NUMERIC(8,2) NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL,
  tamano_seleccionado VARCHAR(60),
  extras_seleccionados TEXT,
  notas TEXT
);

CREATE TABLE IF NOT EXISTS puntos_usuario (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL UNIQUE REFERENCES usuarios(id),
  puntos_actuales INTEGER NOT NULL DEFAULT 0,
  total_ganados INTEGER NOT NULL DEFAULT 0,
  total_usados INTEGER NOT NULL DEFAULT 0,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS transacciones_puntos (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(30) NOT NULL,
  puntos INTEGER NOT NULL,
  concepto TEXT,
  puntos_anteriores INTEGER,
  puntos_nuevos INTEGER,
  metadata JSONB,
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS codigos_referido (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  codigo VARCHAR(30) NOT NULL UNIQUE,
  activo BOOLEAN NOT NULL DEFAULT true,
  usos INTEGER NOT NULL DEFAULT 0,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS referidos (
  id SERIAL PRIMARY KEY,
  referidor_id INTEGER NOT NULL REFERENCES usuarios(id),
  referido_id INTEGER NOT NULL REFERENCES usuarios(id),
  codigo_usado VARCHAR(30),
  puntos_otorgados INTEGER DEFAULT 0,
  fecha_referido TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS recompensas (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(140) NOT NULL,
  descripcion TEXT,
  categoria VARCHAR(40),
  puntos_requeridos INTEGER NOT NULL,
  imagen TEXT,
  disponible BOOLEAN NOT NULL DEFAULT true,
  tipo VARCHAR(40),
  valor NUMERIC(8,2),
  stock INTEGER,
  limite_por_usuario INTEGER,
  validez_dias INTEGER DEFAULT 30,
  terminos TEXT,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS canjes_recompensas (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  recompensa_id INTEGER NOT NULL REFERENCES recompensas(id),
  codigo_canje VARCHAR(40) NOT NULL,
  puntos_usados INTEGER NOT NULL,
  fecha_canje TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_expiracion TIMESTAMP,
  metadata JSONB,
  usado BOOLEAN NOT NULL DEFAULT false,
  fecha_uso TIMESTAMP
);
CREATE TABLE IF NOT EXISTS configuracion_sistema (
  clave VARCHAR(80) PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comentarios (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(30) NOT NULL DEFAULT 'pelicula',
  pelicula_id INTEGER REFERENCES peliculas(id),
  titulo VARCHAR(200),
  contenido TEXT NOT NULL,
  puntuacion INTEGER,
  estado VARCHAR(20) NOT NULL DEFAULT 'activo',
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS comentarios_reacciones (
  id SERIAL PRIMARY KEY,
  comentario_id INTEGER NOT NULL REFERENCES comentarios(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(10) NOT NULL,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (comentario_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS respuestas_comentarios (
  id SERIAL PRIMARY KEY,
  comentario_id INTEGER NOT NULL REFERENCES comentarios(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  contenido TEXT NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'activo',
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  token VARCHAR(128) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN NOT NULL DEFAULT false,
  ip_address VARCHAR(60),
  user_agent TEXT,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_uso TIMESTAMP
);

-- ---------- funciones ----------
CREATE OR REPLACE FUNCTION limpiar_tokens_expirados() RETURNS INTEGER AS $$
DECLARE n INTEGER;
BEGIN
  DELETE FROM password_reset_tokens WHERE expires_at < CURRENT_TIMESTAMP OR used = true;
  GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION limpiar_datos_antiguos() RETURNS TEXT AS $$
DECLARE n INTEGER;
BEGIN
  n := limpiar_tokens_expirados();
  RETURN 'tokens eliminados: ' || n;
END $$ LANGUAGE plpgsql;

-- ---------- vistas ----------
CREATE OR REPLACE VIEW vista_reporte_ventas AS
SELECT fecha_creacion::date AS fecha,
       COUNT(*) AS total_ordenes,
       COALESCE(SUM(total),0) AS ingresos_total,
       COALESCE(SUM(subtotal),0) AS subtotal_total,
       COALESCE(SUM(impuestos),0) AS impuestos_total,
       COALESCE(AVG(total),0) AS ticket_promedio,
       COUNT(*) FILTER (WHERE metodo_pago = 'paypal') AS pagos_paypal,
       COUNT(*) FILTER (WHERE metodo_pago <> 'paypal') AS pagos_tarjeta
FROM ordenes WHERE estado IN ('completada','pagada','confirmada')
GROUP BY fecha_creacion::date;

CREATE OR REPLACE VIEW vista_estadisticas_usuarios AS
SELECT u.id, u.nombre, u.email, u.fecha_registro,
       COALESCE(pu.puntos_actuales,0) AS puntos_actuales,
       (SELECT COUNT(*) FROM favoritas f WHERE f.usuario_id=u.id) AS total_favoritas,
       (SELECT COUNT(*) FROM historial h WHERE h.usuario_id=u.id) AS total_historial,
       (SELECT COUNT(*) FROM ordenes o WHERE o.usuario_id=u.id) AS total_compras,
       COALESCE((SELECT SUM(o.total) FROM ordenes o WHERE o.usuario_id=u.id AND o.estado IN ('completada','pagada','confirmada')),0) AS total_gastado,
       (SELECT COUNT(*) FROM referidos r WHERE r.referidor_id=u.id) AS total_referidos
FROM usuarios u LEFT JOIN puntos_usuario pu ON pu.usuario_id=u.id
WHERE u.is_active;

CREATE OR REPLACE VIEW vista_actividad_reciente AS
SELECT 'registro'::text AS tipo, ('Nuevo usuario: '||nombre)::text AS descripcion, fecha_registro AS fecha, 'person_add'::text AS icono, 'success'::text AS color FROM usuarios
UNION ALL
SELECT 'orden', 'Orden #'||id||' por $'||total, fecha_creacion, 'receipt', 'primary' FROM ordenes
UNION ALL
SELECT 'comentario', 'Nuevo comentario: '||COALESCE(titulo,'sin título'), fecha_creacion, 'chat', 'info' FROM comentarios;

CREATE OR REPLACE VIEW vista_peliculas_populares AS
SELECT p.*, COUNT(f.id) AS total_favoritas FROM peliculas p
LEFT JOIN favoritas f ON f.pelicula_id=p.id WHERE p.activo GROUP BY p.id;

CREATE OR REPLACE VIEW vista_productos_bar_populares AS
SELECT pb.*, COALESCE(SUM(oi.cantidad),0) AS total_vendido FROM productos_bar pb
LEFT JOIN orden_items_bar oi ON oi.producto_id=pb.id WHERE NOT pb.eliminado GROUP BY pb.id;
