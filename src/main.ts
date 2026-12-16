/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { diagnostico } from './app/core/diagnostico';

bootstrapApplication(App, appConfig).catch((err: unknown) => {
  const mensaje = err instanceof Error ? err.message : 'No fue posible iniciar la aplicación.';
  diagnostico('error', mensaje);
});