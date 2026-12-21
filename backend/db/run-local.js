// Arranca el backend contra la base LOCAL, ignorando backend/.env (apunta a producción/Railway).
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env.localdb') });
require('../server.js');
