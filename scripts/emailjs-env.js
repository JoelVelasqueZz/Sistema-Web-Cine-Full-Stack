// Se ejecuta antes de `npm run build`. Si defines las variables EMAILJS_PUBLIC_KEY,
// EMAILJS_SERVICE_ID y EMAILJS_TEMPLATE_ID (por ejemplo en Railway), las escribe en
// src/environments/environment.prod.ts durante el build. Así las claves no viven en el repositorio.
// Sin variables no hace nada: el correo de confirmación de compra queda desactivado.
const fs = require('fs');
const path = require('path');

const { EMAILJS_PUBLIC_KEY: publicKey, EMAILJS_SERVICE_ID: serviceId, EMAILJS_TEMPLATE_ID: templateId } = process.env;
if (!publicKey || !serviceId || !templateId) {
  console.log('EmailJS: sin variables EMAILJS_*; el correo de confirmación queda desactivado.');
  process.exit(0);
}
const archivo = path.join(__dirname, '..', 'src', 'environments', 'environment.prod.ts');
const original = fs.readFileSync(archivo, 'utf8');
const linea = `emailjs: { publicKey: ${JSON.stringify(publicKey)}, serviceId: ${JSON.stringify(serviceId)}, templateId: ${JSON.stringify(templateId)} }`;
const nuevo = original.replace(/emailjs:\s*\{[^}]*\}/, () => linea);
if (nuevo === original && !original.includes(linea)) { console.error('EmailJS: no se encontró la sección emailjs en environment.prod.ts'); process.exit(1); }
fs.writeFileSync(archivo, nuevo);
console.log('EmailJS: claves aplicadas a environment.prod.ts');
