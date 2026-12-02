import { Routes } from '@angular/router';
import { Listar } from './listar/listar';

export const rutasFirmaDigital: Routes = [
  {
    path: 'listar',
    component: Listar,
    title: 'Expedientes en proceso de firma',
  },
  {
    path: '',
    redirectTo: 'listar',
    pathMatch: 'full',
  },
];
