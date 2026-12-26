import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { AdminGuard } from './admin.guard';

describe('AdminGuard', () => {
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;
  let guard: AdminGuard;
  const enter = () => guard.canActivate({} as ActivatedRouteSnapshot, { url: '/admin' } as RouterStateSnapshot);

  beforeEach(() => {
    localStorage.removeItem('redirectUrl');
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['restoreSessionIfNeeded', 'isLoggedIn', 'isAdmin']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['showWarning', 'showError']) }
      ]
    });
    guard = TestBed.inject(AdminGuard);
  });
  afterEach(() => localStorage.removeItem('redirectUrl'));

  it('sin sesión, envía al login y recuerda la página pedida', () => {
    auth.isLoggedIn.and.returnValue(false);
    expect(enter()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
    expect(localStorage.getItem('redirectUrl')).toBe('/admin');
  });

  it('un cliente no entra al panel', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.isAdmin.and.returnValue(false);
    expect(enter()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/home']);
  });

  it('un administrador entra al panel', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.isAdmin.and.returnValue(true);
    expect(enter()).toBeTrue();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
