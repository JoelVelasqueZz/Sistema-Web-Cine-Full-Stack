// src/app/components/admin/admin-config/admin-config.component.ts
import { Component, OnInit } from '@angular/core';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import jsPDF from 'jspdf';

export interface ConfiguracionSistema {
  id?: number;
  clave: string;
  valor: string;
  descripcion: string;
  tipo: 'string' | 'number' | 'boolean' | 'json';
  fechaActualizacion?: string;
}

export interface AjusteMeta {
  grupo: 'puntos' | 'precios' | 'alertas';
  etiqueta: string;
  ayuda: string;
  unidad: string;
  min?: number;
  max?: number;
  paso?: number;
  defecto?: string;
  critica?: boolean;
}

export const GRUPOS = [
  { id: 'precios', titulo: 'Precios e impuestos', texto: 'Se aplican a todo lo que se cobra: carrito, pago, asientos y funciones nuevas.', icono: 'fa-ticket' },
  { id: 'puntos', titulo: 'Puntos y recompensas', texto: 'Cuánto ganan los clientes y cuándo se les otorga.', icono: 'fa-star' },
  { id: 'alertas', titulo: 'Alertas del Resumen', texto: 'Desde qué montos el sistema te avisa en el Resumen del panel.', icono: 'fa-bell' },
  { id: 'otros', titulo: 'Otros ajustes', texto: '', icono: 'fa-sliders' }
];

export const META: { [clave: string]: AjusteMeta } = {
  precio_entrada_base: { grupo: 'precios', etiqueta: 'Precio base de una entrada', unidad: 'US$', min: 0, paso: 0.5, defecto: '8.50', critica: true,
    ayuda: 'Precio que aparece sugerido al crear una función nueva. Cada función guarda su propio precio y puedes cambiarlo.' },
  precio_vip_multiplicador: { grupo: 'precios', etiqueta: 'Recargo de asientos VIP', unidad: '× precio', min: 1, max: 5, paso: 0.1, defecto: '1.5', critica: true,
    ayuda: 'Un asiento VIP cuesta el precio de la función por este número. Al guardar se actualizan los VIP libres de funciones futuras; los ya vendidos no cambian.' },
  cargo_servicio_porcentaje: { grupo: 'precios', etiqueta: 'Cargo por servicio', unidad: '%', min: 0, max: 50, paso: 0.5, defecto: '5', critica: true,
    ayuda: 'Se suma al subtotal de cada compra. Lo ve el cliente en el carrito y en el pago.' },
  impuesto_porcentaje: { grupo: 'precios', etiqueta: 'Impuestos', unidad: '%', min: 0, max: 50, paso: 0.5, defecto: '8', critica: true,
    ayuda: 'Se calcula sobre el subtotal más el cargo por servicio.' },
  puntos_por_dolar: { grupo: 'puntos', etiqueta: 'Puntos por cada dólar gastado', unidad: 'pts', min: 0, max: 1000, paso: 1, defecto: '1',
    ayuda: 'Se otorgan al completar una compra. Para canjear, 100 puntos equivalen a US$1.' },
  puntos_bienvenida: { grupo: 'puntos', etiqueta: 'Puntos al crear la cuenta', unidad: 'pts', min: 0, max: 100000, paso: 1, defecto: '50',
    ayuda: 'Se dan una sola vez, cuando el cliente se registra.' },
  puntos_referido: { grupo: 'puntos', etiqueta: 'Puntos para quien invita', unidad: 'pts', min: 0, max: 100000, paso: 1, defecto: '100',
    ayuda: 'Los gana el cliente cuyo código de invitación usa un nuevo registro.' },
  puntos_nuevo_usuario: { grupo: 'puntos', etiqueta: 'Puntos para quien usa un código', unidad: 'pts', min: 0, max: 100000, paso: 1, defecto: '25',
    ayuda: 'Los gana la persona que se registra con un código de invitación.' },
  alerta_orden_monto: { grupo: 'alertas', etiqueta: 'Orden de alto valor', unidad: 'US$', min: 1, paso: 5, defecto: '100',
    ayuda: 'Una sola orden igual o mayor a este monto crea una alerta.' },
  alerta_cliente_monto: { grupo: 'alertas', etiqueta: 'Compras acumuladas de un cliente', unidad: 'US$', min: 1, paso: 5, defecto: '100',
    ayuda: 'Cuando un cliente suma este monto en compras completadas, aparece una alerta (una sola vez al cruzarlo).' },
  alerta_cliente_dias: { grupo: 'alertas', etiqueta: 'Periodo para sumar sus compras', unidad: 'días', min: 1, max: 365, paso: 1, defecto: '30',
    ayuda: 'Cuántos días hacia atrás se suman las compras de cada cliente.' }
};

