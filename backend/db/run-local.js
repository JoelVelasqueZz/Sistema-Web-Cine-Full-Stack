// Arranca el backend contra la base LOCAL, sin leer nunca backend/.env
// (ese archivo apunta a producción/Railway y trae credenciales reales, por ejemplo las del correo).
const path = require('path');
const dotenv = require('dotenv');
const archivoLocal = path.join(__dirname, '..', '.env.localdb');

dotenv.config({ path: archivoLocal });

// server.js llama a dotenv.config() sin ruta, lo que cargaría backend/.env y rellenaría
// las variables que falten en .env.localdb. Se fuerza a que siempre use el archivo local.
const configOriginal = dotenv.config.bind(dotenv);
dotenv.config = (opciones = {}) => configOriginal({ ...opciones, path: archivoLocal });

require('../server.js');
