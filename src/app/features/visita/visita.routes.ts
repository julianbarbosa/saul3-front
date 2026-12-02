import { Routes } from '@angular/router';
import { Gestion } from './gestion/gestion';
import { Tarea } from './tarea/tarea';

export const rutasVisita: Routes = [
  {
    path: 'gestionar',
    component: Gestion,
  },
  {
    // SAUL: #!/visita/listar_visita
    path: 'listar-visita',
    component: Tarea,
    title: 'Visitas Pendientes',
  },
];
