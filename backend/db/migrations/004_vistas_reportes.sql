-- Corrige las vistas de reportes del panel. Idempotente.
--
-- 1. vista_estadisticas_usuarios sumaba el total de cada orden una vez por cada favorita y
--    visita del usuario (producto cartesiano de los JOIN), así que el gasto salía inflado.
-- 2. vista_peliculas_populares contaba filas de la orden en lugar de entradas, y sumaba también
--    las órdenes canceladas o reembolsadas.
-- 3. vista_productos_bar_populares sumaba también las órdenes canceladas o reembolsadas.

-- Se borra antes de crearla porque CREATE OR REPLACE no puede quitar columnas de una versión anterior
DROP VIEW IF EXISTS public.vista_estadisticas_usuarios;
CREATE VIEW public.vista_estadisticas_usuarios AS
SELECT u.id,
    u.nombre,
    u.email,
    u.fecha_registro,
    COALESCE(pu.puntos_actuales, 0) AS puntos_actuales,
    (SELECT count(*) FROM public.favoritas f WHERE f.usuario_id = u.id) AS total_favoritas,
    (SELECT count(*) FROM public.historial h WHERE h.usuario_id = u.id) AS total_historial,
    COALESCE(o.compras, 0::bigint) AS total_compras,
    COALESCE(o.gastado, 0::numeric) AS total_gastado
FROM public.usuarios u
LEFT JOIN public.puntos_usuario pu ON pu.usuario_id = u.id
LEFT JOIN (
    SELECT usuario_id, count(*) AS compras, sum(total) AS gastado
    FROM public.ordenes WHERE estado = 'completada' GROUP BY usuario_id
) o ON o.usuario_id = u.id
ORDER BY COALESCE(o.gastado, 0::numeric) DESC;

CREATE OR REPLACE VIEW public.vista_peliculas_populares AS
SELECT p.id,
    p.titulo,
    p.genero,
    p.rating,
    COALESCE(sum(v.cantidad), 0::bigint) AS total_entradas_vendidas,
    sum(v.subtotal) AS ingresos_generados,
    count(DISTINCT v.usuario_id) AS usuarios_unicos,
    avg(v.precio_unitario) AS precio_promedio
FROM public.peliculas p
LEFT JOIN (
    SELECT fc.pelicula_id, oip.cantidad, oip.subtotal, oip.precio_unitario, o.usuario_id
    FROM public.orden_items_peliculas oip
    JOIN public.ordenes o ON o.id = oip.orden_id AND o.estado = 'completada'
    JOIN public.funciones_cine fc ON fc.id = oip.funcion_id
) v ON v.pelicula_id = p.id
GROUP BY p.id, p.titulo, p.genero, p.rating
ORDER BY COALESCE(sum(v.cantidad), 0::bigint) DESC;

CREATE OR REPLACE VIEW public.vista_productos_bar_populares AS
SELECT pb.id,
    pb.nombre,
    pb.categoria,
    pb.precio,
    pb.es_combo,
    count(v.id) AS veces_vendido,
    sum(v.cantidad) AS cantidad_total_vendida,
    sum(v.subtotal) AS ingresos_generados,
    avg(v.precio_unitario) AS precio_promedio_venta
FROM public.productos_bar pb
LEFT JOIN (
    SELECT oib.id, oib.producto_id, oib.cantidad, oib.subtotal, oib.precio_unitario
    FROM public.orden_items_bar oib
    JOIN public.ordenes o ON o.id = oib.orden_id AND o.estado = 'completada'
) v ON v.producto_id = pb.id
GROUP BY pb.id, pb.nombre, pb.categoria, pb.precio, pb.es_combo
ORDER BY count(v.id) DESC;
