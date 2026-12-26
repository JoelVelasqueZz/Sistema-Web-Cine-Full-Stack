import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { appTestingModule } from '../../testing/test-providers';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let service: AdminService;

  beforeEach(() => {
    TestBed.configureTestingModule(appTestingModule);
    service = TestBed.inject(AdminService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('avisa del error si la API falla, en lugar de inventar estadísticas', () => {
    const recibido = jasmine.createSpy('next');
    let estado: number | undefined;
    service.getAdminStats().subscribe({ next: recibido, error: e => estado = e.status });

    TestBed.inject(HttpTestingController)
      .expectOne(r => r.url.endsWith('/admin/stats'))
      .flush(null, { status: 500, statusText: 'Error' });

    expect(recibido).not.toHaveBeenCalled();
    expect(estado).toBe(500);
  });

  it('marca el error del bar y no repite la petición en cada refresco', () => {
    const http = TestBed.inject(HttpTestingController);
    service.getBarStats();
    http.expectOne(r => r.url.endsWith('/admin/bar-stats')).flush(null, { status: 500, statusText: 'Error' });

    expect(service.getBarStats().totalProductos).toBe(0);
    expect(service.barStatsError).toBeTrue();
    http.expectNone(r => r.url.endsWith('/admin/bar-stats'));
  });
});
