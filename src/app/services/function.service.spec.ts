import { TestBed } from '@angular/core/testing';

import { appTestingModule } from '../../testing/test-providers';
import { FunctionService } from './function.service';

describe('FunctionService', () => {
  let service: FunctionService;

  beforeEach(() => {
    TestBed.configureTestingModule(appTestingModule);
    service = TestBed.inject(FunctionService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
