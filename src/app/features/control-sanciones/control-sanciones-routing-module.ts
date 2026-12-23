import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { RegistrarMovimientoExpedienteComponent } from './registrar-movimiento-expediente/registrar-movimiento-expediente.component';
import { RegistrarMovimientoExpedienteMultipleComponent } from './registrar-movimiento-expediente-multiple/registrar-movimiento-expediente-multiple.component';
import { IndicadorGrupo } from './indicador-grupo/indicador-grupo';
import { IndicadorPersonal } from './indicador-personal/indicador-personal';

const routes: Routes = [
  {
    path: 'indicador-personal',
    component: IndicadorPersonal,
    title: 'Indicadores personales - Control a Sanciones',
  },
  {
    path: 'indicador-grupo',
    component: IndicadorGrupo,
    title: 'Indicadores por funcionario - Control a Sanciones',
  },
  {
    path: 'registrar-movimiento',
    component: RegistrarMovimientoExpedienteComponent,
    title: 'Registrar movimiento expediente',
  },
  {
    path: 'registrar-movimiento-multiple',
    component: RegistrarMovimientoExpedienteMultipleComponent,
    title: 'Movimiento múltiple expediente',
  },
  { path: 'registrarmovimiento', pathMatch: 'full', redirectTo: 'registrar-movimiento' },
  { path: 'registrarmovimiento/:id', redirectTo: 'registrar-movimiento' },
  { path: 'registrar-movimiento/:id', redirectTo: 'registrar-movimiento' },
  { path: 'registrarmovimientomultiple', pathMatch: 'full', redirectTo: 'registrar-movimiento-multiple' },
  { path: '', pathMatch: 'full', redirectTo: 'registrar-movimiento-multiple' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ControlSancionesRoutingModule {}