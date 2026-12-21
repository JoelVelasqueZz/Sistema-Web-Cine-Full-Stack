-- Solo desarrollo local: la base original solo tiene funciones de 2025 (ya pasadas).
-- Agrega 3 funciones diarias por película para los próximos 7 días. Idempotente.
INSERT INTO funciones_cine (pelicula_id, fecha, hora, sala, precio, formato, asientos_disponibles, activo)
SELECT p.id, CURRENT_DATE + d, h.hora, h.sala, h.precio, h.formato, 80, true
FROM peliculas p
CROSS JOIN generate_series(0, 6) AS d
CROSS JOIN (VALUES ('15:00'::time, 'Sala 1', 5.50, '2D'), ('18:30'::time, 'Sala IMAX', 8.00, 'IMAX'), ('21:00'::time, 'Sala 2', 6.50, '3D')) AS h(hora, sala, precio, formato)
WHERE p.activo
  AND NOT EXISTS (SELECT 1 FROM funciones_cine f WHERE f.pelicula_id = p.id AND f.fecha >= CURRENT_DATE);
