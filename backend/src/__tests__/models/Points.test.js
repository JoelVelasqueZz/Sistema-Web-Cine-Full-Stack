jest.mock('../../config/database', () => ({ query: jest.fn() }));
jest.mock('../../config/ajustes', () => ({ obtenerAjustes: jest.fn() }));

const { query } = require('../../config/database');
const { obtenerAjustes } = require('../../config/ajustes');
const Points = require('../../models/Points');

// Base mínima en memoria: responde a las consultas que hace el modelo
let saldo;
let movimientos;

function simularBase() {
  query.mockImplementation(async (sql, params) => {
    if (/SELECT 1 FROM transacciones_puntos/.test(sql)) {
      return { rows: movimientos.filter((m) => m.metadata && m.metadata.tipo === 'bienvenida') };
    }
    if (/INSERT INTO transacciones_puntos/.test(sql)) {
      const tipo = /'ganancia'/.test(sql) ? 'ganancia' : 'uso';
      movimientos.push({ tipo, puntos: params[1], anteriores: params[3], nuevos: params[4], metadata: params[5] && JSON.parse(params[5]) });
      return { rows: [{ id: movimientos.length }] };
    }
    if (/UPDATE puntos_usuario/.test(sql)) {
      const gana = /total_ganados = total_ganados \+/.test(sql);
      saldo += gana ? params[1] : -params[1];
      return { rows: [{ puntos_actuales: saldo }] };
    }
    if (/FROM puntos_usuario/.test(sql)) return { rows: [{ puntos_actuales: saldo }] };
    throw new Error(`Consulta no prevista: ${sql}`);
  });
}

describe('Points', () => {
  const points = new Points();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    saldo = 0;
    movimientos = [];
    simularBase();
    obtenerAjustes.mockResolvedValue({ puntos_por_dolar: 2, puntos_bienvenida: 50 });
  });
  afterEach(() => console.error.mockRestore());

  test('da los puntos de bienvenida configurados una sola vez', async () => {
    expect(await points.giveWelcomePoints(1)).toMatchObject({ puntos_agregados: 50, puntos_nuevos: 50 });
    expect(await points.giveWelcomePoints(1)).toMatchObject({ puntos_agregados: 0, puntos_nuevos: 50 });
    expect(saldo).toBe(50);
    expect(movimientos).toHaveLength(1);
  });

  test('no da puntos de bienvenida si el ajuste es cero', async () => {
    obtenerAjustes.mockResolvedValue({ puntos_por_dolar: 1, puntos_bienvenida: 0 });
    expect(await points.giveWelcomePoints(1)).toMatchObject({ puntos_agregados: 0 });
    expect(movimientos).toHaveLength(0);
  });

  test('una compra da puntos según el ajuste, redondeando hacia abajo', async () => {
    const r = await points.processPointsForPurchase(1, 10.75, { order_id: 'abc' });
    expect(r).toMatchObject({ puntos_agregados: 21, puntos_nuevos: 21, rate: 2 });
    expect(movimientos[0]).toMatchObject({ tipo: 'ganancia', anteriores: 0, nuevos: 21, metadata: { orden_id: 'abc' } });
  });

  test('usar puntos descuenta el saldo y registra el movimiento', async () => {
    saldo = 100;
    expect(await points.usePoints(1, 30, 'Canje')).toMatchObject({ puntos_usados: 30, puntos_nuevos: 70 });
    expect(movimientos[0]).toMatchObject({ tipo: 'uso', anteriores: 100, nuevos: 70 });
  });

  test('no deja usar más puntos de los disponibles', async () => {
    saldo = 10;
    await expect(points.usePoints(1, 11, 'Canje')).rejects.toThrow('Puntos insuficientes');
    expect(saldo).toBe(10);
    expect(await points.canUsePoints(1, 10)).toBe(true);
    expect(await points.canUsePoints(1, 11)).toBe(false);
  });

  test('100 puntos equivalen a un dólar', () => {
    expect(points.getPointsValue(100)).toBe(1);
    expect(points.getPointsValue(255)).toBe(2.55);
    expect(points.getPointsValue(0)).toBe(0);
    expect(points.getPointsValue(-5)).toBe(0);
  });
});
