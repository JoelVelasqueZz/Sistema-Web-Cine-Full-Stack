import { Directive, ElementRef, Input, OnChanges } from '@angular/core';

interface Tono { h: number; c: number; }

/**
 * Tiñe un elemento con el color dominante de un póster.
 *
 * Solo define el matiz (--tono-h) y la intensidad (--tono-c); la claridad la fija
 * styles.css, así el texto se lee igual de bien con cualquier película.
 *
 *   <section class="sala" [appTono]="pelicula.poster">
 */
@Directive({ selector: '[appTono]', standalone: false })
export class TonoDirective implements OnChanges {
  @Input('appTono') poster: string | null | undefined;

  private static cache = new Map<string, Promise<Tono | null>>();

  constructor(private el: ElementRef<HTMLElement>) {}

  ngOnChanges(): void {
    const url = this.poster;
    if (!url) { this.aplicar(null); return; }
    let tono = TonoDirective.cache.get(url);
    if (!tono) {
      tono = leerTono(url);
      TonoDirective.cache.set(url, tono);
    }
    tono.then(t => { if (this.poster === url) this.aplicar(t); });
  }

  private aplicar(t: Tono | null): void {
    const s = this.el.nativeElement.style;
    if (t) {
      s.setProperty('--tono-h', t.h.toFixed(1));
      s.setProperty('--tono-c', t.c.toFixed(3));
    } else {
      s.removeProperty('--tono-h');
      s.removeProperty('--tono-c');
    }
  }
}

function leerTono(url: string): Promise<Tono | null> {
  return new Promise(resolve => {
    const img = new Image();
    if (/^https?:/.test(url)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 32, h = 48;
        const lienzo = document.createElement('canvas');
        lienzo.width = w; lienzo.height = h;
        const ctx = lienzo.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, w, h);
        resolve(dominante(ctx.getImageData(0, 0, w, h).data));
      } catch { resolve(null); }   // imagen de otro dominio sin permiso: se queda el tono base
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Matiz con más presencia, medido en OKLab y repartido en 24 grupos de 15 grados. */
function dominante(px: Uint8ClampedArray): Tono {
  const grupos = Array.from({ length: 24 }, () => ({ peso: 0, a: 0, b: 0 }));
  let total = 0;
  for (let i = 0; i < px.length; i += 4) {
    const [L, a, b] = aOklab(px[i], px[i + 1], px[i + 2]);
    if (L < 0.15 || L > 0.95) continue;
    const matiz = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    // La piel (naranjas apagados) sale en casi todos los pósters: pesa menos para no acabar siempre en marrón
    const croma = Math.hypot(a, b);
    const c = matiz > 35 && matiz < 85 && croma < 0.14 ? croma * 0.4 : croma;
    const g = grupos[Math.floor(matiz / 15) % 24];
    g.peso += c; g.a += a * c; g.b += b * c;
    total++;
  }
  let mejor = 0, puntaje = -1;
  grupos.forEach((g, i) => {
    const p = g.peso + 0.5 * (grupos[(i + 1) % 24].peso + grupos[(i + 23) % 24].peso);
    if (p > puntaje) { puntaje = p; mejor = i; }
  });
  const g = grupos[mejor];
  if (!total || !g.peso) return { h: 163, c: 0.01 };
  let h = ((Math.atan2(g.b, g.a) * 180) / Math.PI + 360) % 360;
  let presencia = puntaje / total;
  // El amarillo oscurecido se ve sucio: se lleva a verde musgo, más apagado
  if (h > 68 && h < 125) { h = 128; presencia *= 0.55; }
  return { h, c: Math.min(0.09, Math.max(0.018, presencia * 1.6)) };
}

function aOklab(r: number, g: number, b: number): [number, number, number] {
  const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}
