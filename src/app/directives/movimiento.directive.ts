import { AfterViewInit, Directive, ElementRef, HostListener, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';

const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Añade la clase `visto` la primera vez que el elemento entra en pantalla; el CSS decide qué se mueve.
 * Con `appAlVer="repetir"` la animación vuelve a empezar al pasar el ratón por encima.
 */
@Directive({ selector: '[appAlVer]', standalone: false })
export class AlVerDirective implements AfterViewInit, OnDestroy {
  @Input('appAlVer') modo = '';
  private observador?: IntersectionObserver;

  constructor(private el: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    this.observador = new IntersectionObserver(entradas => {
      if (!entradas.some(e => e.isIntersecting)) return;
      this.el.nativeElement.classList.add('visto');
      this.observador?.disconnect();
    }, { threshold: 0.45 });
    this.observador.observe(this.el.nativeElement);
  }

  @HostListener('mouseenter')
  otraVez(): void {
    const el = this.el.nativeElement;
    if (this.modo !== 'repetir' || !el.classList.contains('visto')) return;
    // Si aún se está moviendo no se corta a medias
    if (el.getAnimations({ subtree: true }).some(a => a instanceof CSSAnimation && a.playState === 'running')) return;
    el.classList.remove('visto');
    void el.offsetWidth;
    el.classList.add('visto');
  }

  ngOnDestroy(): void { this.observador?.disconnect(); }
}

/** Da un saltito cuando el valor sube: un producto más en el carrito, puntos ganados, una favorita nueva. */
@Directive({ selector: '[appSalto]', standalone: false })
export class SaltoDirective implements OnChanges {
  @Input('appSalto') valor: number | boolean = 0;

  constructor(private el: ElementRef<HTMLElement>) {}

  ngOnChanges(c: SimpleChanges): void {
    const { previousValue: antes, currentValue: ahora, firstChange } = c['valor'];
    if (firstChange || !(ahora > antes) || sinMovimiento()) return;
    const el = this.el.nativeElement;
    // Los datos que llegan del servidor al abrir la página no cuentan como cambio
    if (typeof ahora === 'number' ? antes === 0 && ahora > 20 : !el.matches(':hover, :focus-within')) return;
    const giro = el.offsetWidth > 150 ? 1.5 : 10;   // un botón ancho girado 10 grados se ve torpe
    el.animate([
      { transform: 'none' },
      { transform: `translateY(-5px) rotate(-${giro}deg) scale(${giro > 5 ? 1.12 : 1.04})`, offset: 0.3 },
      { transform: `translateY(0) rotate(${giro * 0.7}deg) scale(1.03)`, offset: 0.6 },
      { transform: 'none' }
    ], { duration: 520, easing: 'cubic-bezier(.3, .7, .3, 1)' });
  }
}

/** Al agregar un producto, su foto salta hasta el carrito. */
@Directive({ selector: '[appAlCarrito]', standalone: false })
export class AlCarritoDirective {
  constructor(private el: ElementRef<HTMLElement>) {}

  @HostListener('click')
  volar(): void {
    const foto = this.el.nativeElement.closest('.producto, .detalle')?.querySelector<HTMLImageElement>('.imagen img, .detalle-img img');
    // En móvil el carrito está dentro del menú cerrado: se usa el botón flotante si ya existe
    const destino = Array.from(document.querySelectorAll<HTMLElement>('[data-carrito]')).find(d => d.offsetParent || d.getClientRects().length);
    if (!foto || !destino || sinMovimiento()) return;

    const a = foto.getBoundingClientRect();
    const b = destino.getBoundingClientRect();
    const lado = Math.min(a.width, a.height, 200);
    const copia = foto.cloneNode() as HTMLImageElement;
    copia.removeAttribute('class');
    copia.alt = '';
    Object.assign(copia.style, {
      position: 'fixed', zIndex: '1100', pointerEvents: 'none', objectFit: 'contain',
      width: `${lado}px`, height: `${lado}px`,
      left: `${a.x + (a.width - lado) / 2}px`, top: `${a.y + (a.height - lado) / 2}px`
    });
    document.body.appendChild(copia);

    const dx = b.x + b.width / 2 - (a.x + a.width / 2);
    const dy = b.y + b.height / 2 - (a.y + a.height / 2);
    // El arco sube un poco, sin salirse por arriba de la ventana
    const alto = Math.max(Math.min(0, dy) - 60, lado * 0.35 - (a.y + a.height / 2));
    copia.animate([
      { transform: 'none', opacity: 1, easing: 'cubic-bezier(.2, .7, .5, 1)' },
      { transform: `translate(${dx * 0.55}px, ${alto}px) rotate(-14deg) scale(.6)`, opacity: 1, offset: 0.55, easing: 'cubic-bezier(.5, 0, .8, .5)' },
      { transform: `translate(${dx}px, ${dy}px) rotate(10deg) scale(.12)`, opacity: 0.6 }
    ], { duration: 650 }).finished.finally(() => copia.remove());
  }
}
