import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Gestion } from './gestion/gestion';
import { ReporteSolicitudes } from './reporte-solicitudes/reporte-solicitudes';
import { Tarea } from './tarea/tarea';

const routes: Routes = [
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
  {
    path: 'reporte-solicitudes',
    component: ReporteSolicitudes,
    title: 'Reporte de solicitudes de visitas',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class VisitaRoutingModule {}
