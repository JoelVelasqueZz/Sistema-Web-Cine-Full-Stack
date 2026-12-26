// admin.service.ts - CORREGIDO SIN LOGS EXCESIVOS
import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of, throwError } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { MovieService, Pelicula } from './movie.service';
import { UserService } from './user.service';
import { AuthService, Usuario } from './auth.service';
import { environment } from '../../environments/environment';

// Interfaces (mantener todas las existentes)
export interface AdminStats {
  totalPeliculas: number;
  totalUsuarios: number;
  totalVentas: number;
  ingresosMes: number;
  usuariosActivos: number;
  peliculasPopulares: PeliculaPopular[];
  ventasRecientes: VentaReciente[];
  generosMasPopulares: GeneroStats[];
  actividadReciente: ActividadReciente[];
  ratingPromedio?: number;
  totalGeneros?: number;
  ordenesCompletadas?: number;
  ordenesPendientes?: number;
  ordenesCanceladas?: number;
  ingresosTotales?: number;
  ticketPromedio?: number;
  totalFavoritas?: number;
}

export interface PeliculaPopular {
  titulo: string;
  vistas: number;
  rating: number;
  genero: string;
}

export interface VentaReciente {
  id: string;
  usuario: string;
  pelicula: string;
  fecha: string;
  total: number;
  estado: 'completada' | 'pendiente' | 'cancelada';
  entradas: number;
}

export interface GeneroStats {
  genero: string;
  cantidad: number;
  porcentaje: number;
}

export interface ActividadReciente {
  tipo: 'registro' | 'compra' | 'pelicula_agregada' | 'orden' | 'usuario' | 'favorita';
  descripcion: string;
  fecha: string;
  icono: string;
  color: string;
}

export interface BarStats {
  totalProductos: number;
  productosDisponibles: number;
  productosNoDisponibles: number;
  totalCombos: number;
  totalCategorias: number;
  precioPromedio: number;
  precioMinimo: number;
  precioMaximo: number;
  ahorroTotalCombos: number;
  productosPorCategoria: CategoriaBarStats[];
  productosPopularesBar: ProductoPopularBar[];
  ventasSimuladasBar?: VentaBarSimulada[];
  tendenciasBar?: TendenciasBar;
}

export interface CategoriaBarStats {
  categoria: string;
  cantidad: number;
  disponibles: number;
  combos: number;
  precioPromedio: number;
  precioMinimo: number;
  precioMaximo: number;
  porcentaje: number;
}

export interface ProductoPopularBar {
  nombre: string;
  categoria: string;
  precio: number;
  esCombo: boolean;
  disponible: boolean;
  ventasSimuladas: number;
  ingresoSimulado: number;
}

export interface VentaBarSimulada {
  id: string;
  producto: string;
  categoria: string;
  cantidad: number;
  precioUnitario: number;
  total: number;
  fecha: string;
  esCombo: boolean;
  cliente: string;
  metodoPago: string;
}

export interface TendenciasBar {
  ventasUltimos7Dias: number;
  ingresoUltimos7Dias: number;
  ventasUltimos30Dias: number;
  ingresoUltimos30Dias: number;
  productoMasVendido: string;
  categoriaMasPopular: string;
  promedioVentaDiaria: number;
  promedioIngresoDiario: number;
}