@Component({
  selector: 'app-admin-config',
  standalone: false,
  templateUrl: './admin-config.component.html',
  styleUrls: ['./admin-config.component.css']
})
export class AdminConfigComponent implements OnInit {

  // Datos de configuración
  configuraciones: ConfiguracionSistema[] = [];
  
  // Estados
  cargando = true;
  procesando = false;
  
  // Valores que el administrador está editando (aún sin guardar), por clave
  borrador: { [clave: string]: string } = {};
  guardando: { [clave: string]: boolean } = {};

  // Simulador de compra
  simSubtotal = 20;

  readonly grupos = GRUPOS;
  
  // Estadísticas
  estadisticas = {
    total: 0,
    porTipo: {} as { [key: string]: number },
    ultimaActualizacion: ''
  };

  constructor(
    private authService: AuthService,
    private toastService: ToastService,
    private router: Router,
    private http: HttpClient
  ) {}

  private get headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.authService.getToken()}` });
  }

  private aConfig(fila: any): ConfiguracionSistema {
    return {
      id: fila.id,
      clave: fila.clave,
      valor: String(fila.valor),
      descripcion: fila.descripcion || fila.clave,
      tipo: fila.tipo,
      fechaActualizacion: fila.fecha_actualizacion
    };
  }

  ngOnInit(): void {
    if (!this.authService.isAdmin()) {
      this.toastService.showError('No tienes permisos para acceder a la configuración');
      this.router.navigate(['/home']);
      return;
    }

    this.cargarConfiguraciones();
  }

  // ==================== CARGA DE DATOS ====================

  cargarConfiguraciones(): void {
    this.cargando = true;
    this.http.get<any>(`${environment.apiUrl}/admin/config`, { headers: this.headers }).subscribe({
      next: (resp) => {
        this.configuraciones = (resp.data || []).map((f: any) => this.aConfig(f));
        this.calcularEstadisticas();
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.toastService.showError('No se pudo cargar la configuración. Revisa que el servidor esté activo.');
      }
    });
  }

  // ==================== EDICIÓN ====================

  meta(clave: string): AjusteMeta | undefined {
    return META[clave];
  }

  filasDeGrupo(grupo: string): ConfiguracionSistema[] {
    return this.configuraciones.filter(c => (META[c.clave]?.grupo || 'otros') === grupo);
  }

  valorEditado(c: ConfiguracionSistema): string {
    return this.borrador[c.clave] ?? c.valor;
  }

  modificada(c: ConfiguracionSistema): boolean {
    return this.borrador[c.clave] !== undefined && this.borrador[c.clave].trim() !== c.valor;
  }

  get cantidadModificadas(): number {
    return this.configuraciones.filter(c => this.modificada(c)).length;
  }

  cambiar(c: ConfiguracionSistema, valor: string): void {
    this.borrador[c.clave] = valor;
  }

  descartar(c: ConfiguracionSistema): void {
    delete this.borrador[c.clave];
  }

  errorDe(c: ConfiguracionSistema): string {
    if (!this.modificada(c)) return '';
    const v = this.borrador[c.clave].trim();
    const validacion = this.validarValor(v, c.tipo);
    if (!validacion.valido) return validacion.error || 'Valor inválido';
    const m = META[c.clave];
    if (m && c.tipo === 'number') {
      const n = parseFloat(v);
      if (m.min !== undefined && n < m.min) return `El mínimo es ${m.min}`;
      if (m.max !== undefined && n > m.max) return `El máximo es ${m.max}`;
    }
    return '';
  }

  hayErrores(): boolean {
    return this.configuraciones.some(c => this.modificada(c) && !!this.errorDe(c));
  }

  guardar(c: ConfiguracionSistema): void {
    if (!this.modificada(c) || this.errorDe(c)) return;
    const valor = this.borrador[c.clave].trim();
    this.guardando[c.clave] = true;
    this.http.put<any>(`${environment.apiUrl}/admin/config/${c.clave}`, { valor }, { headers: this.headers }).subscribe({
      next: (resp) => {
        const i = this.configuraciones.findIndex(x => x.clave === c.clave);
        if (i !== -1) this.configuraciones[i] = this.aConfig(resp.data);
        delete this.borrador[c.clave];
        this.guardando[c.clave] = false;
        this.calcularEstadisticas();
        const etiqueta = META[c.clave]?.etiqueta || c.clave;
        const extra = resp.asientosActualizados ? ` Se actualizaron ${resp.asientosActualizados} asientos VIP libres.` : '';
        this.toastService.showSuccess(`${etiqueta} guardado.${extra}`);
      },
      error: (err) => {
        this.guardando[c.clave] = false;
        this.toastService.showError(err?.error?.message || 'No se pudo guardar el cambio');
      }
    });
  }

  guardarTodo(): void {
    this.configuraciones.filter(c => this.modificada(c) && !this.errorDe(c)).forEach(c => this.guardar(c));
  }

  descartarTodo(): void {
    this.borrador = {};
  }

  private validarValor(valor: string, tipo: string): { valido: boolean; error?: string } {
    switch (tipo) {
      case 'number': {
        const num = Number(valor);
        if (valor === '' || isNaN(num)) return { valido: false, error: 'Escribe un número' };
        if (num < 0) return { valido: false, error: 'No puede ser negativo' };
        return { valido: true };
      }
      case 'boolean':
        return ['true', 'false'].includes(valor.toLowerCase()) ? { valido: true } : { valido: false, error: 'Debe ser true o false' };
      case 'string':
        return valor.trim() ? { valido: true } : { valido: false, error: 'No puede estar vacío' };
      default:
        return { valido: true };
    }
  }

  restablecer(c: ConfiguracionSistema): void {
    const m = META[c.clave];
    if (!m || m.defecto === undefined) return;
    this.borrador[c.clave] = m.defecto;
  }

  esDistintoDelDefecto(c: ConfiguracionSistema): boolean {
    const m = META[c.clave];
    return !!m && m.defecto !== undefined && Number(this.valorEditado(c)) !== Number(m.defecto);
  }

  // ==================== SIMULADOR ====================

  private num(clave: string, defecto: number): number {
    const c = this.configuraciones.find(x => x.clave === clave);
    const n = c ? Number(this.valorEditado(c)) : NaN;
    return isFinite(n) && n >= 0 ? n : defecto;
  }

  get simulacion() {
    const subtotal = Math.max(Number(this.simSubtotal) || 0, 0);
    const cargo = subtotal * this.num('cargo_servicio_porcentaje', 5) / 100;
    const impuestos = (subtotal + cargo) * this.num('impuesto_porcentaje', 8) / 100;
    const total = subtotal + cargo + impuestos;
    return {
      subtotal, cargo, impuestos, total,
      puntos: Math.floor(total * this.num('puntos_por_dolar', 1)),
      entradaVip: this.num('precio_entrada_base', 8.5) * this.num('precio_vip_multiplicador', 1.5),
      entrada: this.num('precio_entrada_base', 8.5)
    };
  }

  // ==================== COMPATIBILIDAD CON LA EXPORTACIÓN ====================

  get configuracionesFiltradas(): ConfiguracionSistema[] {
    return this.configuraciones;
  }

  // ==================== EXPORTAR ====================

  exportarConfiguraciones(): void {
  try {
    // Crear nuevo documento PDF
    const doc = new jsPDF();
    const fechaReporte = new Date().toLocaleDateString('es-ES');
    const horaReporte = new Date().toLocaleTimeString('es-ES');
    
    let yPosition = 20;
    const pageWidth = doc.internal.pageSize.width;
    const margin = 20;

    // =========================== HEADER ===========================
    // Título principal
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('CONFIGURACION DEL SISTEMA', pageWidth / 2, yPosition, { align: 'center' });
    
    yPosition += 10;
    doc.setFontSize(16);
    doc.text('ParkyFilms - Sistema de Gestion de Cine', pageWidth / 2, yPosition, { align: 'center' });
    
    yPosition += 15;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Fecha: ${fechaReporte} | Hora: ${horaReporte}`, pageWidth / 2, yPosition, { align: 'center' });
    
    // Línea separadora
    yPosition += 10;
    doc.line(margin, yPosition, pageWidth - margin, yPosition);
    yPosition += 15;

    // =========================== ESTADÍSTICAS ===========================
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('ESTADISTICAS DE CONFIGURACION', margin, yPosition);
    yPosition += 15;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);

    // Estadísticas en dos columnas
    const col1 = margin;
    const col2 = pageWidth / 2;

    doc.text(`Total Configuraciones: ${this.estadisticas.total}`, col1, yPosition);
    doc.text(`Ultima Actualizacion: ${this.estadisticas.ultimaActualizacion}`, col2, yPosition);
    yPosition += 12;

    // Estadísticas por tipo
    const tipos = this.getTiposDisponibles();
    tipos.forEach((tipo, index) => {
      const cantidad = this.estadisticas.porTipo[tipo] || 0;
      if (index % 2 === 0) {
        doc.text(`${tipo.toUpperCase()}: ${cantidad}`, col1, yPosition);
      } else {
        doc.text(`${tipo.toUpperCase()}: ${cantidad}`, col2, yPosition);
        yPosition += 10;
      }
    });
    
    yPosition += 15;

    // =========================== CONFIGURACIONES ===========================
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`CONFIGURACIONES DETALLADAS (${this.configuracionesFiltradas.length})`, margin, yPosition);
    yPosition += 15;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    // Encabezados de tabla
    doc.setFont('helvetica', 'bold');
    doc.text('Clave', margin, yPosition);
    doc.text('Tipo', margin + 50, yPosition);
    doc.text('Valor', margin + 75, yPosition);
    doc.text('Descripcion', margin + 110, yPosition);
    yPosition += 8;

    // Línea bajo encabezados
    doc.line(margin, yPosition - 3, pageWidth - margin, yPosition - 3);
    doc.setFont('helvetica', 'normal');

    // Mostrar todas las configuraciones
    this.configuracionesFiltradas.forEach((config) => {
      // Verificar si necesitamos nueva página
      if (yPosition > 250) {
        doc.addPage();
        yPosition = 20;
        
        // Repetir encabezados en nueva página
        doc.setFont('helvetica', 'bold');
        doc.text('Clave', margin, yPosition);
        doc.text('Tipo', margin + 50, yPosition);
        doc.text('Valor', margin + 75, yPosition);
        doc.text('Descripcion', margin + 110, yPosition);
        yPosition += 8;
        doc.line(margin, yPosition - 3, pageWidth - margin, yPosition - 3);
        doc.setFont('helvetica', 'normal');
      }

      // Formatear datos para el PDF
      const claveCorta = config.clave.length > 20 
        ? config.clave.substring(0, 17) + '...' 
        : config.clave;
      
      const valorFormateado = this.formatearValorParaPDF(config.valor, config.tipo);
      const valorCorto = valorFormateado.length > 15 
        ? valorFormateado.substring(0, 12) + '...' 
        : valorFormateado;
      
      const descripcionCorta = config.descripcion.length > 35 
        ? config.descripcion.substring(0, 32) + '...' 
        : config.descripcion;

      // Mostrar datos
      doc.text(claveCorta, margin, yPosition);
      doc.text(config.tipo, margin + 50, yPosition);
      doc.text(valorCorto, margin + 75, yPosition);
      doc.text(descripcionCorta, margin + 110, yPosition);

      // Marcar configuraciones críticas
      if (this.isConfiguracionCritica(config.clave)) {
        doc.setFontSize(8);
        doc.text('(CRITICA)', margin + 180, yPosition);
        doc.setFontSize(10);
      }

      yPosition += 8;
    });

    // =========================== CONFIGURACIONES CRÍTICAS ===========================
    yPosition += 15;
    
    // Verificar si necesitamos nueva página
    if (yPosition > 200) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('CONFIGURACIONES CRITICAS', margin, yPosition);
    yPosition += 15;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    const configsCriticas = this.configuracionesFiltradas.filter(config => 
      this.isConfiguracionCritica(config.clave)
    );

    if (configsCriticas.length > 0) {
      configsCriticas.forEach((config) => {
        if (yPosition > 250) {
          doc.addPage();
          yPosition = 20;
        }

        doc.setFont('helvetica', 'bold');
        doc.text(`• ${config.clave}:`, margin, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(`${this.formatearValorParaPDF(config.valor, config.tipo)}`, margin + 60, yPosition);
        yPosition += 8;
        
        doc.text(`  ${config.descripcion}`, margin + 5, yPosition);
        yPosition += 12;
      });
    } else {
      doc.text('No hay configuraciones criticas en el filtro actual.', margin, yPosition);
    }

    // =========================== INFORMACIÓN ADICIONAL ===========================
    yPosition += 15;
    
    if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('INFORMACION ADICIONAL', margin, yPosition);
    yPosition += 15;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    const infoTexto = [
      '• Las configuraciones criticas afectan directamente el funcionamiento del sistema.',
      '• Los cambios en precios e impuestos se reflejan inmediatamente en nuevas compras.',
      '• El estado del sistema controla si el sitio web esta disponible para usuarios.',
      '• Se recomienda hacer respaldos antes de modificar configuraciones criticas.'
    ];

    infoTexto.forEach((texto) => {
      if (yPosition > 250) {
        doc.addPage();
        yPosition = 20;
      }
      doc.text(texto, margin, yPosition);
      yPosition += 8;
    });

    // =========================== GUARDAR PDF ===========================
    const fileName = `configuracion-sistema-parkyfilms-${new Date().toISOString().split('T')[0]}.pdf`;
    doc.save(fileName);
    
    this.toastService.showSuccess('📄 Configuracion exportada a PDF exitosamente');

  } catch (error) {
    console.error('Error al generar PDF de configuracion:', error);
    this.toastService.showError('Error al generar el reporte PDF');
  }
}

