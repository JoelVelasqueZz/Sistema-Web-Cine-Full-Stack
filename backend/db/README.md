# Base de datos local

`schema.sql` es el esquema completo (PostgreSQL 17). Ya incluye las migraciones `migrations/001` a `004`, que sirven para poner al día una base creada antes de ellas:

- 001: columnas y tablas que el código usa y el esquema antiguo no tenía.
- 002: `alertas_sistema`, `auditoria_sistema` y sus funciones/triggers (auditoría, alertas, validación de órdenes, métricas del resumen). Sin esto el panel de administración da error al cargar alertas.
- 003: umbrales de alertas configurables (ver abajo) y alerta de cliente con compras acumuladas altas.
- 004: corrige tres vistas de reportes que inflaban las cifras (gasto por cliente, películas y productos más vendidos).

`003` hace que las alertas dependan de la tabla `configuracion_sistema` (claves `alerta_orden_monto`, `alerta_cliente_monto`, `alerta_cliente_dias`): el administrador cambia los umbrales desde Configuración y el trigger los lee en cada orden.

## Uso

Los comandos se ejecutan desde la raíz del proyecto y usan `backend/.env.localdb` (ver el README principal).

| Comando | Qué hace |
|---|---|
| `npm run db:up` | Levanta PostgreSQL 17 en Docker, en `127.0.0.1` y el puerto de `DB_PORT` (5442). |
| `npm run db:setup` | Crea la base si no existe, aplica el esquema y carga los datos de prueba. En una base nueva carga también la cartelera completa. Se puede repetir sin perder datos. |
| `npm run db:cartelera` | Renueva la cartelera con fechas desde hoy. **Reemplaza** películas, funciones, compras, puntos y reseñas; conserva los usuarios. |
| `npm run migrate` | Aplica solo las migraciones, sin tocar los datos. Para una base que ya existe. |
| `npm run db:down` | Detiene PostgreSQL. Los datos quedan en el volumen de Docker. |

- `npm --prefix backend run db:setup -- --sin-demo` no carga las compras y alertas de ejemplo.
- Cambiar `DB_PASSWORD` después de crear la base no cambia la contraseña guardada en el volumen: PostgreSQL la toma solo la primera vez.

## Archivos

- `seed.js`: 2 usuarios de prueba (arreglo `USERS`), bar, recompensas y películas mínimas.
- `actualizar-catalogo.js` y `catalogo.js`: cartelera completa, estrenos, funciones para 14 días, reseñas y compras de los usuarios que ya existan. Solo acepta una base local.
- `datos-demo-admin.sql`: compras, alertas y auditoría de ejemplo para el panel de administración.
- `dev-funciones.sql`: agrega 3 funciones diarias por 7 días a cada película activa. No lo usa ningún comando.
- `resync-sequences.sql`: ajusta los contadores de ids si importas datos con ids fijos.
