-- La base original (parkyfilms) quedó atrás del código. Esto la alinea.
SET search_path = public;
-- Es aditivo: no borra ni cambia datos existentes.

-- OAuth: los usuarios de Google no tienen contraseña
ALTER TABLE usuarios ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS oauth_provider VARCHAR(50);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS oauth_provider_id VARCHAR(255);

ALTER TABLE funciones_cine    ADD COLUMN IF NOT EXISTS fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE proximos_estrenos ADD COLUMN IF NOT EXISTS fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE recompensas       ADD COLUMN IF NOT EXISTS fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Comentarios (módulo agregado después del esquema original)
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

CREATE OR REPLACE FUNCTION limpiar_datos_antiguos() RETURNS TEXT AS $$
DECLARE n INTEGER;
BEGIN
  n := limpiar_tokens_expirados();
  RETURN 'tokens eliminados: ' || n;
END $$ LANGUAGE plpgsql;