// Función auxiliar para formatear valores en el PDF
private formatearValorParaPDF(valor: string, tipo: string): string {
  switch (tipo) {
    case 'number':
      const num = parseFloat(valor);
      return isNaN(num) ? valor : num.toString();
    case 'boolean':
      return valor.toLowerCase() === 'true' ? 'ACTIVO' : 'INACTIVO';
    default:
      return valor;
  }
}

  // ==================== ESTADÍSTICAS ====================

  private calcularEstadisticas(): void {
    const stats = this.configuraciones.reduce((acc, config) => {
      acc.total++;
      acc.porTipo[config.tipo] = (acc.porTipo[config.tipo] || 0) + 1;
      return acc;
    }, {
      total: 0,
      porTipo: {} as { [key: string]: number }
    });

    this.estadisticas = {
      ...stats,
      ultimaActualizacion: this.getUltimaActualizacion()
    };
  }

  private getUltimaActualizacion(): string {
    const fechas = this.configuraciones.map(c => new Date(c.fechaActualizacion || ''));
    const ultimaFecha = new Date(Math.max(...fechas.map(f => f.getTime())));
    
    return ultimaFecha.toLocaleString('es-ES');
  }

  // ==================== UTILIDADES ====================

  getTiposDisponibles(): string[] {
    return ['number', 'string', 'boolean', 'json'];
  }

  getIconoTipo(tipo: string): string {
    const iconos: { [key: string]: string } = {
      'number': 'fas fa-hashtag',
      'string': 'fas fa-font',
      'boolean': 'fas fa-toggle-on',
      'json': 'fas fa-code'
    };
    return iconos[tipo] || 'fas fa-cog';
  }

  getColorTipo(tipo: string): string {
    const colores: { [key: string]: string } = {
      'number': 'primary',
      'string': 'success',
      'boolean': 'warning',
      'json': 'info'
    };
    return colores[tipo] || 'secondary';
  }

  formatearValor(valor: string, tipo: string): string {
    switch (tipo) {
      case 'number':
        const num = parseFloat(valor);
        return isNaN(num) ? valor : num.toString();
      case 'boolean':
        return valor.toLowerCase() === 'true' ? '✅ Activo' : '❌ Inactivo';
      default:
        return valor;
    }
  }

  formatearFecha(fecha: string): string {
    return new Date(fecha).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  isConfiguracionCritica(clave: string): boolean {
    return !!META[clave]?.critica;
  }
trackConfig(index: number, config: ConfiguracionSistema): any {
    return config.clave;
  }
  refreshConfiguraciones(): void {
    this.cargarConfiguraciones();
  }
}