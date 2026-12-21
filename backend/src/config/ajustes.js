// Ajustes numéricos del sistema (tabla configuracion_sistema), con valores por defecto.
// El panel de administración los cambia y todo el backend los lee desde aquí.
const { query } = require('./database');

const DEFECTOS = {
  puntos_por_dolar: 1,
  puntos_bienvenida: 50,
  puntos_referido: 100,
  puntos_nuevo_usuario: 25,
  precio_entrada_base: 8.5,
  precio_vip_multiplicador: 1.5,
  impuesto_porcentaje: 8,
  cargo_servicio_porcentaje: 5
};

const VIGENCIA_MS = 15000;
let cache = null;
let cacheHasta = 0;

async function obtenerAjustes() {
  if (cache && Date.now() < cacheHasta) return cache;

  const ajustes = { ...DEFECTOS };
  try {
    const { rows } = await query(
      "SELECT clave, valor FROM configuracion_sistema WHERE tipo = 'number' AND clave = ANY($1)",
      [Object.keys(DEFECTOS)]
    );
    for (const { clave, valor } of rows) {
      const numero = parseFloat(valor);
      // Cero es un valor válido (por ejemplo, impuesto 0%); solo se descartan los datos inválidos
      if (Number.isFinite(numero) && numero >= 0) ajustes[clave] = numero;
    }
  } catch (error) {
    console.error('No se pudieron leer los ajustes, se usan los valores por defecto:', error.message);
    return ajustes;
  }

  cache = ajustes;
  cacheHasta = Date.now() + VIGENCIA_MS;
  return ajustes;
}

// Se llama al guardar un cambio de configuración para que se aplique de inmediato
function invalidarAjustes() {
  cache = null;
  cacheHasta = 0;
}

// Subtotal -> cargo por servicio, impuestos y total, con los porcentajes configurados
async function calcularTotales(subtotal) {
  const a = await obtenerAjustes();
  const cargo = subtotal * (a.cargo_servicio_porcentaje / 100);
  const impuestos = (subtotal + cargo) * (a.impuesto_porcentaje / 100);
  const redondear = (n) => Math.round(n * 100) / 100;
  return {
    subtotal: redondear(subtotal),
    cargoServicio: redondear(cargo),
    impuestos: redondear(impuestos),
    total: redondear(subtotal + cargo + impuestos)
  };
}

module.exports = { obtenerAjustes, invalidarAjustes, calcularTotales, DEFECTOS };