const SIN_DATOS_BAR: BarStats = {
  totalProductos: 0,
  productosDisponibles: 0,
  productosNoDisponibles: 0,
  totalCombos: 0,
  totalCategorias: 0,
  precioPromedio: 0,
  precioMinimo: 0,
  precioMaximo: 0,
  ahorroTotalCombos: 0,
  productosPorCategoria: [],
  productosPopularesBar: []
};

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  
  private readonly API_URL = environment.apiUrl;
  
  private peliculasSubject = new BehaviorSubject<Pelicula[]>([]);
  public peliculas$ = this.peliculasSubject.asObservable();
  
  // Cache para estadísticas
  private statsCache: AdminStats | null = null;
  private barStatsCache: BarStats | null = null;
  private lastStatsUpdate: number = 0;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutos
  private updatingBarStats: boolean = false;
  public barStatsError: boolean = false;

  // 🔧 FIX: Flags para controlar logs
  private debugMode: boolean = false;
  private logCount: number = 0;
  private maxLogs: number = 10;

  constructor(
    private http: HttpClient,
    private movieService: MovieService,
    private userService: UserService,
    private authService: AuthService
  ) {
    // 🔧 FIX: Solo un log inicial
    console.log('🔧 AdminService inicializado');
  }

  // ==================== MÉTODOS DE LOG CONTROLADOS ====================

  private logDebug(message: string, data?: any): void {
    if (this.debugMode && this.logCount < this.maxLogs) {
      console.log(message, data || '');
      this.logCount++;
    }
  }

  private logInfo(message: string): void {
    if (this.logCount < this.maxLogs) {
      console.log(message);
      this.logCount++;
    }
  }

  enableDebugMode(): void {
    this.debugMode = true;
    this.logCount = 0;
    console.log('🔧 AdminService: Modo debug activado');
  }

  disableDebugMode(): void {
    this.debugMode = false;
    console.log('🔧 AdminService: Modo debug desactivado');
  }

  private verificarBackend(): Observable<boolean> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<any>(`${this.API_URL}/health`, { headers }).pipe(
      map(response => {
        this.logDebug('✅ Backend responde:', response);
        return true;
      }),
      catchError(error => {
        this.logDebug('⚠️ Backend no disponible:', error.message);
        return of(false);
      })
    );
  }

  // ==================== ESTADÍSTICAS DEL PANEL ====================
  
  getAdminStats(): Observable<AdminStats> {
    // Verificar cache
    if (this.statsCache && (Date.now() - this.lastStatsUpdate) < this.CACHE_DURATION) {
      // 🔧 FIX: No log repetitivo - solo en debug
      this.logDebug('📊 Usando estadísticas desde cache');
      return of(this.statsCache);
    }

    this.logDebug('📊 Intentando obtener estadísticas desde API...');
    const headers = this.getAuthHeaders();
    
    return this.http.get<any>(`${this.API_URL}/admin/stats`, { headers }).pipe(
      map(response => {
        if (response.success && response.source === 'database') {
          this.statsCache = response.data;
          this.lastStatsUpdate = Date.now();
          this.logInfo('✅ Estadísticas REALES obtenidas de PostgreSQL');
          return response.data;
        }
        throw new Error('Respuesta inválida del servidor');
      }),
      catchError(error => {
        console.error('❌ Error al obtener estadísticas:', error);
        return throwError(() => error);
      })
    );
  }

  // ==================== MÉTODOS DEL BAR (CORREGIDOS) ====================

  getBarStats(): BarStats {
    // 🔧 FIX: Verificar cache SIN log repetitivo
    if (this.barStatsCache && (Date.now() - this.lastStatsUpdate) < this.CACHE_DURATION) {
      return this.barStatsCache;
    }

    // Mientras responde el servidor (o si falla) no hay cifras que mostrar
    this.updateBarStatsCacheAsync();
    return this.barStatsCache || SIN_DATOS_BAR;
  }

  private updateBarStatsCacheAsync(): void {
    if (this.updatingBarStats) {
      return;
    }
    
    this.updatingBarStats = true;
    
    this.getBarStatsObservable().subscribe({
      next: () => {
        this.barStatsError = false;
        this.updatingBarStats = false;
      },
      error: () => {
        // Se guarda el estado vacío para no repetir la petición en cada refresco de la pantalla
        this.barStatsCache = SIN_DATOS_BAR;
        this.lastStatsUpdate = Date.now();
        this.barStatsError = true;
        this.updatingBarStats = false;
      }
    });
  }

  getBarStatsObservable(): Observable<BarStats> {
    this.logDebug('🍿 Intentando obtener estadísticas del bar desde API...');
    const headers = this.getAuthHeaders();
    
    return this.http.get<any>(`${this.API_URL}/admin/bar-stats`, { headers }).pipe(
      map(response => {
        if (response.success && response.source === 'database') {
          this.barStatsCache = response.data;
          this.lastStatsUpdate = Date.now();
          this.logInfo('✅ Estadísticas del bar REALES obtenidas de PostgreSQL');
          return response.data;
        }
        throw new Error('Respuesta inválida del servidor');
      }),
      catchError(error => {
        console.error('❌ Error al obtener estadísticas del bar:', error);
        return throwError(() => error);
      })
    );
  }

  // ==================== MÉTODOS AUXILIARES ====================
  
  invalidateCache(): void {
    this.statsCache = null;
    this.barStatsCache = null;
    this.lastStatsUpdate = 0;
    this.logDebug('🔄 Cache invalidado');
  }

  // ==================== RESTO DE MÉTODOS ORIGINALES ====================
  
  getAllPeliculas(): Observable<Pelicula[]> {
    return this.movieService.getPeliculas();
  }

  createPelicula(peliculaData: Omit<Pelicula, 'idx' | 'id'>): Observable<boolean> {
    return this.movieService.addPelicula(peliculaData).pipe(
      tap(success => {
        if (success) {
          this.invalidateCache();
        }
      })
    );
  }

  updatePelicula(peliculaId: number, peliculaData: Partial<Pelicula>): Observable<boolean> {
    return this.movieService.updatePelicula(peliculaId, peliculaData).pipe(
      tap(success => {
        if (success) {
          this.invalidateCache();
        }
      })
    );
  }

  deletePelicula(peliculaId: number): Observable<boolean> {
    return this.movieService.deletePelicula(peliculaId).pipe(
      tap(success => {
        if (success) {
          this.invalidateCache();
        }
      })
    );
  }

  buscarPeliculas(termino: string): Observable<Pelicula[]> {
    return this.movieService.buscarPeliculas(termino);
  }

  validatePeliculaData(pelicula: Partial<Pelicula>): { valid: boolean; errors: string[] } {
    return this.movieService.validatePeliculaData(pelicula);
  }

  getAllUsersObservable(): Observable<Usuario[]> {
    return this.userService.getAllUsers();
  }

  changeUserRole(userId: number, nuevoRol: 'cliente' | 'admin'): Observable<boolean> {
    return this.userService.changeUserRole(userId, nuevoRol).pipe(
      tap(success => {
        if (success) {
          this.invalidateCache();
        }
      })
    );
  }

  toggleUserStatus(userId: number): Observable<boolean> {
    return this.userService.toggleUserStatus(userId).pipe(
      tap(success => {
        if (success) {
          this.invalidateCache();
        }
      })
    );
  }

  refreshStats(): Observable<AdminStats> {
    this.invalidateCache();
    return this.getAdminStats();
  }

  isAdminUser(): boolean {
    return this.authService.isAdmin();
  }

  checkDatabaseConnection(): Observable<boolean> {
    return this.verificarBackend();
  }

  getDataStatus(): Observable<any> {
    return this.getAdminStats().pipe(
      map(stats => ({
        totalPeliculas: stats.totalPeliculas,
        totalUsuarios: stats.totalUsuarios,
        totalVentas: stats.totalVentas,
        source: 'Base de datos',
        lastUpdate: new Date().toISOString()
      }))
    );
  }

  private getAuthHeaders(): HttpHeaders {
    const token = this.authService.getToken();
    
    if (!token) {
      this.logDebug('⚠️ No hay token de autenticación');
      return new HttpHeaders({
        'Content-Type': 'application/json'
      });
    }

    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
  }
}