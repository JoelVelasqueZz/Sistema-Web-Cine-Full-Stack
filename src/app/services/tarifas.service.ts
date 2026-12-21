import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

export interface Tarifas {
  impuesto_porcentaje: number;
  cargo_servicio_porcentaje: number;
  precio_vip_multiplicador: number;
  puntos_por_dolar: number;
  puntos_bienvenida: number;
  puntos_referido: number;
  puntos_nuevo_usuario: number;
  precio_entrada_base: number;
}

export interface TotalesCalculados {
  subtotal: number;
  serviceFee: number;
  taxes: number;
  total: number;
}

/**
 * Tarifas que el administrador define en Configuración (impuestos, cargo por servicio, multiplicador VIP).
 * Se muestran valores por defecto hasta que responde el servidor; después el cliente usa los reales.
 */
@Injectable({ providedIn: 'root' })
export class TarifasService {
  private _tarifas: Tarifas = {
    impuesto_porcentaje: 8,
    cargo_servicio_porcentaje: 5,
    precio_vip_multiplicador: 1.5,
    puntos_por_dolar: 1,
    puntos_bienvenida: 50,
    puntos_referido: 100,
    puntos_nuevo_usuario: 25,
    precio_entrada_base: 8.5
  };

  constructor(private http: HttpClient) {
    this.refrescar();
  }

  get tarifas(): Tarifas {
    return this._tarifas;
  }

  refrescar(): void {
    this.http.get<{ success: boolean; data: Tarifas }>(`${environment.apiUrl}/config/tarifas`).subscribe({
      next: (r) => { if (r?.success && r.data) this._tarifas = { ...this._tarifas, ...r.data }; },
      error: () => { /* se conservan los valores por defecto */ }
    });
  }

  cargoServicio(subtotal: number): number {
    return subtotal * (this._tarifas.cargo_servicio_porcentaje / 100);
  }

  impuestos(subtotal: number): number {
    return (subtotal + this.cargoServicio(subtotal)) * (this._tarifas.impuesto_porcentaje / 100);
  }

  calcular(subtotal: number): TotalesCalculados {
    const cargo = this.cargoServicio(subtotal);
    const imp = this.impuestos(subtotal);
    const r = (n: number) => Math.round(n * 100) / 100;
    return { subtotal: r(subtotal), serviceFee: r(cargo), taxes: r(imp), total: r(subtotal + cargo + imp) };
  }

  precioVip(precioBase: number): number {
    return Math.round(precioBase * this._tarifas.precio_vip_multiplicador * 100) / 100;
  }
}
