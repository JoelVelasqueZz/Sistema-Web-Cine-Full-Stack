import { Component } from '@angular/core';
import { PasswordResetService } from '../../services/password-reset.service';

@Component({
  selector: 'app-forgot-password',
  standalone: false,
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css']
})
export class ForgotPasswordComponent {
  email = '';
  mensajeError = '';
  cargando = false;
  emailEnviado = false;
  /** Solo aparece en desarrollo, cuando el servidor no tiene correo configurado */
  enlaceDesarrollo = '';

  constructor(private passwordResetService: PasswordResetService) {}

  onSubmit(): void {
    this.mensajeError = '';

    if (!this.email.trim()) {
      this.mensajeError = 'Escribe tu correo.';
      return;
    }
    if (!this.passwordResetService.isValidEmail(this.email)) {
      this.mensajeError = 'Revisa el formato del correo.';
      return;
    }

    this.cargando = true;
    this.passwordResetService.requestPasswordReset(this.email.trim()).subscribe({
      next: (response) => {
        this.cargando = false;
        if (response.success) {
          this.emailEnviado = true;
          this.enlaceDesarrollo = response.devResetUrl || '';
        } else {
          this.mensajeError = response.message;
        }
      },
      error: () => {
        this.cargando = false;
        this.mensajeError = 'No pudimos conectar con el servidor. Inténtalo de nuevo.';
      }
    });
  }

  usarOtroCorreo(): void {
    this.emailEnviado = false;
    this.enlaceDesarrollo = '';
    this.mensajeError = '';
  }
}
