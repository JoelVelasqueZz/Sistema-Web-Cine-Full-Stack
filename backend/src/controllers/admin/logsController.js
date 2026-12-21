// backend/src/controllers/admin/logsController.js - VERSIÓN CORREGIDA
const { query } = require('../../config/database'); // 🔧 FIX: Usar la función query consistente

const logsController = {
  // Obtener actividad reciente usando la vista
  async getRecentActivity(req, res) {
    try {
      console.log('📡 Obteniendo actividad reciente...');
      const { limit = 50, offset = 0 } = req.query;
      
      const queryText = `
        SELECT 
          tipo,
          descripcion,
          fecha,
          icono,
          color
        FROM vista_actividad_reciente 
        ORDER BY fecha DESC 
        LIMIT $1 OFFSET $2
      `;
      
      console.log('🔍 Query SQL:', queryText);
      console.log('🔍 Parámetros:', [limit, offset]);
      
      // 🔧 FIX: Usar la función query importada en lugar de pool.query
      const result = await query(queryText, [limit, offset]);
      
      console.log(`✅ ${result.rows.length} registros de actividad encontrados`);
      
      res.json({
        success: true,
        data: result.rows,
        total: result.rows.length,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset)
        }
      });
      
    } catch (error) {
      console.error('❌ Error al obtener actividad reciente:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener los logs del sistema',
        error: error.message
      });
    }
  },

  // Obtener logs de órdenes específicas
  async getOrderLogs(req, res) {
    try {
      console.log('📡 Obteniendo logs de órdenes...');
      const { limit = 20 } = req.query;
      
      const queryText = `
        SELECT 
          o.id,
          o.total,
          o.estado,
          o.nombre_cliente,
          o.email_cliente,
          o.metodo_pago,
          o.fecha_creacion,
          o.fecha_actualizacion,
          CASE 
            WHEN o.estado = 'completada' THEN 'success'
            WHEN o.estado = 'pendiente' THEN 'warning'
            WHEN o.estado = 'cancelada' THEN 'danger'
            ELSE 'secondary'
          END as color_estado
        FROM ordenes o
        ORDER BY o.fecha_creacion DESC
        LIMIT $1
      `;
      
      // 🔧 FIX: Usar la función query importada
      const result = await query(queryText, [limit]);
      
      console.log(`✅ ${result.rows.length} logs de órdenes encontrados`);
      
      res.json({
        success: true,
        data: result.rows,
        total: result.rows.length
      });
      
    } catch (error) {
      console.error('❌ Error al obtener logs de órdenes:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener logs de órdenes',
        error: error.message
      });
    }
  },

  // Obtener logs de usuarios (registros recientes)
  async getUserLogs(req, res) {
    try {
      console.log('📡 Obteniendo logs de usuarios...');
      const { limit = 20 } = req.query;
      
      const queryText = `
        SELECT 
          u.id,
          u.nombre,
          u.email,
          u.role,
          u.is_active,
          u.fecha_registro,
          CASE 
            WHEN u.is_active = true THEN 'success'
            ELSE 'secondary'
          END as color_estado
        FROM usuarios u
        ORDER BY u.fecha_registro DESC
        LIMIT $1
      `;
      
      // 🔧 FIX: Usar la función query importada
      const result = await query(queryText, [limit]);
      
      console.log(`✅ ${result.rows.length} logs de usuarios encontrados`);
      
      res.json({
        success: true,
        data: result.rows,
        total: result.rows.length
      });
      
    } catch (error) {
      console.error('❌ Error al obtener logs de usuarios:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener logs de usuarios',
        error: error.message
      });
    }
  },

  // Obtener estadísticas generales del sistema
  async getSystemStats(req, res) {
    try {
      console.log('📡 Obteniendo estadísticas del sistema...');
      
      const statsQuery = `
        SELECT 
          (SELECT COUNT(*) FROM usuarios WHERE is_active = true) as usuarios_activos,
          (SELECT COUNT(*) FROM ordenes WHERE estado = 'completada' AND DATE(fecha_creacion) = CURRENT_DATE) as ordenes_hoy,
          (SELECT COUNT(*) FROM ordenes WHERE estado = 'pendiente') as ordenes_pendientes,
          (SELECT COALESCE(SUM(total), 0) FROM ordenes WHERE estado = 'completada' AND DATE(fecha_creacion) = CURRENT_DATE) as ingresos_hoy,
          (SELECT COUNT(*) FROM peliculas WHERE activo = true) as peliculas_activas,
          (SELECT COUNT(*) FROM funciones_cine WHERE activo = true AND fecha >= CURRENT_DATE) as funciones_activas
      `;
      
      // 🔧 FIX: Usar la función query importada
      const result = await query(statsQuery);
      const stats = result.rows[0];

      console.log('✅ Estadísticas del sistema obtenidas:', stats);

      res.json({
        success: true,
        data: {
          usuarios_activos: parseInt(stats.usuarios_activos || 0),
          ordenes_hoy: parseInt(stats.ordenes_hoy || 0),
          ordenes_pendientes: parseInt(stats.ordenes_pendientes || 0),
          ingresos_hoy: parseFloat(stats.ingresos_hoy || 0),
          peliculas_activas: parseInt(stats.peliculas_activas || 0),
          funciones_activas: parseInt(stats.funciones_activas || 0)
        }
      });
      
    } catch (error) {
      console.error('❌ Error al obtener estadísticas del sistema:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener estadísticas del sistema',
        error: error.message
      });
    }
  },

  // Obtener logs de errores: son las alertas del sistema (tabla alertas_sistema)
  async getErrorLogs(req, res) {
    try {
      const result = await query(`
        SELECT id, tipo AS modulo, mensaje, severidad, revisada, fecha_creacion AS timestamp
        FROM alertas_sistema
        ORDER BY fecha_creacion DESC
        LIMIT 50
      `);

      const nivelDe = (sev) => (sev === 'critica' || sev === 'alta') ? 'error' : (sev === 'media' ? 'warning' : 'info');
      const data = result.rows.map(r => ({
        id: r.id,
        tipo: r.severidad.toUpperCase(),
        mensaje: r.mensaje,
        timestamp: r.timestamp,
        nivel: nivelDe(r.severidad),
        modulo: r.modulo,
        revisada: r.revisada
      }));

      res.json({ success: true, data, total: data.length });
      
    } catch (error) {
      console.error('❌ Error al obtener logs de errores:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener logs de errores',
        error: error.message
      });
    }
  }
};

module.exports = logsController;