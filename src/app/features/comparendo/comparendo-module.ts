import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { Consulta } from '../comparendo-expediente/consulta/consulta';
import { ComparendoRoutingModule } from './comparendo-routing-module';

@NgModule({
  declarations: [],
  imports: [CommonModule, ComparendoRoutingModule, Consulta],
})
export class ComparendoModule {}
