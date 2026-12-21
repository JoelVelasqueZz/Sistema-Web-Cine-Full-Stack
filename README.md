# Parky Films

Sistema web de cine de extremo a extremo: cartelera, compra de entradas con selección de asientos, bar, puntos y recompensas, y un panel de administración con alertas, auditoría y configuración.

Proyecto académico de 5.º semestre (Tecnologías Web), hecho en Machala, Ecuador.

## Qué incluye

**Para el cliente**
- Cartelera, estrenos, búsqueda y detalle de película con tráiler y reseñas.
- Compra de entradas: elegir función, asientos (con zona VIP) y pagar con tarjeta o PayPal.
- Bar con combos, tamaños y extras; carrito único para entradas y productos.
- Puntos por compra, código de referido y catálogo de recompensas.
- Perfil, favoritas, historial de actividad, historial de compras y de puntos, sugerencias.
- Recuperación de contraseña por correo.

**Para el administrador** (`/admin`)
- Resumen con métricas y alertas generadas por triggers de la base de datos (por ejemplo, un cliente que supera cierto monto de compras).
- Gestión de películas, estrenos, funciones, bar, recompensas, usuarios y puntos.
- Configuración real: impuesto, cargo por servicio, multiplicador VIP, puntos por dólar, puntos de bienvenida y de referido, y umbrales de alertas. Los cambios se aplican en toda la app.
- Registros de errores y auditoría.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | Angular 19, TypeScript, Bootstrap 5 |
| Backend | Node.js, Express, JWT, Passport (OAuth), Nodemailer |
| Base de datos | PostgreSQL 14 o superior (probado con 17) |
| Correo | Gmail/SMTP (recuperación de contraseña) y EmailJS (confirmación de compra) |

## Probarlo en tu computador

Necesitas **Node.js 18 o superior** y **PostgreSQL** instalado y en marcha.

```bash
# 1. Descargar el proyecto
git clone https://github.com/JoelVelasqueZz/Sistema-Web-Cine-Full-Stack.git
cd Sistema-Web-Cine-Full-Stack

# 2. Instalar dependencias (frontend y backend)
npm install
cd backend && npm install
```

### Base de datos

En `backend/`, copia la plantilla de configuración y ajusta usuario, contraseña y puerto de **tu** PostgreSQL:

```bash
cp .env.localdb.example .env.localdb        # en Windows: copy .env.localdb.example .env.localdb
```

Luego crea la base con un solo comando:

```bash
npm run db:setup
```

Esto crea la base `cine_local` (si no existe), aplica el esquema `backend/db/schema.sql` y carga datos de prueba: usuarios, películas con funciones de los próximos 7 días, bar, recompensas y pedidos de ejemplo para el panel de administración. Se puede repetir sin problema. Con `npm run db:setup -- --sin-demo` no se cargan los pedidos y alertas de ejemplo.

Los usuarios de prueba (administrador y cliente) están en el arreglo `USERS` de `backend/db/seed.js`. Son solo para desarrollo local.

> ¿Prefieres hacerlo a mano o usar tus propios datos? Los archivos están en `backend/db/` y se explican en [`backend/db/README.md`](backend/db/README.md).

### Arrancar

Abre dos terminales.

```bash
# Terminal 1: backend en http://localhost:3000
cd backend
npm run local

# Terminal 2: frontend en http://localhost:4200
npm run dev
```

Abre <http://localhost:4200>.

`npm run local` usa solo `backend/.env.localdb` y **nunca** lee `backend/.env`, así que no puede tocar una base de producción por accidente.

## Correos

El proyecto envía correos en dos lugares y **ninguno viene configurado en el repositorio**. Así, quien lo descargue no usa las cuentas de nadie más.

**Recuperación de contraseña** (backend, Nodemailer)
- Sin configurar: al pedir "Olvidé mi contraseña" la pantalla muestra el enlace de recuperación directamente (solo fuera de producción). Todo el flujo se puede probar sin correo.
- Para enviar correos reales con Gmail: activa la verificación en dos pasos, crea una *contraseña de aplicación* y añade en `backend/.env.localdb`:
  ```
  EMAIL_SERVICE=gmail
  EMAIL_USER=tu-correo@gmail.com
  EMAIL_PASSWORD=la-contraseña-de-aplicación
  ```

**Confirmación de compra** (frontend, EmailJS)
- Sin configurar: la compra funciona y simplemente no se envía el correo.
- Para activarlo necesitas tu propia cuenta gratuita de EmailJS:
  1. Crea una cuenta en [emailjs.com](https://www.emailjs.com) y conecta un servicio de correo (por ejemplo Gmail).
  2. Crea una plantilla. Los parámetros que usa están en `src/app/services/email.service.ts` (`to_email`, `to_name`, `order_id`, `total_amount`, `movies_details`, etc.).
  3. Copia tu *Public Key*, el *Service ID* y el *Template ID*.
  4. **En local:** pégalos en `emailjs` dentro de `src/environments/environment.ts`. No subas ese archivo con tus claves a un repositorio público.
  5. **En producción:** define las variables `EMAILJS_PUBLIC_KEY`, `EMAILJS_SERVICE_ID` y `EMAILJS_TEMPLATE_ID` en tu plataforma antes de `npm run build`. El script `scripts/emailjs-env.js` las escribe en `environment.prod.ts` durante el build.

## Limitaciones en local

- El inicio de sesión con Google, Facebook y GitHub no funciona sin credenciales OAuth propias (en local vienen deshabilitadas). El registro y login con correo funcionan normal.
- Los pagos con PayPal requieren `PAYPAL_CLIENT_ID` y `PAYPAL_CLIENT_SECRET` (modo `sandbox`).

## Despliegue

1. **Base de datos:** crea una PostgreSQL (Railway, Supabase, etc.) y carga `backend/db/schema.sql`. Si ya tienes una base anterior, aplica solo las migraciones que falten en `backend/db/migrations/` (`001`, `002`, `003`; son idempotentes).
2. **Backend:** copia `backend/.env.example` a `backend/.env` en el servidor y rellena los valores (base, `JWT_SECRET`, URLs, correo). Define `FRONTEND_URL` con la dirección pública del frontend: de ahí sale el enlace del correo de recuperación.
3. **Frontend:** edita `src/environments/environment.prod.ts` con la URL de tu backend y compila con `npm run build`. Si quieres el correo de confirmación de compra, define antes `EMAILJS_PUBLIC_KEY`, `EMAILJS_SERVICE_ID` y `EMAILJS_TEMPLATE_ID` (ver *Correos*).

## Estructura

```
src/                     Frontend Angular
  app/components/        Pantallas (cliente y admin)
  app/services/          Acceso a la API y lógica compartida
  styles.css             Sistema de diseño (colores, tipografía, piezas compartidas)
backend/
  server.js              Arranque de Express
  src/                   Rutas, controladores, modelos y configuración
  db/                    Esquema, migraciones, datos de prueba y scripts (ver su README)
```

## Seguridad

- `backend/.env` y `backend/.env.localdb` están en `.gitignore`: nunca se suben credenciales.
- Los usuarios y contraseñas de `backend/db/seed.js` son de prueba. No los uses en un servidor real.
- Si publicas tu propia versión, genera `JWT_SECRET` y `SESSION_SECRET` nuevos y largos.
