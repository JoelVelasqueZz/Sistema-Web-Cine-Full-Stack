const Order = require('../../models/Order');
const Points = require('../../models/Points');
const { query } = require('../../config/database');
const { calcularTotales } = require('../../config/ajustes');

class CheckoutController {
  constructor() {
    this.orderModel = new Order();
    this.pointsModel = new Points();
    
    // 🔧 SOLUCIÓN: Bind de métodos para mantener contexto
    this.initializeCheckout = this.initializeCheckout.bind(this);
    this.validateAvailability = this.validateAvailability.bind(this);
    this.applyPoints = this.applyPoints.bind(this);
    this.processPayment = this.processPayment.bind(this);
  }

  // ==================== INICIALIZAR CHECKOUT ====================
  
  async initializeCheckout(req, res) {
    try {
      console.log('🛒 Inicializando proceso de checkout...');
      
      const userId = req.user?.id;
      const { cartItems } = req.body;
      
      if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'El carrito está vacío'
        });
      }

      // Validar items del carrito
      const validation = this.validateAndProcessCart(cartItems);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: 'Items del carrito inválidos',
          errors: validation.errors
        });
      }

      // Calcular totales
      const totals = await this.calculateTotals(validation.processedItems);
      
      // Obtener puntos del usuario
      let userPoints = null;
      let pointsToEarn = 0;
      try {
        const pointsData = await this.pointsModel.getUserPoints(userId);
        const config = await this.pointsModel.getSystemConfig();
        userPoints = pointsData.puntos_actuales || 0;
        pointsToEarn = Math.floor(totals.total * config.puntos_por_dolar);
      } catch (error) {
        console.error('⚠️ Error obteniendo puntos del usuario:', error);
      }

      // Preparar respuesta
      const checkoutData = {
        user: {
          id: userId,
          points: userPoints
        },
        cart: {
          items: validation.processedItems,
          summary: {
            totalItems: validation.processedItems.reduce((sum, item) => sum + item.cantidad, 0),
            totalPeliculas: validation.processedItems
              .filter(item => item.tipo === 'pelicula')
              .reduce((sum, item) => sum + item.cantidad, 0),
            totalProductosBar: validation.processedItems
              .filter(item => item.tipo === 'bar')
              .reduce((sum, item) => sum + item.cantidad, 0)
          }
        },
        totals,
        points: {
          available: userPoints,
          toEarn: pointsToEarn,
          value: userPoints ? this.pointsModel.getPointsValue(userPoints) : 0
        },
        paymentMethods: ['tarjeta', 'paypal'],
        policies: {
          serviceFeePercent: 5,
          taxPercent: 8,
          cancellationPolicy: 'Las órdenes pueden cancelarse hasta 2 horas antes de la función'
        }
      };

      res.json({
        success: true,
        data: checkoutData
      });

    } catch (error) {
      console.error('❌ Error inicializando checkout:', error);
      res.status(500).json({
        success: false,
        message: 'Error al inicializar el checkout',
        error: process.env.NODE_ENV === 'development' ? error.message : 'Error interno'
      });
    }
  }

  // ==================== VALIDAR DISPONIBILIDAD ====================

  async validateAvailability(req, res) {
    try {
      console.log('🔍 Validando disponibilidad...');
      
      const { cartItems } = req.body;
      
      if (!cartItems || !Array.isArray(cartItems)) {
        return res.status(400).json({
          success: false,
          message: 'Items del carrito requeridos'
        });
      }

      const validation = await this.checkItemsAvailability(cartItems);
      
      res.json({
        success: validation.allAvailable,
        data: {
          available: validation.allAvailable,
          items: validation.itemsStatus,
          errors: validation.errors
        }
      });

    } catch (error) {
      console.error('❌ Error validando disponibilidad:', error);
      res.status(500).json({
        success: false,
        message: 'Error al validar disponibilidad',
        error: process.env.NODE_ENV === 'development' ? error.message : 'Error interno'
      });
    }
  }

  // ==================== APLICAR PUNTOS ====================

  async applyPoints(req, res) {
  try {
    console.log('💰 Aplicando puntos al checkout...');
    
    const userId = req.user?.id;
    const { puntosAUsar, total } = req.body;
    
    // 🔧 VALIDACIONES CORREGIDAS
    if (!puntosAUsar || puntosAUsar <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Cantidad de puntos inválida'
      });
    }

    // 🔧 NUEVA VALIDACIÓN: Límite máximo por compra
    const maxPointsAllowed = Math.floor(total * 100); // $1 = 100 puntos (valor fijo de canje)
    if (puntosAUsar > maxPointsAllowed) {
      return res.status(400).json({
        success: false,
        message: `Máximo ${maxPointsAllowed} puntos para esta compra (${total.toFixed(2)})`
      });
    }

    // Verificar si el usuario tiene suficientes puntos
    const canUse = await this.pointsModel.canUsePoints(userId, puntosAUsar);
    if (!canUse) {
      return res.status(400).json({
        success: false,
        message: 'Puntos insuficientes'
      });
    }

    // 🔧 CÁLCULO CORREGIDO: 100 puntos = $1.00
    const descuento = puntosAUsar / 100; // En lugar de this.pointsModel.getPointsValue(puntosAUsar)
    const nuevoTotal = Math.max(0, total - descuento);
    
    console.log(`🔧 Cálculo corregido: ${puntosAUsar} puntos = $${descuento.toFixed(2)} descuento`);
    
    res.json({
      success: true,
      data: {
        puntosAplicados: puntosAUsar,
        descuento: descuento,
        totalOriginal: total,
        nuevoTotal: nuevoTotal,
        ahorro: descuento
      }
    });

  } catch (error) {
    console.error('❌ Error aplicando puntos:', error);
    res.status(500).json({
      success: false,
      message: 'Error al aplicar puntos',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Error interno'
    });
  }
}

  // ==================== PROCESAR PAGO ====================

  async processPayment(req, res) {
    try {
      console.log('💳 Procesando pago...');
      
      const userId = req.user?.id;
      const paymentData = req.body;
      
      // Validar datos de pago
      const validation = this.validatePaymentData(paymentData);
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: 'Datos de pago inválidos',
          errors: validation.errors
        });
      }

      // Preparar datos de la orden
      const orderData = await this.prepareOrderData(userId, paymentData);
      
      // Crear la orden
      const orderResult = await this.orderModel.createOrder(orderData);
      
      if (!orderResult.success) {
        throw new Error('Error al crear la orden');
      }

      // Procesar puntos (no bloquear si falla)
      let pointsResult = null;
      try {
        pointsResult = await this.pointsModel.processPointsForPurchase(
          userId,
          orderData.total,
          {
            order_id: orderResult.orderId,
            payment_method: paymentData.metodo_pago,
            items: paymentData.cartItems
          }
        );
      } catch (error) {
        console.error('⚠️ Error procesando puntos:', error);
      }

      // Responder con éxito
      res.status(201).json({
        success: true,
        message: 'Pago procesado exitosamente',
        data: {
          orderId: orderResult.orderId,
          fechaCreacion: orderResult.fechaCreacion,
          total: orderData.total,
          metodoPago: paymentData.metodo_pago,
          estado: 'completada',
          puntos: pointsResult ? {
            ganados: pointsResult.puntos_agregados || 0,
            total: pointsResult.puntos_nuevos || 0
          } : null,
          // Datos para confirmación
          confirmacion: {
            numeroOrden: orderResult.orderId,
            email: paymentData.email_cliente,
            nombre: paymentData.nombre_cliente,
            items: paymentData.cartItems.length,
            fecha: orderResult.fechaCreacion
          }
        }
      });

    } catch (error) {
      console.error('❌ Error procesando pago:', error);
      res.status(500).json({
        success: false,
        message: 'Error al procesar el pago',
        error: process.env.NODE_ENV === 'development' ? error.message : 'Error interno del servidor'
      });
    }
  }

  // ==================== MÉTODOS AUXILIARES PRIVADOS ====================

  validateAndProcessCart(cartItems) {
  const errors = [];
  const processedItems = [];
  
  for (let i = 0; i < cartItems.length; i++) {
    const item = cartItems[i];
    
    console.log(`🔍 Validando item ${i + 1}:`, item);
    
    // Validaciones básicas
    if (!item.tipo || !['pelicula', 'bar'].includes(item.tipo)) {
      errors.push(`Item ${i + 1}: Tipo inválido`);
      continue;
    }
    
    if (!item.cantidad || item.cantidad <= 0 || item.cantidad > 20) {
      errors.push(`Item ${i + 1}: Cantidad debe estar entre 1 y 20`);
      continue;
    }
    
    if (!item.precio || item.precio <= 0) {
      errors.push(`Item ${i + 1}: Precio inválido`);
      continue;
    }

    // Procesar según tipo
    if (item.tipo === 'pelicula') {
      const processedItem = this.processMovieItem(item);
      if (processedItem.error) {
        errors.push(`Item ${i + 1}: ${processedItem.error}`);
      } else {
        processedItems.push(processedItem);
      }
    } else if (item.tipo === 'bar') {
      // 🔧 ASEGURAR QUE EL ITEM TENGA TODOS LOS DATOS NECESARIOS
      const itemWithDefaults = {
        ...item,
        barProduct: item.barProduct || {
          id: item.producto_id,
          nombre: item.nombre || 'Producto del bar',
          categoria: item.categoria || 'general',
          precio: item.precio
        }
      };
      
      const processedItem = this.processBarItem(itemWithDefaults);
      if (processedItem.error) {
        errors.push(`Item ${i + 1}: ${processedItem.error}`);
      } else {
        console.log(`✅ Item del bar procesado:`, processedItem);
        processedItems.push(processedItem);
      }
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
    processedItems
  };
}
  processMovieItem(item) {
    if (!item.pelicula || !item.funcion) {
      return { error: 'Datos de película o función faltantes' };
    }
    
    return {
      tipo: 'pelicula',
      pelicula_id: item.pelicula.id,
      funcion_id: item.funcion.id,
      cantidad: item.cantidad,
      precio_unitario: item.precio,
      subtotal: item.precio * item.cantidad,
      asientos_seleccionados: this.validateSeatsFormat(item.asientos_seleccionados || []),
      tipo_asiento: item.precio > item.funcion.precio ? 'vip' : 'estandar',
      detalles: {
        titulo: item.pelicula.titulo,
        sala: item.funcion.sala,
        fecha: item.funcion.fecha,
        hora: item.funcion.hora,
        formato: item.funcion.formato
      }
    };
  }
  validateSeatsFormat(asientosSeleccionados) {
  if (!Array.isArray(asientosSeleccionados)) {
    return [];
  }
  
  const validSeats = [];
  
  for (const asiento of asientosSeleccionados) {
    // Validar formato: Letra + Número (ej: "A1", "E4", "J10")
    if (typeof asiento === 'string' && /^[A-Z]\d+$/.test(asiento)) {
      validSeats.push(asiento);
    } else {
      console.warn(`⚠️ Asiento inválido ignorado: ${asiento}`);
    }
  }
  
  console.log(`✅ Asientos validados: ${validSeats.join(', ')}`);
  return validSeats;
}
  processBarItem(item) {
  if (!item.barProduct) {
    return { error: 'Datos de producto del bar faltantes' };
  }
  
  // 🔧 ARREGLADO: Usar item.precio directamente si está disponible
  const precioUnitario = item.precio || parseFloat(item.barProduct.precio) || 0;
  const cantidad = item.cantidad || 1;
  const subtotal = precioUnitario * cantidad;
  
  console.log(`📦 Procesando item del bar:`, {
    nombre: item.barProduct.nombre,
    precio_original: item.barProduct.precio,
    precio_unitario: precioUnitario,
    cantidad: cantidad,
    subtotal: subtotal
  });
  
  return {
    tipo: 'bar',
    producto_id: item.barProduct.id || item.producto_id, // 🔧 Soporte para ambos formatos
    cantidad: cantidad,
    precio_unitario: precioUnitario, // 🔧 CORREGIDO: Asegurar que no sea null
    subtotal: subtotal,
    tamano_seleccionado: item.barOptions?.tamano || null,
    extras_seleccionados: item.barOptions?.extras || [],
    notas: item.barOptions?.notas || null,
    detalles: {
      nombre: item.barProduct.nombre,
      categoria: item.barProduct.categoria,
      es_combo: item.barProduct.es_combo || false
    }
  };
}

  // Cargo por servicio e impuestos salen de la configuración del sistema
  async calculateTotals(items) {
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    const t = await calcularTotales(subtotal);
    return { subtotal: t.subtotal, serviceFee: t.cargoServicio, taxes: t.impuestos, total: t.total };
  }

  validatePaymentData(paymentData) {
    const errors = [];
    
    // Validar datos básicos
    if (!paymentData.nombre_cliente?.trim()) {
      errors.push('Nombre del cliente requerido');
    }
    
    if (!paymentData.email_cliente?.trim()) {
      errors.push('Email del cliente requerido');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paymentData.email_cliente)) {
      errors.push('Email inválido');
    }
    
    if (!paymentData.metodo_pago || !['tarjeta', 'paypal'].includes(paymentData.metodo_pago)) {
      errors.push('Método de pago inválido');
    }
    
    if (!paymentData.cartItems || !Array.isArray(paymentData.cartItems) || paymentData.cartItems.length === 0) {
      errors.push('Carrito vacío');
    }
    
    // Validar datos específicos del método de pago
    if (paymentData.metodo_pago === 'tarjeta') {
      if (!paymentData.tarjeta?.numero?.replace(/\s/g, '')) {
        errors.push('Número de tarjeta requerido');
      }
      if (!paymentData.tarjeta?.cvv) {
        errors.push('CVV requerido');
      }
      if (!paymentData.tarjeta?.mes_expiracion || !paymentData.tarjeta?.anio_expiracion) {
        errors.push('Fecha de expiración requerida');
      }
    }
    
    if (paymentData.metodo_pago === 'paypal') {
      if (!paymentData.paypal?.transaction_id) {
        errors.push('ID de transacción de PayPal requerido');
      }
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

 async prepareOrderData(userId, paymentData) {
  // 🔧 CORREGIDO: Procesar items antes de usarlos
  const validation = this.validateAndProcessCart(paymentData.cartItems);
  if (!validation.valid) {
    throw new Error(`Items inválidos: ${validation.errors.join(', ')}`);
  }
  
  const processedItems = validation.processedItems;
  const totals = await this.calculateTotals(processedItems);
  
  console.log('🔍 Items procesados para orden:', processedItems);
  
  // Separar items por tipo usando los items YA PROCESADOS
  const movieItems = processedItems
    .filter(item => item.tipo === 'pelicula')
    .map(item => ({
      funcion_id: item.funcion_id,
      cantidad: item.cantidad,
      precio_unitario: item.precio_unitario,
      subtotal: item.subtotal,
      asientos_seleccionados: item.asientos_seleccionados || [],
      tipo_asiento: item.tipo_asiento || 'estandar'
    }));
  
  const barItems = processedItems
    .filter(item => item.tipo === 'bar')
    .map(item => {
      console.log('🔍 Preparando item del bar para BD:', item);
      return {
        producto_id: item.producto_id,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario, // 🔧 Ahora viene del processBarItem
        subtotal: item.subtotal,
        tamano_seleccionado: item.tamano_seleccionado,
        extras_seleccionados: item.extras_seleccionados,
        notas: item.notas
      };
    });
  
  console.log('🔍 Items del bar que se enviarán a BD:', barItems);
  
  return {
    usuario_id: userId,
    total: totals.total,
    subtotal: totals.subtotal,
    impuestos: totals.taxes,
    cargo_servicio: totals.serviceFee,
    metodo_pago: paymentData.metodo_pago === 'tarjeta' ? 'Tarjeta de Crédito' : 'PayPal',
    estado: 'completada',
    email_cliente: paymentData.email_cliente,
    nombre_cliente: paymentData.nombre_cliente,
    telefono_cliente: paymentData.telefono_cliente || null,
    paypal_transaction_id: paymentData.paypal?.transaction_id || null,
    paypal_payer_id: paymentData.paypal?.payer_id || null,
    paypal_status: paymentData.paypal?.status || null,
    items_peliculas: movieItems,
    items_bar: barItems
  };
}

  // Consulta en la base si cada item se puede comprar ahora. No reserva: los asientos se ocupan al crear la orden.
  async checkItemsAvailability(cartItems) {
    const funcionIds = [...new Set(cartItems.filter(i => i.tipo === 'pelicula').map(i => String(i.funcion?.id)))];
    const productoIds = [...new Set(cartItems.filter(i => i.tipo === 'bar').map(i => String(i.producto_id ?? i.barProduct?.id)))];

    const [funciones, asientos, productos] = await Promise.all([
      funcionIds.length ? query(
        'SELECT id::text AS id, asientos_disponibles FROM funciones_cine WHERE id::text = ANY($1) AND activo IS NOT FALSE',
        [funcionIds]) : { rows: [] },
      funcionIds.length ? query(
        `SELECT funcion_id::text AS funcion_id, fila || numero AS asiento FROM asientos
         WHERE funcion_id::text = ANY($1) AND esta_ocupado IS NOT TRUE AND esta_deshabilitado IS NOT TRUE`,
        [funcionIds]) : { rows: [] },
      productoIds.length ? query(
        'SELECT id::text AS id FROM productos_bar WHERE id::text = ANY($1) AND disponible IS NOT FALSE AND eliminado IS NOT TRUE',
        [productoIds]) : { rows: [] }
    ]);

    // Lo que toma un item deja de estar libre para los siguientes del mismo carrito
    const cupos = new Map(funciones.rows.map(f => [f.id, f.asientos_disponibles]));
    const asientosLibres = new Set(asientos.rows.map(a => `${a.funcion_id}:${a.asiento}`));
    const productosActivos = new Set(productos.rows.map(p => p.id));

    const revisarPelicula = (item) => {
      const funcionId = String(item.funcion?.id);
      if (!cupos.has(funcionId)) return 'La función ya no está disponible';

      const elegidos = item.asientos_seleccionados || [];
      const ocupados = elegidos.filter(a => !asientosLibres.delete(`${funcionId}:${a}`));
      if (ocupados.length > 0) return `Asientos no disponibles: ${ocupados.join(', ')}`;

      const cupo = cupos.get(funcionId);
      cupos.set(funcionId, cupo - item.cantidad);
      return item.cantidad > cupo ? 'No quedan asientos suficientes' : null;
    };

    const itemsStatus = [];
    const errors = [];
    for (const item of cartItems) {
      const esPelicula = item.tipo === 'pelicula';
      let problema;
      if (esPelicula) problema = revisarPelicula(item);
      else if (item.tipo === 'bar') problema = productosActivos.has(String(item.producto_id ?? item.barProduct?.id)) ? null : 'Producto no disponible';
      else problema = 'Tipo de item no reconocido';

      itemsStatus.push({ id: item.id, tipo: item.tipo, disponible: !problema, mensaje: problema || 'Disponible' });
      if (problema) {
        const nombre = esPelicula ? item.pelicula?.titulo : item.barProduct?.nombre;
        errors.push(nombre ? `${nombre}: ${problema}` : problema);
      }
    }

    return { allAvailable: errors.length === 0, itemsStatus, errors };
  }
}

module.exports = new CheckoutController();