-- 002: sistema de auditoría y alertas que usa el panel de administración
-- (src/controllers/admin/systemController.js). La base original no lo tenía.
-- Es idempotente: se puede volver a ejecutar.

CREATE TABLE IF NOT EXISTS alertas_sistema (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(50) NOT NULL,
  mensaje TEXT NOT NULL,
  severidad VARCHAR(10) NOT NULL DEFAULT 'media'
    CHECK (severidad IN ('critica', 'alta', 'media', 'baja')),
  revisada BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_revision TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_alertas_pendientes ON alertas_sistema (revisada, fecha_creacion DESC);

CREATE TABLE IF NOT EXISTS auditoria_sistema (
  id SERIAL PRIMARY KEY,
  tabla_afectada VARCHAR(50) NOT NULL,
  accion VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE', 'DELETE')),
  registro_id TEXT,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  datos_anteriores JSONB,
  datos_nuevos JSONB,
  fecha_accion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria_sistema (fecha_accion DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_tabla ON auditoria_sistema (tabla_afectada, fecha_accion DESC);

-- ---------------------------------------------------------------
-- Auditoría: guarda quién cambió qué. Nunca guarda contraseñas.
-- El backend puede indicar el usuario con: SET LOCAL app.user_id = '<id>'
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION auditoria_simple() RETURNS TRIGGER AS $$
DECLARE
  viejo JSONB;
  nuevo JSONB;
  uid INTEGER;
BEGIN
  IF TG_OP <> 'INSERT' THEN viejo := to_jsonb(OLD) - 'password_hash'; END IF;
  IF TG_OP <> 'DELETE' THEN nuevo := to_jsonb(NEW) - 'password_hash'; END IF;
  BEGIN
    uid := NULLIF(current_setting('app.user_id', TRUE), '')::INTEGER;
  EXCEPTION WHEN OTHERS THEN
    uid := NULL;
  END;
  IF uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM usuarios WHERE id = uid) THEN uid := NULL; END IF;
  INSERT INTO auditoria_sistema (tabla_afectada, accion, registro_id, usuario_id, datos_anteriores, datos_nuevos)
  VALUES (TG_TABLE_NAME, TG_OP, COALESCE(nuevo, viejo) ->> 'id', uid, viejo, nuevo);
  RETURN COALESCE(NEW, OLD);
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Detección de eventos críticos: crea alertas
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION detectar_critico() RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME = 'ordenes' THEN
    IF TG_OP = 'INSERT' AND NEW.total >= 100 THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_alto_valor', 'Orden de $' || NEW.total || ' de ' || COALESCE(NEW.nombre_cliente, 'cliente sin nombre'), 'media');
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.estado IS DISTINCT FROM OLD.estado AND NEW.estado IN ('cancelada', 'reembolsada') THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_' || NEW.estado, 'La orden de $' || NEW.total || ' pasó a ' || NEW.estado, 'alta');
    END IF;
  ELSIF TG_TABLE_NAME = 'usuarios' THEN
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('cambio_rol', 'El usuario ' || NEW.email || ' cambió de ' || OLD.role || ' a ' || NEW.role,
              CASE WHEN NEW.role = 'admin' THEN 'critica' ELSE 'alta' END);
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Validaciones básicas
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION validaciones_basicas() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.total < 0 OR NEW.subtotal < 0 THEN
    RAISE EXCEPTION 'Una orden no puede tener montos negativos';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Métricas del resumen y manejo de alertas
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION obtener_metricas_basicas() RETURNS JSON AS $$
  SELECT json_build_object(
    'ordenes_hoy', (SELECT COUNT(*) FROM ordenes WHERE fecha_creacion::date = CURRENT_DATE),
    'ingresos_hoy', (SELECT COALESCE(SUM(total), 0) FROM ordenes WHERE fecha_creacion::date = CURRENT_DATE AND estado = 'completada'),
    'alertas_pendientes', (SELECT COUNT(*) FROM alertas_sistema WHERE revisada = FALSE),
    'ultima_actualizacion', to_char(CURRENT_TIMESTAMP, 'YYYY-MM-DD"T"HH24:MI:SS')
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION marcar_alertas_revisadas(ids INTEGER[]) RETURNS INTEGER AS $$
DECLARE n INTEGER;
BEGIN
  UPDATE alertas_sistema SET revisada = TRUE, fecha_revision = CURRENT_TIMESTAMP
  WHERE id = ANY(ids) AND revisada = FALSE;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION limpiar_datos_antiguos() RETURNS TEXT AS $$
DECLARE tokens INTEGER; alertas INTEGER; auditoria INTEGER;
BEGIN
  tokens := limpiar_tokens_expirados();
  DELETE FROM alertas_sistema WHERE revisada = TRUE AND fecha_creacion < CURRENT_TIMESTAMP - INTERVAL '90 days';
  GET DIAGNOSTICS alertas = ROW_COUNT;
  DELETE FROM auditoria_sistema WHERE fecha_accion < CURRENT_TIMESTAMP - INTERVAL '180 days';
  GET DIAGNOSTICS auditoria = ROW_COUNT;
  RETURN 'tokens eliminados: ' || tokens || ', alertas revisadas antiguas: ' || alertas || ', registros de auditoría antiguos: ' || auditoria;
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_auditoria_usuarios ON usuarios;
CREATE TRIGGER trg_auditoria_usuarios AFTER INSERT OR UPDATE OR DELETE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_auditoria_productos_bar ON productos_bar;
CREATE TRIGGER trg_auditoria_productos_bar AFTER INSERT OR UPDATE OR DELETE ON productos_bar
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_auditoria_recompensas ON recompensas;
CREATE TRIGGER trg_auditoria_recompensas AFTER INSERT OR UPDATE OR DELETE ON recompensas
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_auditoria_ordenes ON ordenes;
CREATE TRIGGER trg_auditoria_ordenes AFTER INSERT OR UPDATE OR DELETE ON ordenes
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_deteccion_critica_ordenes ON ordenes;
CREATE TRIGGER trg_deteccion_critica_ordenes AFTER INSERT OR UPDATE ON ordenes
  FOR EACH ROW EXECUTE FUNCTION detectar_critico();

DROP TRIGGER IF EXISTS trg_deteccion_critica_usuarios ON usuarios;
CREATE TRIGGER trg_deteccion_critica_usuarios AFTER UPDATE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION detectar_critico();

DROP TRIGGER IF EXISTS trg_validar_ordenes ON ordenes;
CREATE TRIGGER trg_validar_ordenes BEFORE INSERT OR UPDATE ON ordenes
  FOR EACH ROW EXECUTE FUNCTION validaciones_basicas();
