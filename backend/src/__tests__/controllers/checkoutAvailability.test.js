jest.mock('../../config/database', () => ({ query: jest.fn(), pool: {} }));

const { query } = require('../../config/database');
const checkout = require('../../controllers/orders/checkoutController');

const FUNCION = '11111111-1111-1111-1111-111111111111';
const pelicula = (asientos, cantidad = asientos.length) => ({
  tipo: 'pelicula', cantidad, pelicula: { titulo: 'Coco' }, funcion: { id: FUNCION }, asientos_seleccionados: asientos
});
const bar = (id) => ({ tipo: 'bar', cantidad: 1, producto_id: id, barProduct: { id, nombre: 'Canguil' } });

// Lo que devuelve la base: solo funciones activas, asientos libres y productos a la venta
function base({ cupo = null, libres = [], productos = [] }) {
  query.mockImplementation(async (sql) => {
    if (/FROM funciones_cine/.test(sql)) return { rows: cupo === null ? [] : [{ id: FUNCION, asientos_disponibles: cupo }] };
    if (/FROM asientos/.test(sql)) return { rows: libres.map((asiento) => ({ funcion_id: FUNCION, asiento })) };
    if (/FROM productos_bar/.test(sql)) return { rows: productos.map((id) => ({ id: String(id) })) };
    throw new Error(`Consulta no prevista: ${sql}`);
  });
}

describe('Disponibilidad del carrito', () => {
  beforeEach(() => query.mockReset());

  test('acepta asientos libres y productos a la venta', async () => {
    base({ cupo: 10, libres: ['A1', 'A2'], productos: [7] });
    const r = await checkout.checkItemsAvailability([pelicula(['A1', 'A2']), bar(7)]);
    expect(r).toMatchObject({ allAvailable: true, errors: [] });
    expect(r.itemsStatus.map((i) => i.disponible)).toEqual([true, true]);
  });

  test('rechaza un asiento ocupado y dice cuál es', async () => {
    base({ cupo: 10, libres: ['A1'] });
    const r = await checkout.checkItemsAvailability([pelicula(['A1', 'A2'])]);
    expect(r.allAvailable).toBe(false);
    expect(r.errors).toEqual(['Coco: Asientos no disponibles: A2']);
  });

  test('rechaza el mismo asiento repetido en el carrito', async () => {
    base({ cupo: 10, libres: ['A1'] });
    const r = await checkout.checkItemsAvailability([pelicula(['A1']), pelicula(['A1'])]);
    expect(r.itemsStatus.map((i) => i.disponible)).toEqual([true, false]);
  });

  test('suma las entradas de la misma función al comparar con el cupo', async () => {
    base({ cupo: 3 });
    const r = await checkout.checkItemsAvailability([pelicula([], 2), pelicula([], 2)]);
    expect(r.errors).toEqual(['Coco: No quedan asientos suficientes']);
  });

  test('rechaza una función inactiva o inexistente', async () => {
    base({ cupo: null, libres: ['A1'] });
    const r = await checkout.checkItemsAvailability([pelicula(['A1'])]);
    expect(r.errors).toEqual(['Coco: La función ya no está disponible']);
  });

  test('rechaza un producto retirado del bar y no consulta funciones', async () => {
    base({ productos: [] });
    const r = await checkout.checkItemsAvailability([bar(7)]);
    expect(r.errors).toEqual(['Canguil: Producto no disponible']);
    expect(query).toHaveBeenCalledTimes(1);
  });
});
