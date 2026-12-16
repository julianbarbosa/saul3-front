import { NgModule } from '@angular/core';

import { Consulta } from './consulta/consulta';
import { ComparendoExpedienteRoutingModule } from './comparendo-expediente-routing-module';

@NgModule({
  imports: [ComparendoExpedienteRoutingModule, Consulta],
})
export class ComparendoExpedienteModule {}
