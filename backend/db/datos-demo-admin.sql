-- Datos simulados para el panel de administración (SOLO desarrollo local).
-- Genera órdenes de los últimos 14 días (varias de hoy), con sus entradas y productos
-- del bar, más alertas y registros de auditoría repartidos en el tiempo.
-- Es idempotente: si ya existen órdenes demo (correo @demo.local) no hace nada.
-- No usar sobre la base de producción.

DO $$
DECLARE
  clientes INTEGER[];
  funciones UUID[];
  productos INTEGER[];
  n_cli INTEGER; n_fun INTEGER; n_pro INTEGER;
  i INTEGER;
  oid UUID;
  f_ord TIMESTAMP;
  estado_o TEXT;
  metodo TEXT;
  cant INTEGER;
  precio_u NUMERIC;
  sub NUMERIC;
  bar_cant INTEGER;
  bar_precio NUMERIC;
  bar_id INTEGER;
  cli_id INTEGER;
  cli_nombre TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM ordenes WHERE email_cliente LIKE '%@demo.local') THEN
    RAISE NOTICE 'Los datos demo ya existen; no se agrega nada.';
    RETURN;
  END IF;

  SELECT array_agg(id ORDER BY id) INTO clientes FROM usuarios WHERE role = 'cliente' AND is_active;
  SELECT array_agg(id ORDER BY fecha, hora) INTO funciones FROM funciones_cine WHERE activo AND fecha >= CURRENT_DATE;
  SELECT array_agg(id ORDER BY id) INTO productos FROM productos_bar WHERE disponible AND NOT COALESCE(eliminado, FALSE);
  n_cli := COALESCE(array_length(clientes, 1), 0);
  n_fun := COALESCE(array_length(funciones, 1), 0);
  n_pro := COALESCE(array_length(productos, 1), 0);
  IF n_cli = 0 OR n_fun = 0 THEN
    RAISE NOTICE 'Faltan clientes o funciones futuras (corre seed.js y dev-funciones.sql primero).';
    RETURN;
  END IF;

  -- Los triggers de auditoría y alertas se vuelven a activar al final; las alertas y la
  -- auditoría demo se insertan a mano con fechas repartidas.
  ALTER TABLE ordenes DISABLE TRIGGER USER;

  FOR i IN 1..30 LOOP
    -- 4 órdenes hoy, el resto repartidas en los 13 días anteriores
    IF i <= 4 THEN
      f_ord := CURRENT_DATE + ((8 + i * 2) || ' hours')::INTERVAL + ((i * 7) || ' minutes')::INTERVAL;
      IF f_ord > CURRENT_TIMESTAMP THEN f_ord := CURRENT_TIMESTAMP - ((i * 11) || ' minutes')::INTERVAL; END IF;
    ELSE
      f_ord := CURRENT_DATE - (((i - 4) % 13 + 1) || ' days')::INTERVAL + ((9 + (i * 3) % 12) || ' hours')::INTERVAL;
    END IF;

    estado_o := CASE WHEN i % 11 = 0 THEN 'cancelada' WHEN i % 13 = 0 THEN 'reembolsada' WHEN i = 3 THEN 'pendiente' ELSE 'completada' END;
    metodo := CASE WHEN i % 3 = 0 THEN 'Tarjeta de Crédito' ELSE 'PayPal' END;
    cli_id := clientes[1 + (i % n_cli)];
    SELECT nombre INTO cli_nombre FROM usuarios WHERE id = cli_id;
    cant := 1 + (i % 4);
    SELECT f.precio INTO precio_u FROM funciones_cine f WHERE f.id = funciones[1 + (i * 5) % n_fun];
    sub := precio_u * cant;

    INSERT INTO ordenes (usuario_id, total, subtotal, impuestos, cargo_servicio, metodo_pago, estado,
                         email_cliente, nombre_cliente, fecha_creacion, fecha_actualizacion)
    VALUES (cli_id, 0, 0, 0, 0, metodo, estado_o,
            'cliente' || i || '@demo.local', cli_nombre, f_ord, f_ord)
    RETURNING id INTO oid;

    INSERT INTO orden_items_peliculas (orden_id, funcion_id, cantidad, precio_unitario, subtotal, asientos_seleccionados, tipo_asiento)
    VALUES (oid, funciones[1 + (i * 5) % n_fun], cant, precio_u, sub,
            ARRAY(SELECT chr(65 + (i % 6)) || g FROM generate_series(1, cant) g), 'estandar');

    IF n_pro > 0 AND i % 2 = 0 THEN
      bar_id := productos[1 + (i % n_pro)];
      bar_cant := 1 + (i % 3);
      SELECT p.precio INTO bar_precio FROM productos_bar p WHERE p.id = bar_id;
      INSERT INTO orden_items_bar (orden_id, producto_id, cantidad, precio_unitario, subtotal)
      VALUES (oid, bar_id, bar_cant, bar_precio, bar_precio * bar_cant);
      sub := sub + bar_precio * bar_cant;
    END IF;

    UPDATE ordenes SET subtotal = sub,
                       impuestos = round(sub * 0.08, 2),
                       cargo_servicio = round(sub * 0.05, 2),
                       total = round(sub * 1.13, 2)
    WHERE id = oid;
  END LOOP;

  ALTER TABLE ordenes ENABLE TRIGGER USER;

  -- Alertas: pendientes (varias severidades) y ya revisadas
  INSERT INTO alertas_sistema (tipo, mensaje, severidad, revisada, fecha_creacion, fecha_revision) VALUES
    ('orden_alto_valor', 'Orden de $112.40 de ' || COALESCE(cli_nombre, 'cliente'), 'media', FALSE, CURRENT_TIMESTAMP - INTERVAL '35 minutes', NULL),
    ('orden_cancelada', 'Una orden de $23.81 fue cancelada por el cliente', 'alta', FALSE, CURRENT_TIMESTAMP - INTERVAL '2 hours', NULL),
    ('pagos_fallidos', 'Tres pagos con tarjeta seguidos fueron rechazados en la última hora', 'critica', FALSE, CURRENT_TIMESTAMP - INTERVAL '3 hours', NULL),
    ('stock_bajo', 'Quedan pocos asientos para la función de las 20:00 en la Sala 2', 'baja', FALSE, CURRENT_TIMESTAMP - INTERVAL '5 hours', NULL),
    ('cambio_rol', 'El usuario admin@cine.local fue promovido a administrador', 'critica', TRUE, CURRENT_TIMESTAMP - INTERVAL '2 days', CURRENT_TIMESTAMP - INTERVAL '2 days' + INTERVAL '20 minutes'),
    ('orden_reembolsada', 'Se reembolsó una orden de $17.50', 'alta', TRUE, CURRENT_TIMESTAMP - INTERVAL '4 days', CURRENT_TIMESTAMP - INTERVAL '3 days'),
    ('login_sospechoso', 'Varios intentos de inicio de sesión fallidos para un mismo correo', 'media', TRUE, CURRENT_TIMESTAMP - INTERVAL '6 days', CURRENT_TIMESTAMP - INTERVAL '6 days' + INTERVAL '1 hour');

  -- Auditoría de cambios del panel, repartida en los últimos días
  INSERT INTO auditoria_sistema (tabla_afectada, accion, registro_id, usuario_id, datos_anteriores, datos_nuevos, fecha_accion)
  SELECT 'productos_bar', 'UPDATE', p.id::TEXT, (SELECT id FROM usuarios WHERE role = 'admin' ORDER BY id LIMIT 1),
         jsonb_build_object('id', p.id, 'nombre', p.nombre, 'precio', p.precio),
         jsonb_build_object('id', p.id, 'nombre', p.nombre, 'precio', p.precio + 0.5),
         CURRENT_TIMESTAMP - (p.id || ' hours')::INTERVAL
  FROM (SELECT id, nombre, precio FROM productos_bar ORDER BY id LIMIT 5) p;

  INSERT INTO auditoria_sistema (tabla_afectada, accion, registro_id, usuario_id, datos_anteriores, datos_nuevos, fecha_accion)
  SELECT 'recompensas', 'UPDATE', r.id::TEXT, (SELECT id FROM usuarios WHERE role = 'admin' ORDER BY id LIMIT 1),
         jsonb_build_object('id', r.id, 'nombre', r.nombre, 'activa', TRUE),
         jsonb_build_object('id', r.id, 'nombre', r.nombre, 'activa', TRUE, 'puntos_requeridos', r.puntos_requeridos),
         CURRENT_TIMESTAMP - ((r.id * 9) || ' hours')::INTERVAL
  FROM (SELECT id, nombre, puntos_requeridos FROM recompensas ORDER BY id LIMIT 4) r;

  INSERT INTO auditoria_sistema (tabla_afectada, accion, registro_id, usuario_id, datos_anteriores, datos_nuevos, fecha_accion)
  SELECT 'ordenes', 'UPDATE', o.id::TEXT, NULL,
         jsonb_build_object('id', o.id, 'estado', 'pendiente'),
         jsonb_build_object('id', o.id, 'estado', o.estado),
         o.fecha_creacion + INTERVAL '3 minutes'
  FROM ordenes o WHERE o.email_cliente LIKE '%@demo.local' AND o.estado IN ('cancelada', 'reembolsada');

  RAISE NOTICE 'Datos demo del panel cargados.';
END $$;

-- Alerta de cliente con compras acumuladas altas, calculada con las órdenes reales de la base.
-- Se añade aparte para poder cargarla también en bases que ya tenían el resto de la demo.
INSERT INTO alertas_sistema (tipo, mensaje, severidad, revisada, fecha_creacion)
SELECT 'cliente_compras_altas',
       t.nombre || ' acumula $' || to_char(t.total, 'FM999990.00') || ' en compras de los últimos 30 días',
       'media', false, NOW() - INTERVAL '3 hours'
FROM (
  SELECT COALESCE(u.nombre, u.email) AS nombre, SUM(o.total) AS total
  FROM ordenes o JOIN usuarios u ON u.id = o.usuario_id
  WHERE o.estado = 'completada' AND o.fecha_creacion >= NOW() - INTERVAL '30 days'
  GROUP BY u.id, u.nombre, u.email
  ORDER BY 2 DESC LIMIT 1
) t
WHERE t.total >= config_numero('alerta_cliente_monto', 100)
  AND NOT EXISTS (SELECT 1 FROM alertas_sistema WHERE tipo = 'cliente_compras_altas');
