// src/app/components/admin/admin-layout/admin-layout.component.ts - CORREGIDO
import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { MovieService } from '../../../services/movie.service';
import { ToastService } from '../../../services/toast.service';
import { BarService } from '../../../services/bar.service';
import { UserService } from '../../../services/user.service';
import { RewardsService } from '../../../services/rewards.service';
import { Observable, Subscription } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { FunctionService } from '../../../services/function.service';

@Component({
  selector: 'app-admin-layout',
  standalone: false,
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.css']
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  
  currentSection: string = 'Dashboard';
  loading: boolean = false;
  refreshing: boolean = false;
  lastUpdate: string = '';
  
  // 🔧 PROPIEDADES PARA CACHE DE DATOS REALES
  private totalMovies: number = 0;
  private totalUsers: number = 0;
  private totalBarProducts: number = 0;
  private totalComingSoon: number = 0;
  private totalFunctions: number = 0;
  private totalRewards: number = 0;
  
  private routerSubscription: Subscription = new Subscription();

  constructor(
    public authService: AuthService,
    private router: Router,
    private movieService: MovieService,
    private toastService: ToastService,
    private barService: BarService,
    private userService: UserService,
    private rewardsService: RewardsService,
    private functionService: FunctionService
  ) {}

  ngOnInit(): void {
    if (!this.authService.isAdmin()) {
      this.toastService.showError('No tienes permisos para acceder al panel de administración');
      this.router.navigate(['/home']);
      return;
    }

    this.loadInitialData();

    this.routerSubscription = this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      this.updateCurrentSection(event.urlAfterRedirects);
    });

    this.updateCurrentSection(this.router.url);

    this.updateLastUpdate();
    
    setInterval(() => {
      this.updateLastUpdate();
    }, 60000);

    console.log('📊 Panel de administración inicializado');
  }

  // Totales del menú lateral
  private loadInitialData(): void {
    this.contar('películas', this.movieService.getPeliculas(), n => this.totalMovies = n);
    this.contar('próximos estrenos', this.movieService.getProximosEstrenosHybrid(), n => this.totalComingSoon = n);
    this.contar('productos del bar', this.barService.getProductosObservable(), n => this.totalBarProducts = n);
    this.contar('usuarios', this.userService.getAllUsers(), n => this.totalUsers = n);
    this.contar('recompensas', this.rewardsService.getAllRewards(), n => this.totalRewards = n);
    this.contar('funciones', this.functionService.getAllFunctions().pipe(
      map(funciones => funciones.filter(f => f.activo !== false))
    ), n => this.totalFunctions = n);
  }

  private contar(nombre: string, datos: Observable<unknown[]>, guardar: (total: number) => void): void {
    datos.subscribe({
      next: lista => guardar(lista.length),
      error: error => {
        console.error(`❌ Error al cargar ${nombre}:`, error);
        guardar(0);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe();
    }
  }

  // ==================== MÉTODOS GETTER CORREGIDOS ====================

  getTotalMovies(): number {
    return this.totalMovies;
  }

  getTotalUsers(): number {
    return this.totalUsers;
  }

  getTotalBarProducts(): number {
    return this.totalBarProducts;
  }

  getTotalComingSoon(): number {
    return this.totalComingSoon;
  }

  getTotalFunctions(): number {
    return this.totalFunctions;
  }

  getTotalRewards(): number {
    return this.totalRewards;
  }

  // ==================== MÉTODO REFRESH ACTUALIZADO ====================

  refreshData(): void {
  this.refreshing = true;
  console.log('🔄 Refrescando datos...');
  
  // Recargar todos los datos reales
  this.loadInitialData();
  
  setTimeout(() => {
    this.refreshing = false;
    this.updateLastUpdate();
    this.toastService.showSuccess('Datos actualizados correctamente');
    
    // Log del estado actual
    console.log('📊 Estado después del refresh:', {
      peliculas: this.totalMovies,
      proximosEstrenos: this.totalComingSoon,
      funciones: this.totalFunctions,
      usuarios: this.totalUsers,
      productosBar: this.totalBarProducts,
      recompensas: this.totalRewards
    });
    
    // Recargar datos de la sección actual
    this.reloadCurrentSectionData();
  }, 1500);
}

  // ✅ MÉTODO updateCurrentSection ACTUALIZADO
  private updateCurrentSection(url: string): void {
    if (url.includes('/admin/dashboard')) {
      this.currentSection = 'Resumen';
    } else if (url.includes('/admin/movies')) {
      this.currentSection = 'Gestión de Películas';
    } else if (url.includes('/admin/coming-soon')) {
      this.currentSection = 'Gestión de Próximos Estrenos';
    } else if (url.includes('/admin/functions')) {
      this.currentSection = 'Gestión de Funciones';
    } else if (url.includes('/admin/bar')) {
      this.currentSection = 'Gestión del Bar';
    } else if (url.includes('/admin/rewards')) {
      this.currentSection = 'Gestión de Recompensas';
    } else if (url.includes('/admin/users')) {
      this.currentSection = 'Gestión de Usuarios';
    } else if (url.includes('/admin/reports')) {
      this.currentSection = 'Reportes';
    } else if (url.includes('/admin/config')) {
      this.currentSection = 'Configuración';
    } else if (url.includes('/admin/settings')) {
      this.currentSection = 'Configuración';
    } else if (url.includes('/admin/logs')) {
      this.currentSection = 'Logs del Sistema';
    } else {
      this.currentSection = 'Resumen';
    }
  }

  // ==================== MÉTODOS DE ACCIONES RÁPIDAS ====================

  quickAddComingSoon(): void {
    this.router.navigate(['/admin/coming-soon'], { 
      queryParams: { action: 'add' } 
    });
    
    this.toastService.showInfo('Redirigiendo a agregar próximo estreno...');
  }

  quickAddFuncion(): void {
    this.router.navigate(['/admin/functions'], { 
      queryParams: { action: 'add' } 
    });
    
    this.toastService.showInfo('⏰ Redirigiendo a agregar función...');
  }

  quickAddReward(): void {
    console.log('🎁 Navegando a agregar nueva recompensa...');
    this.router.navigate(['/admin/rewards']).then(() => {
      console.log('✅ Navegación completada a /admin/rewards');
      this.toastService.showInfo('Redirigiendo a agregar recompensa...');
    });
  }

  quickAddMovie(): void {
    this.router.navigate(['/admin/movies'], { 
      queryParams: { action: 'add' } 
    });
    
    this.toastService.showInfo('Redirigiendo a agregar película...');
  }

  quickAddBarProduct(): void {
    this.router.navigate(['/admin/bar'], { 
      queryParams: { action: 'add' } 
    });
    
    this.toastService.showInfo('Redirigiendo a agregar producto del bar...');
  }

  // ✅ MÉTODO getSystemStatus ACTUALIZADO
  private getSystemStatus(): any {
    return {
      peliculas: this.totalMovies,
      proximosEstrenos: this.totalComingSoon,
      funciones: this.totalFunctions,
      usuarios: this.totalUsers,
      productosBar: this.totalBarProducts,
      recompensas: this.totalRewards,
      ultimaActualizacion: this.lastUpdate
    };
  }

  // ✅ MÉTODO viewSystemStatus ACTUALIZADO
  viewSystemStatus(): void {
    const status = this.getSystemStatus();
    
    const mensaje = `🖥️ Estado del Sistema:\n\n` +
                   `• Películas: ${status.peliculas} registradas\n` +
                   `• Próximos Estrenos: ${status.proximosEstrenos} programados\n` +
                   `• Funciones: ${status.funciones} programadas\n` +
                   `• Usuarios: ${status.usuarios} activos\n` +
                   `• Productos del Bar: ${status.productosBar} registrados\n` +
                   `• Recompensas: ${status.recompensas} disponibles\n` +
                   `• Última actualización: ${this.lastUpdate}`;
    
    alert(mensaje);
    console.log('📊 Estado del sistema:', status);
  }

  // ==================== RESTO DE MÉTODOS (SIN CAMBIOS) ====================

  setCurrentSection(section: string): void {
    this.currentSection = section;
  }

  getCurrentDateTime(): string {
    return new Date().toLocaleString('es-ES', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getLastUpdate(): string {
    return this.lastUpdate;
  }

  private updateLastUpdate(): void {
    this.lastUpdate = new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getDefaultAvatar(): string {
    return 'https://ui-avatars.com/api/?name=Admin&background=dc3545&color=fff&size=128';
  }

  private reloadCurrentSectionData(): void {
    window.dispatchEvent(new CustomEvent('adminDataRefresh', {
      detail: { section: this.currentSection }
    }));
  }

  logout(): void {
    const confirmar = confirm('¿Estás seguro de que quieres cerrar sesión?');
    
    if (confirmar) {
      this.authService.logout();
      this.toastService.showInfo('Sesión cerrada. ¡Hasta pronto!');
      this.router.navigate(['/home']);
    }
  }

  isRouteActive(route: string): boolean {
    return this.router.url.includes(route);
  }

  navigateWithLoading(route: string[]): void {
    this.loading = true;
    
    this.router.navigate(route).then(() => {
      setTimeout(() => {
        this.loading = false;
      }, 500);
    });
  }

  getActiveClass(route: string): string {
    return this.isRouteActive(route) ? 'active bg-primary text-white' : '';
  }

  onSidebarClick(): void {
    if (window.innerWidth < 768) {
      console.log('📱 Click en sidebar móvil');
    }
  }

  onWindowResize(): void {
    console.log('📐 Ventana redimensionada');
  }

}