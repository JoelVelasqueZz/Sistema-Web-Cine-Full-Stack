// Claves obligatorias del backend. No hay valores de respaldo: sin ellas no arranca.
const REQUIRED = ['JWT_SECRET', 'SESSION_SECRET'];
const TEMPLATE_VALUE = 'cambiar'; // el que trae .env.localdb.example

const isMissing = (value) => !value || !value.trim() || value.trim() === TEMPLATE_VALUE;

function getSecret(name) {
  const value = process.env[name];
  if (isMissing(value)) {
    throw new Error(
      `Falta ${name}. Escribe un valor propio en la línea ${name}= de backend/.env.localdb. ` +
      `Puedes generarlo con: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
    );
  }
  return value;
}

function checkSecrets() {
  REQUIRED.forEach(getSecret);
}

module.exports = { getSecret, checkSecrets };
