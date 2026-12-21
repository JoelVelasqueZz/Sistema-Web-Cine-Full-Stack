# Base de datos local

El esquema original no estaba en el repo; `schema.sql` se reconstruyó a partir de las consultas del backend.

1. Crea una base PostgreSQL vacía (por ejemplo `cine_local` en el puerto 5433).
2. Copia `.env.localdb.example` a `.env.localdb` y ajusta host, puerto, usuario y base.
3. `psql -f db/schema.sql <base>` — crea tablas, funciones y vistas.
4. `node db/seed.js` — usuarios de prueba (ver el arreglo `USERS` del archivo), 14 películas con funciones, bar, recompensas.
5. `node db/run-local.js` — arranca el backend con `.env.localdb` (ignora `.env`, que apunta a producción).
6. En la raíz: `npx ng serve` (`src/environments/environment.ts` apunta a `http://localhost:3000/api`).

El login con Google/Facebook/GitHub no funciona en local (credenciales OAuth deshabilitadas).
