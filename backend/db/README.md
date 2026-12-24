# Base de datos local

`schema.sql` es el esquema real de producción (`pg_dump --schema-only` de la base `parkyfilms`, PostgreSQL 17)
más las migraciones `migrations/001` a `004`, que añaden lo que el código ya usa y el dump antiguo no tenía:

- 002: `alertas_sistema`, `auditoria_sistema` y sus funciones/triggers (auditoría, alertas, validación de órdenes, métricas del resumen). Sin esto el panel de administración da error al cargar alertas.
- 003: umbrales de alertas configurables (ver abajo) y alerta de cliente con compras acumuladas altas.
- 004: corrige tres vistas de reportes que inflaban las cifras (gasto por cliente, películas y productos más vendidos).

`003` hace que las alertas dependan de la tabla `configuracion_sistema` (claves `alerta_orden_monto`, `alerta_cliente_monto`, `alerta_cliente_dias`): el administrador cambia los umbrales desde Configuración y el trigger los lee en cada orden.

**Atajo:** copia `.env.localdb.example` a `.env.localdb`, ajusta tus datos de PostgreSQL y ejecuta `npm run db:setup` (crea la base, aplica el esquema, carga los datos de prueba y la cartelera completa; repetible). Lo siguiente es el procedimiento manual equivalente.

1. Crea una base PostgreSQL vacía (por ejemplo `cine_local` en el puerto 5433).
2. Copia `.env.localdb.example` a `.env.localdb` y ajusta host, puerto, usuario y base.
3. `psql -f db/schema.sql <base>` — tablas, funciones y vistas (ya incluye la migración).
4. Datos:
   - `node db/seed.js` — datos de prueba: 2 usuarios (ver el arreglo `USERS`), 14 películas con 7 días de funciones, bar y recompensas.
   - o carga un volcado propio de datos con `pg_dump --data-only` (no lo subas al repo: trae correos y hashes).
5. Si tus datos son antiguos, `psql -f db/dev-funciones.sql <base>` agrega 3 funciones diarias por 7 días a cada película activa (solo desarrollo local; es idempotente).
6. Si importaste datos con ids fijos, `psql -f db/resync-sequences.sql <base>` resincroniza las secuencias (si no, crear recompensas, productos o usuarios falla con "duplicate key").
7. `npm run db:cartelera` — cartelera completa: 24 películas, 18 estrenos, funciones para 14 días, reseñas y compras de los usuarios que ya existan. **Reemplaza** películas, funciones, órdenes, puntos y reseñas; conserva los usuarios. Las fechas se calculan desde hoy: vuelve a ejecutarlo cuando se acaben las funciones. Solo corre contra una base local. El contenido está en `db/catalogo.js`.
   Alternativa mínima: `psql -f db/datos-demo-admin.sql <base>` carga 30 órdenes (4 de hoy) con sus entradas y productos, 8 alertas y 13 registros de auditoría para que el panel de administración se vea con datos. Es idempotente.
8. `node db/run-local.js` — arranca el backend con `.env.localdb` (ignora `.env`, que apunta a producción).
9. En la raíz: `npx ng serve` (`src/environments/environment.ts` apunta a `http://localhost:3000/api`).

Para una base que ya existe con el esquema anterior, aplica solo las migraciones que le falten (`migrations/001` a `004`); son idempotentes.

El login con Google/Facebook/GitHub no funciona en local (credenciales OAuth deshabilitadas).
