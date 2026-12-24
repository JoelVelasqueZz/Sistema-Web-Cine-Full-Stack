import { Directive, ElementRef, HostListener } from '@angular/core';

/** Si un póster o una foto no carga, muestra la marca en vez del icono de imagen rota. */
@Directive({ selector: 'img.poster, img[appImagen]', standalone: false })
export class PosterDirective {
  constructor(private el: ElementRef<HTMLImageElement>) {}

  @HostListener('error')
  reserva(): void {
    const img = this.el.nativeElement;
    if (img.classList.contains('sin-imagen')) return;
    img.classList.add('sin-imagen');
    img.src = 'parky.svg';
  }

  @HostListener('load')
  cargo(): void {
    const img = this.el.nativeElement;
    if (!img.src.endsWith('parky.svg')) img.classList.remove('sin-imagen');
  }
}

/**
 * Al pulsar una película, marca su póster para que viaje hasta la ficha
 * (la ficha usa el mismo view-transition-name). Sin soporte del navegador no pasa nada.
 */
@Directive({ selector: '[appViajaPoster]', standalone: false })
export class ViajaPosterDirective {
  constructor(private el: ElementRef<HTMLElement>) {}

  @HostListener('click')
  marcar(): void {
    const img = this.el.nativeElement.querySelector<HTMLElement>('img.poster');
    if (img) img.style.setProperty('view-transition-name', 'poster');
  }
}
