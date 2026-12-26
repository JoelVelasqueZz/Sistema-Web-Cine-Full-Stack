import { ComponentFixture, TestBed } from '@angular/core/testing';

import { appTestingModule } from '../../../testing/test-providers';
import { BarDetailComponent } from './bar-detail.component';

describe('BarDetailComponent', () => {
  let component: BarDetailComponent;
  let fixture: ComponentFixture<BarDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule(appTestingModule)
    .compileComponents();

    fixture = TestBed.createComponent(BarDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
