# Base de datos local

`schema.sql` es el esquema real de producción (`pg_dump --schema-only` de la base `parkyfilms`, PostgreSQL 17)
más la migración `migrations/001_alinear_con_codigo.sql`, que añade lo que el código ya usa y el dump antiguo no tenía
(columnas OAuth de `usuarios`, tablas de comentarios, `fecha_actualizacion`, `limpiar_datos_antiguos()`).

1. Crea una base PostgreSQL vacía (por ejemplo `cine_local` en el puerto 5433).
2. Copia `.env.localdb.example` a `.env.localdb` y ajusta host, puerto, usuario y base.
3. `psql -f db/schema.sql <base>` — tablas, funciones y vistas (ya incluye la migración).
4. Datos:
   - `node db/seed.js` — datos de prueba: 2 usuarios (ver el arreglo `USERS`), 14 películas con 7 días de funciones, bar y recompensas.
   - o carga un volcado propio de datos con `pg_dump --data-only` (no lo subas al repo: trae correos y hashes).
5. Si tus datos son antiguos, `psql -f db/dev-funciones.sql <base>` agrega 3 funciones diarias por 7 días a cada película activa (solo desarrollo local; es idempotente).
6. `node db/run-local.js` — arranca el backend con `.env.localdb` (ignora `.env`, que apunta a producción).
7. En la raíz: `npx ng serve` (`src/environments/environment.ts` apunta a `http://localhost:3000/api`).

Para una base que ya existe con el esquema anterior, aplica solo `migrations/001_alinear_con_codigo.sql`.

El login con Google/Facebook/GitHub no funciona en local (credenciales OAuth deshabilitadas).
