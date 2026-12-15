/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch((err: unknown) => {
  const mensaje = err instanceof Error ? err.message : 'No fue posible iniciar la aplicación.';
  console.error(mensaje);
});