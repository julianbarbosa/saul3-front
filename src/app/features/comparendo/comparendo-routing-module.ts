import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Sincronizar } from './sincronizar/sincronizar';
import { ListaProgramacionPedagogia } from '../pedagogia/lista-programacion-pedagogia/lista-programacion-pedagogia';
import { RegistrarAsistenciaPedagogia } from '../pedagogia/registrar-asistencia-pedagogia/registrar-asistencia-pedagogia';
import { Consulta } from '../comparendo-expediente/consulta/consulta';
import { BandejaObjeciones } from './objeciones/bandeja-objeciones';
import { permissionGuard } from '../../core/guards/permission.guard';

const routes: Routes = [
  {
    path: 'expedientes/bandeja',
    component: Consulta,
    canActivate: [permissionGuard],
    data: { permission: 'comparendoexpediente_reporte_expedientes_generados' },
    title: 'Expedientes electrónicos generados',
  },
  {
    path: 'objeciones/bandeja',
    component: BandejaObjeciones,
    canActivate: [permissionGuard],
    data: { permission: 'objecion_listar' },
    title: 'Bandeja de Objeciones',
  },
  {
    path: 'sincronizar',
    component: Sincronizar,
  },
  {
    path: 'pedagogia/asistencia',
    component: RegistrarAsistenciaPedagogia,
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

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ComparendoRoutingModule {}
