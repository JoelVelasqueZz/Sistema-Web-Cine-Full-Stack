import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MovieService, ProximoEstreno } from '../../services/movie.service';
import { AuthService } from '../../services/auth.service';
import { diasHasta, soloDia } from '../../utils/fechas';


@Component({
  selector: 'app-coming-soon',
  standalone: false,
  templateUrl: './coming-soon.component.html',
  styleUrls: ['./coming-soon.component.css']
})
export class ComingSoonComponent implements OnInit {
  
  estrenos: ProximoEstreno[] = [];
  proximo: ProximoEstreno | null = null;
  estrenosPorMes: { [mes: string]: ProximoEstreno[] } = {};
  mesesOrdenados: string[] = [];

  constructor(
    private movieService: MovieService,
    private router: Router,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.cargarEstrenos();
  }

  cargarEstrenos(): void {
    // 🔄 USAR MÉTODO HÍBRIDO API + FALLBACK LOCAL
    this.movieService.getProximosEstrenosHybrid().subscribe(
      estrenos => {
        this.estrenos = estrenos;
        this.organizarPorMes();
      },
      error => {
        console.error('Error cargando estrenos:', error);
        // Fallback a datos locales si falla
        this.estrenos = this.movieService.getProximosEstrenos();
        this.organizarPorMes();
      }
    );
  }

  organizarPorMes(): void {
    this.estrenosPorMes = {};
    this.estrenos = [...this.estrenos].sort((a, b) => a.fechaEstreno.localeCompare(b.fechaEstreno));

    // El más cercano se destaca arriba; los demás van por mes
    this.proximo = this.estrenos.find(e => this.getDiasRestantes(e.fechaEstreno) >= 0) ?? null;

    this.estrenos.filter(e => e !== this.proximo).forEach(estreno => {
      const mes = soloDia(estreno.fechaEstreno).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
      const mesCapitalizado = mes.charAt(0).toUpperCase() + mes.slice(1);
      
      if (!this.estrenosPorMes[mesCapitalizado]) {
        this.estrenosPorMes[mesCapitalizado] = [];
      }
      
      this.estrenosPorMes[mesCapitalizado].push(estreno);
    });
    
    // Ordenar los meses cronológicamente
    this.mesesOrdenados = Object.keys(this.estrenosPorMes).sort((a, b) => {
      const fechaA = soloDia(this.estrenosPorMes[a][0].fechaEstreno);
      const fechaB = soloDia(this.estrenosPorMes[b][0].fechaEstreno);
      return fechaA.getTime() - fechaB.getTime();
    });
  }

  irAAdminComingSoon(): void {
  if (!this.authService.isAdmin()) {
    return;
  }
  this.router.navigate(['/admin/coming-soon']);
}
  verDetalles(estreno: ProximoEstreno): void {
    // Navegar usando id o idx para compatibilidad
    const estrenoId = estreno.id || estreno.idx;
    this.router.navigate(['/coming-soon', estrenoId]);
  }

  formatearFecha(fecha: string): string {
    return soloDia(fecha).toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  }

  diaDelMes(fecha: string): number {
    return soloDia(fecha).getDate();
  }

  diaSemana(fecha: string): string {
    return soloDia(fecha).toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '');
  }

  /** «Enero 2027» en dos partes: el año solo se repite cuando cambia. */
  partesMes(mes: string): { nombre: string; anio: string } {
    const [nombre, , anio] = mes.split(' ');
    return { nombre, anio: anio ?? '' };
  }

  cuentaAtras(fecha: string): string {
    const dias = this.getDiasRestantes(fecha);
    return dias <= 0 ? 'Se estrena hoy' : dias === 1 ? 'Se estrena mañana' : `Faltan ${dias} días`;
  }

  getDiasRestantes(fecha: string): number {
    return diasHasta(fecha);
  }

  getColorPorGenero(genero: string): string {
    const colores: { [key: string]: string } = {
      'Acción': 'danger',
      'Aventura': 'success',
      'Comedia': 'warning',
      'Drama': 'info',
      'Terror': 'dark',
      'Ciencia Ficción': 'primary',
      'Animación': 'success',
      'Romance': 'danger'
    };
    return colores[genero] || 'secondary';
  }
}

// 🚫 INTERFAZ ELIMINADA - AHORA SE USA LA DEL MovieService