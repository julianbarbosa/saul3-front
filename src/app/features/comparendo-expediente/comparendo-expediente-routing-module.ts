import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Consulta } from './consulta/consulta';

const routes: Routes = [
  {
    path: 'consulta',
    component: Consulta,
    canActivate: [permissionGuard],
    data: { permission: 'comparendoexpediente_reporte_expedientes_generados' },
    title: 'Expedientes electrónicos generados',
  },
  {
    path: '',
    redirectTo: 'consulta',
    pathMatch: 'full',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ComparendoExpedienteRoutingModule {}