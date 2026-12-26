import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private authService: AuthService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // 🔑 OBTENER TOKEN
    const token = this.authService.getToken();
    
    if (token) {
      // 📤 AGREGAR TOKEN A LA CABECERA
      const authReq = req.clone({
        setHeaders: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      return next.handle(authReq);
    } else {
      // ⚠️ NO HAY TOKEN
      return next.handle(req);
    }
  }
}