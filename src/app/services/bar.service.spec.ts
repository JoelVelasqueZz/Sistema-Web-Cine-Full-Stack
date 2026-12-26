import { TestBed } from '@angular/core/testing';

import { appTestingModule } from '../../testing/test-providers';
import { BarService } from './bar.service';

describe('BarService', () => {
  let service: BarService;

  beforeEach(() => {
    TestBed.configureTestingModule(appTestingModule);
    service = TestBed.inject(BarService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
