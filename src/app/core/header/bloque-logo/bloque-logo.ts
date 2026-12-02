import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-bloque-logo',
  imports: [],
  templateUrl: './bloque-logo.html',
  styleUrl: './bloque-logo.css',
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BloqueLogo {}
