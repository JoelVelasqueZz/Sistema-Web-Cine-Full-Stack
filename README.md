# Parky Films

Sistema web de cine de extremo a extremo: cartelera, compra de entradas con selección de asientos, bar, puntos y recompensas, y un panel de administración con alertas, auditoría y configuración.

Proyecto académico de 5.º semestre (Tecnologías Web), hecho en Machala, Ecuador.

## Qué incluye

**Para el cliente**
- Cartelera, estrenos, búsqueda y detalle de película con tráiler y reseñas.
- Compra de entradas: elegir función, asientos (con zona VIP) y pagar con tarjeta o PayPal (los dos pagos son simulados).
- Bar con combos, tamaños y extras; carrito único para entradas y productos.
- Puntos por compra y catálogo de recompensas.
- Perfil, favoritas, historial de actividad, historial de compras y de puntos, sugerencias.
- Recuperación de contraseña por correo.

**Para el administrador** (`/admin`)
- Resumen con métricas y alertas generadas por triggers de la base de datos (por ejemplo, un cliente que supera cierto monto de compras).
- Gestión de películas, estrenos, funciones, bar, recompensas, usuarios y puntos.
- Configuración real: impuesto, cargo por servicio, multiplicador VIP, puntos por dólar, puntos de bienvenida y umbrales de alertas. Los cambios se aplican en toda la app.
- Registros de errores y auditoría.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | Angular 19, TypeScript, Bootstrap 5 |
| Backend | Node.js, Express, JWT, Passport (Google), Nodemailer |
| Base de datos | PostgreSQL 17 en Docker |
| Correo | Gmail/SMTP (recuperación de contraseña) y EmailJS (confirmación de compra) |

## Probarlo en tu computador

Necesitas **Node.js 18.19 o superior** y **Docker Desktop** abierto. Todos los comandos se ejecutan desde la raíz del proyecto.

### 1. Descargar e instalar

```bash
git clone https://github.com/JoelVelasqueZz/Sistema-Web-Cine-Full-Stack.git
cd Sistema-Web-Cine-Full-Stack
npm install
npm --prefix backend install
```

### 2. Configurar

Copia la plantilla de configuración:

```bash
cp backend/.env.localdb.example backend/.env.localdb        # en Windows (cmd): copy backend\.env.localdb.example backend\.env.localdb
```

En `backend/.env.localdb` cambia estos tres valores, que en la plantilla dicen `cambiar`:

- `DB_PASSWORD`: la contraseña que tendrá tu base local. Elígela antes de crearla.
- `JWT_SECRET` y `SESSION_SECRET`: dos claves largas y distintas. Genera cada una con:

  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

Si falta alguna de las dos claves, el backend no arranca e indica cuál completar.

### 3. Crear la base de datos

```bash
npm run db:up       # levanta PostgreSQL en Docker (puerto 5442)
npm run db:setup    # crea las tablas y los datos de prueba
```

`db:setup` carga usuarios, cartelera con funciones para 14 días, bar, recompensas y compras de ejemplo. Repetirlo no borra nada.

Cuando se acaben las funciones, renueva la cartelera con `npm run db:cartelera`. **Reemplaza las películas, las funciones, las compras y los puntos**; los usuarios se conservan.

Los usuarios de prueba (administrador y cliente) están en el arreglo `USERS` de `backend/db/seed.js`.

### 4. Arrancar

Abre dos terminales:

```bash
npm run backend     # terminal 1: API en http://localhost:3100
npm start           # terminal 2: aplicación en http://localhost:4200
```

Abre <http://localhost:4200>. Para detener la base sin perder los datos: `npm run db:down`.

Más detalles de la base, las migraciones y los scripts en [`backend/db/README.md`](backend/db/README.md).

## Pruebas y compilación

```bash
npm run test:ci             # pruebas de Angular (necesita Chrome)
npm --prefix backend test   # pruebas del backend
npm run build               # compilación optimizada
```

## Correos

El proyecto envía correos en dos lugares y **ninguno viene configurado en el repositorio**. Así, quien lo descargue no usa las cuentas de nadie más.

**Recuperación de contraseña** (backend, Nodemailer)
- Sin configurar: al pedir "Olvidé mi contraseña" la pantalla muestra el enlace de recuperación directamente. Todo el flujo se puede probar sin correo.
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
  4. Pégalos en `emailjs` dentro de `src/environments/environment.ts`. No subas ese archivo con tus claves a un repositorio público.

## Limitaciones

- El inicio de sesión con Google necesita credenciales propias (`GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`). El registro y el login con correo funcionan sin configurar nada.
- Los pagos no cobran dinero real: la tarjeta no se envía a ningún banco y PayPal abre una ventana simulada.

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

- `backend/.env.localdb` está en `.gitignore`: no se suben credenciales.
- Los usuarios y contraseñas de `backend/db/seed.js` son de prueba. No los uses en un servidor real.
