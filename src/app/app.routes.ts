import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { invitadoGuard } from './core/guards/invitado.guard';
import { Forbidden } from './features/auth/forbidden/forbidden';
import { Login } from './features/auth/login/login';
import { Layout } from './features/main/layout/layout';
import { Main } from './features/main/main/main';

export const routes: Routes = [
  {
    path: '',
    component: Login,
    canActivate: [invitadoGuard],
    title: 'Iniciar sesión - Sistema Gestión de Procesos Administrativos',
  },
  {
    path: 'main',
    component: Layout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        component: Main,
        title: 'Inicio SAUL3',
      },
    ],
  },
  {
    path: 'gestion-acceso-justicia',
    component: Layout,
    canActivate: [authGuard],
    children: [
      {
        path: 'comparendo',
        loadChildren: () =>
          import('./features/comparendo/comparendo.routes').then((m) => m.rutasComparendo),
      },
      {
        path: 'pedagogia/listar',
        loadComponent: () =>
          import('./features/pedagogia/lista-programacion-pedagogia/lista-programacion-pedagogia').then(
            (m) => m.ListaProgramacionPedagogia,
          ),
        title: 'Listar Pedagogía',
      },
      {
        path: 'pedagogia/crear',
        loadComponent: () =>
          import('./features/pedagogia/crear-pedagogia/crear-pedagogia').then(
            (m) => m.CrearPedagogia,
          ),
        title: 'Crear Pedagogía',
      },
      {
        path: 'pedagogia/programar',
        loadComponent: () =>
          import('./features/pedagogia/programar-pedagogia/programar-pedagogia').then(
            (m) => m.ProgramarPedagogia,
          ),
        title: 'Programar Pedagogía',
      },

      {
        path: '',
        redirectTo: 'comparendo/sincronizar',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: 'codigopolicia',
    loadChildren: () =>
      import('./features/comparendo/gestion-ciudadano/codigo-policia.routes').then(
        (m) => m.rutasHijasCodigoPolicia,
      ),
    title: 'Código de Policía - Consulta de comparendos',
  },
  {
    path: 'visita',
    component: Layout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadChildren: () => import('./features/visita/visita.routes').then((m) => m.rutasVisita),
      },
    ],
  },
  {
    path: 'control-sanciones',
    component: Layout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadChildren: () =>
          import('./features/control-sanciones/control-sanciones.routes').then(
            (m) => m.rutasControlSanciones,
          ),
      },
    ],
  },
  {
    path: 'firma-digital',
    component: Layout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadChildren: () =>
          import('./features/firma-digital/firma-digital.routes').then((m) => m.rutasFirmaDigital),
      },
    ],
  },
  {
    path: '403',
    component: Forbidden,
    title: 'Acceso no permitido',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
