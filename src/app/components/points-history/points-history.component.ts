import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { PointsService, PointsTransaction } from '../../services/points.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-points-history',
  standalone: false, // ✅ IMPORTANTE: Debe ser false para usar en app.module.ts
  templateUrl: './points-history.component.html',
  styleUrls: ['./points-history.component.css']
})
export class PointsHistoryComponent implements OnInit {

  transactions: PointsTransaction[] = [];
  currentUserPoints: number = 0;
  
  // Estados
  loading: boolean = true;
  
  // Paginación
  currentPage: number = 1;
  itemsPerPage: number = 20;
  hasMoreTransactions: boolean = false;
  
  // Filtros
  filterType: string = 'all'; // 'all', 'ganancia', 'uso'
  
  constructor(
    private pointsService: PointsService,
    private authService: AuthService,
    private toastService: ToastService,
    private router: Router
  ) {}

  ngOnInit(): void {
    if (!this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    
    this.loadData();
  }

  // ==================== CARGAR DATOS ====================

  loadData(): void {
    this.loadUserPoints();
    this.loadTransactions();
  }

  loadUserPoints(): void {
    this.pointsService.getUserPoints().subscribe({
      next: (response) => {
        this.currentUserPoints = response.puntosActuales;
      },
      error: (error) => {
        console.error('❌ Error cargando puntos:', error);
        this.currentUserPoints = 0;
      }
    });
  }

  loadTransactions(page: number = 1): void {
    this.loading = true;
    
    this.pointsService.getPointsHistory(page, this.itemsPerPage).subscribe({
      next: (transactions) => {
        if (page === 1) {
          this.transactions = transactions;
        } else {
          this.transactions = [...this.transactions, ...transactions];
        }
        
        this.hasMoreTransactions = transactions.length === this.itemsPerPage;
        this.currentPage = page;
        this.loading = false;
        
        console.log(`✅ ${transactions.length} transacciones cargadas (página ${page})`);
      },
      error: (error) => {
        console.error('❌ Error cargando historial:', error);
        this.loading = false;
        this.toastService.showError('Error al cargar el historial de puntos');
      }
    });
  }

  loadMoreTransactions(): void {
    if (this.hasMoreTransactions && !this.loading) {
      this.loadTransactions(this.currentPage + 1);
    }
  }

  // ==================== MÉTODOS DE FILTRADO ====================

  getFilteredTransactions(): PointsTransaction[] {
    if (this.filterType === 'all') {
      return this.transactions;
    }
    return this.transactions.filter(t => t.tipo === this.filterType);
  }

  setFilterType(type: string): void {
    this.filterType = type;
  }

  // ==================== MÉTODOS AUXILIARES ====================

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getTransactionIcon(tipo: string): string {
    return tipo === 'ganancia' ? 'fas fa-plus-circle text-success' : 'fas fa-minus-circle text-warning';
  }

  getTransactionBadgeClass(tipo: string): string {
    return tipo === 'ganancia' ? 'bg-success' : 'bg-warning text-dark';
  }

  getTransactionText(tipo: string): string {
    return tipo === 'ganancia' ? 'Ganancia' : 'Uso';
  }

  // ==================== ESTADÍSTICAS ====================

  getTotalEarned(): number {
    return this.transactions
      .filter(t => t.tipo === 'ganancia')
      .reduce((sum, t) => sum + t.puntos, 0);
  }

  getTotalUsed(): number {
    return this.transactions
      .filter(t => t.tipo === 'uso')
      .reduce((sum, t) => sum + t.puntos, 0);
  }

  // ==================== MÉTODOS PARA METADATA ====================

  getMetadataKeys(metadata: any): string[] {
    if (!metadata || typeof metadata !== 'object') return [];
    // Solo datos simples y legibles (sin objetos, ids largos ni listas)
    const ocultas = ['order_id', 'orden_id', 'items'];
    return Object.keys(metadata)
      .filter(k => !ocultas.includes(k) && ['string', 'number'].includes(typeof metadata[k]))
      .slice(0, 3);
  }

  // ==================== TRACKBY FUNCTIONS ====================

  trackByTransactionId(index: number, transaction: PointsTransaction): number {
    return transaction.id;
  }

  // ==================== NAVEGACIÓN ====================

  goToRewards(): void {
    this.router.navigate(['/rewards']);
  }

  goToProfile(): void {
    this.router.navigate(['/profile']);
  }

  refreshData(): void {
    this.currentPage = 1;
    this.loadData();
    this.toastService.showInfo('Datos actualizados');
  }
}