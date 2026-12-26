import { TestModuleMetadata } from '@angular/core/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { AppModule } from '../app/app.module';

// Las transiciones entre páginas cierran la pestaña de pruebas de Chrome, que corre dentro de un marco.
// Sin esta función, Angular navega igual pero sin el fundido.
(document as any).startViewTransition = undefined;

/**
 * Configuración común de las pruebas: el módulo real de la app (plantillas, componentes hijos,
 * rutas y formularios) con el servidor simulado. Ninguna petición sale a la red.
 */
export const appTestingModule: TestModuleMetadata = {
  imports: [AppModule],
  providers: [provideHttpClientTesting(), provideNoopAnimations()]
};
