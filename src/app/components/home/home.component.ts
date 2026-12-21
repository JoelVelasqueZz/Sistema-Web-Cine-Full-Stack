import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Pelicula, ProximoEstreno, MovieService } from '../../services/movie.service';
import { FunctionService, FuncionCine } from '../../services/function.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-home',
  standalone: false,
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit, OnDestroy {
  peliculas: Pelicula[] = [];
  destacadas: Pelicula[] = [];
  destacada: Pelicula | null = null;
  funcionesDestacada: FuncionCine[] = [];
  funciones: FuncionCine[] = [];
  proximos: ProximoEstreno[] = [];
  recomendadas: Pelicula[] = [];
  generos: string[] = [];
  cargando = true;
  error = false;

  private subs: Subscription[] = [];

  constructor(
    private router: Router,
    private movieService: MovieService,
    private functionService: FunctionService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  cargar(): void {
    this.cargando = true;
    this.error = false;
    const s = forkJoin({
      peliculas: this.movieService.getPeliculas().pipe(catchError(() => of(null))),
      funciones: this.functionService.getAllFunctions().pipe(catchError(() => of([] as FuncionCine[]))),
      proximos: this.movieService.getProximosEstrenosHybrid().pipe(catchError(() => of([] as ProximoEstreno[])))
    }).subscribe(({ peliculas, funciones, proximos }) => {
      if (!peliculas) {
        this.error = true;
        this.cargando = false;
        return;
      }
      this.peliculas = peliculas;
      this.funciones = funciones;
      this.proximos = proximos.slice(0, 6);
      this.generos = [...new Set(peliculas.map(p => p.genero).filter(Boolean))].sort();

      const conFunciones = new Set(funciones.map(f => f.peliculaId));
      this.destacadas = [...peliculas]
        .sort((a, b) => Number(conFunciones.has(b.id!)) - Number(conFunciones.has(a.id!)) || b.rating - a.rating)
        .slice(0, 5);
      this.elegir(this.destacadas[0] ?? null);
      this.cargando = false;
    });
    this.subs.push(s);

    if (this.authService.isAuthenticated) {
      this.subs.push(this.movieService.getRecommendations().pipe(catchError(() => of([] as Pelicula[])))
        .subscribe(r => (this.recomendadas = r.slice(0, 6))));
    }
  }

  elegir(p: Pelicula | null): void {
    this.destacada = p;
    if (!p) {
      this.funcionesDestacada = [];
      return;
    }
    const hoy = this.hoy();
    const todas = this.funciones
      .filter(f => f.peliculaId === p.id && f.activo !== false && f.fecha.substring(0, 10) >= hoy)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const primeraFecha = todas[0]?.fecha.substring(0, 10);
    this.funcionesDestacada = todas.filter(f => f.fecha.substring(0, 10) === primeraFecha).slice(0, 4);
  }

  esHoy(f: FuncionCine): boolean {
    return f.fecha.substring(0, 10) === this.hoy();
  }

  etiquetaFecha(f: FuncionCine): string {
    if (this.esHoy(f)) return 'Hoy';
    const d = new Date(f.fecha.substring(0, 10) + 'T12:00:00');
    return d.toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  fechaCorta(iso: string): { dia: string; mes: string } {
    const d = new Date((iso || '').substring(0, 10) + 'T12:00:00');
    if (isNaN(d.getTime())) return { dia: '', mes: 'Pronto' };
    return { dia: String(d.getDate()), mes: d.toLocaleDateString('es-EC', { month: 'short' }).replace('.', '') };
  }

  verPelicula(id?: number): void {
    if (id) this.router.navigate(['/movie', id]);
  }

  verProximo(id?: number): void {
    if (id) this.router.navigate(['/coming-soon', id]);
  }

  porGenero(genero: string): void {
    this.router.navigate(['/movies'], { queryParams: { genre: genero } });
  }

  private hoy(): string {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }
}
