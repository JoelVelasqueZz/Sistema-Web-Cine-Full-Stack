-- Resincroniza todas las secuencias SERIAL con el id máximo de su tabla.
-- Úsalo después de importar datos con ids fijos (por ejemplo un dump de datos);
-- si no, el siguiente INSERT falla con "duplicate key value violates unique constraint".
-- Es idempotente y no modifica datos.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT s.relname AS secuencia, t.relname AS tabla, a.attname AS columna
    FROM pg_class s
    JOIN pg_depend d ON d.objid = s.oid AND d.deptype = 'a'
    JOIN pg_class t ON t.oid = d.refobjid
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
    JOIN pg_namespace n ON n.oid = s.relnamespace
    WHERE s.relkind = 'S' AND n.nspname = 'public'
  LOOP
    EXECUTE format(
      'SELECT setval(%L, COALESCE((SELECT MAX(%I) FROM %I), 0) + 1, FALSE)',
      r.secuencia, r.columna, r.tabla);
  END LOOP;
END $$;
