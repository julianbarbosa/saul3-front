import { ChangeDetectionStrategy, Component, computed, inject, input, SecurityContext } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { FormViewerField } from './form-viewer-field';
import {
  clampColMd,
  formatFormViewerFieldValue,
  parseFormViewerFields,
  rawHtmlForFormViewerField,
} from './form-viewer-format';

@Component({
  selector: 'app-form-viewer',
  standalone: true,
  imports: [],
  templateUrl: './form-viewer.html',
  styleUrl: './form-viewer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormViewer {
  private readonly sanitizer = inject(DomSanitizer);

  readonly fields = input<FormViewerField[]>([]);

  readonly ariaLabel = input('Datos del formulario');

  /** Alternativa: arreglo o cadena JSON con la misma estructura que `fields`. Si se informa, prevalece sobre `fields`. */
  readonly fieldsJson = input<FormViewerField[] | string | null | undefined>(null);

  protected readonly camposMostrados = computed<FormViewerField[]>(() => {
    const valor = this.fieldsJson();
    if (valor == null) {
      return this.fields();
    }
    if (typeof valor === 'string') {
      try {
        return parseFormViewerFields(valor);
      } catch {
        return [];
      }
    }
    return valor;
  });

  colMd(field: FormViewerField): number {
    return clampColMd(field.colMd);
  }

  displayValue(field: FormViewerField): string {
    return formatFormViewerFieldValue(field);
  }

  safeHtml(field: FormViewerField): SafeHtml {
    const raw = rawHtmlForFormViewerField(field);
    const cleaned = this.sanitizer.sanitize(SecurityContext.HTML, raw ?? '') ?? raw ?? '';
    return this.sanitizer.bypassSecurityTrustHtml(cleaned);
  }
}
