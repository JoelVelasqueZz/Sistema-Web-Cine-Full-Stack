import { TestBed } from '@angular/core/testing';

import { appTestingModule } from '../../testing/test-providers';
import { PaypalSimulationService } from './paypal-simulation.service';

describe('PaypalSimulationService', () => {
  let service: PaypalSimulationService;

  beforeEach(() => {
    TestBed.configureTestingModule(appTestingModule);
    service = TestBed.inject(PaypalSimulationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
