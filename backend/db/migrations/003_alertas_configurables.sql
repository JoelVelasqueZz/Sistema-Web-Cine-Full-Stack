-- 003: los umbrales de las alertas salen de configuracion_sistema (editables desde Admin > Configuración)
-- y se agrega la alerta de cliente con compras acumuladas altas. Idempotente.

INSERT INTO configuracion_sistema (clave, valor, descripcion, tipo)
SELECT v.clave, v.valor, v.descripcion, 'number'
FROM (VALUES
  ('alerta_orden_monto',    '100', 'Monto (US$) desde el cual una sola orden genera una alerta'),
  ('alerta_cliente_monto',  '100', 'Compras acumuladas (US$) de un cliente que generan una alerta'),
  ('alerta_cliente_dias',   '30',  'Ventana en días para sumar las compras de un cliente')
) AS v(clave, valor, descripcion)
WHERE NOT EXISTS (SELECT 1 FROM configuracion_sistema c WHERE c.clave = v.clave);

CREATE OR REPLACE FUNCTION config_numero(p_clave text, p_defecto numeric) RETURNS numeric AS $$
DECLARE v numeric;
BEGIN
  SELECT valor::numeric INTO v FROM configuracion_sistema WHERE clave = p_clave AND tipo = 'number';
  RETURN COALESCE(v, p_defecto);
EXCEPTION WHEN invalid_text_representation THEN
  RETURN p_defecto;
END $$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION detectar_critico() RETURNS TRIGGER AS $$
DECLARE
  umbral_orden numeric;
  umbral_cliente numeric;
  dias int;
  acumulado numeric;
  nombre text;
BEGIN
  IF TG_TABLE_NAME = 'ordenes' THEN
    umbral_orden := config_numero('alerta_orden_monto', 100);

    IF TG_OP = 'INSERT' AND NEW.total >= umbral_orden THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_alto_valor', 'Orden de $' || NEW.total || ' de ' || COALESCE(NEW.nombre_cliente, 'cliente sin nombre'), 'media');
    END IF;

    IF TG_OP = 'UPDATE' AND NEW.estado IS DISTINCT FROM OLD.estado AND NEW.estado IN ('cancelada', 'reembolsada') THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_' || NEW.estado, 'La orden de $' || NEW.total || ' pasó a ' || NEW.estado, 'alta');
    END IF;

    -- Cliente que supera el monto acumulado: avisa solo al cruzar el umbral, no en cada compra posterior
    IF NEW.estado = 'completada' AND NEW.usuario_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM 'completada') THEN
      umbral_cliente := config_numero('alerta_cliente_monto', 100);
      dias := GREATEST(config_numero('alerta_cliente_dias', 30), 1)::int;

      SELECT COALESCE(SUM(total), 0) INTO acumulado
      FROM ordenes
      WHERE usuario_id = NEW.usuario_id AND estado = 'completada'
        AND fecha_creacion >= NOW() - make_interval(days => dias);

      IF acumulado >= umbral_cliente AND acumulado - NEW.total < umbral_cliente THEN
        SELECT COALESCE(NEW.nombre_cliente, u.nombre, u.email) INTO nombre FROM usuarios u WHERE u.id = NEW.usuario_id;
        INSERT INTO alertas_sistema (tipo, mensaje, severidad)
        VALUES ('cliente_compras_altas',
                COALESCE(nombre, 'Un cliente') || ' acumula $' || to_char(acumulado, 'FM999990.00') || ' en compras de los últimos ' || dias || ' días',
                'media');
      END IF;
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
