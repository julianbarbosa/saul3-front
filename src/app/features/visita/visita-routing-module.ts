import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Gestion } from './gestion/gestion';
import { HistorialSolicitud } from './historial/historial';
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
    // SAUL: #!/solicitud/verhistorial/{idsolicitud} (el id va en history.state, no en la URL)
    path: 'historial',
    component: HistorialSolicitud,
    title: 'Historial de la solicitud',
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
