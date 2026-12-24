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
  dias: string[] = [];
  diaElegido = '';
  programa: { pelicula: Pelicula; horas: FuncionCine[] }[] = [];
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
      this.funciones = funciones
        .filter(f => f.activo !== false && this.inicio(f) > Date.now())
        .sort((a, b) => this.inicio(a) - this.inicio(b));
      this.proximos = proximos.slice(0, 6);

      // Abren el telón las que más funciones tienen: son las que el cine está empujando
      const cuantas = (p: Pelicula) => this.funciones.filter(f => f.peliculaId === p.id).length;
      this.destacadas = [...peliculas]
        .sort((a, b) => cuantas(b) - cuantas(a) || b.rating - a.rating)
        .slice(0, 5);
      this.elegir(this.destacadas[0] ?? null);

      this.dias = [...new Set(this.funciones.map(f => this.dia(f)))].slice(0, 7);
      // De noche a hoy le quedan una o dos películas: se abre en el primer día con programa de verdad
      const variedad = (dia: string) => new Set(this.funciones.filter(f => this.dia(f) === dia).map(f => f.peliculaId)).size;
      this.elegirDia(this.dias.find(d => variedad(d) >= 5) ?? this.dias[0] ?? '');
      this.cargando = false;
    });
    this.subs.push(s);

    if (this.authService.isAuthenticated) {
      this.subs.push(this.movieService.getRecommendations().pipe(catchError(() => of([] as Pelicula[])))
        .subscribe(r => (this.recomendadas = r.slice(0, 6))));
    }
  }

  /** Abre una franja del telón. */
  elegir(p: Pelicula | null): void {
    this.destacada = p;
    const propias = p ? this.funciones.filter(f => f.peliculaId === p.id) : [];
    const primera = propias[0] && this.dia(propias[0]);
    this.funcionesDestacada = propias.filter(f => this.dia(f) === primera).slice(0, 4);
  }

  /** Programa de un día: cada película con sus horas. Sin funciones cargadas, muestra la cartelera sola. */
  elegirDia(dia: string): void {
    this.diaElegido = dia;
    if (!dia) {
      this.programa = this.peliculas.slice(0, 10).map(pelicula => ({ pelicula, horas: [] }));
      return;
    }
    this.programa = this.peliculas
      .map(pelicula => ({
        pelicula,
        horas: this.funciones.filter(f => f.peliculaId === pelicula.id && this.dia(f) === dia)
      }))
      .filter(x => x.horas.length)
      .sort((a, b) => b.horas.length - a.horas.length || b.pelicula.rating - a.pelicula.rating)
      .slice(0, 10);
  }

  dia(f: FuncionCine): string {
    return f.fecha.substring(0, 10);
  }

  private inicio(f: FuncionCine): number {
    return new Date(`${this.dia(f)}T${f.hora.substring(0, 5)}`).getTime();
  }

  /** «Hoy», «Mañana» o el día de la semana. */
  nombreDia(iso: string): string {
    if (iso === this.hoy()) return 'Hoy';
    if (iso === this.hoy(1)) return 'Mañana';
    const d = new Date(iso + 'T12:00:00').toLocaleDateString('es-EC', { weekday: 'long' });
    return d.charAt(0).toUpperCase() + d.slice(1);
  }

  fechaCorta(iso: string): { dia: string; mes: string } {
    const d = new Date((iso || '').substring(0, 10) + 'T12:00:00');
    if (isNaN(d.getTime())) return { dia: '', mes: 'Pronto' };
    return { dia: String(d.getDate()), mes: d.toLocaleDateString('es-EC', { month: 'short' }).replace('.', '') };
  }

  verPelicula(id?: number): void {
    if (id) this.router.navigate(['/movie', id]);
  }

  private hoy(masDias = 0): string {
    const d = new Date();
    d.setDate(d.getDate() + masDias);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }
}
