import { Routes } from '@angular/router';
import { Sincronizar } from './sincronizar/sincronizar';
import { ListaProgramacionPedagogia } from '../pedagogia/lista-programacion-pedagogia/lista-programacion-pedagogia';
import { RegistrarAsistenciaPedagogia } from '../pedagogia/registrar-asistencia-pedagogia/registrar-asistencia-pedagogia';

export const rutasComparendo: Routes = [
  {
    path: 'gestion-ciudadano',
    loadChildren: () =>
      import('./gestion-ciudadano/codigo-policia.routes').then((m) => m.rutasHijasCodigoPolicia),
  },
  {
    path: 'sincronizar',
    component: Sincronizar,
  },
  {
    path: 'pedagogia/:id/asistencia',
    component: RegistrarAsistenciaPedagogia,
  },
  {
    path: 'pedagogia',
    component: ListaProgramacionPedagogia,
  },
  {
    path: '',
    redirectTo: 'sincronizar',
    pathMatch: 'full',
  },
];
