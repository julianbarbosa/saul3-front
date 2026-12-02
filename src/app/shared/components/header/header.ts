import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Título de página (h1) con ícono Bootstrap opcional y descripción.
 * No confundir con el header de layout en `core/header` (barra GovCo).
 */
@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [],
  templateUrl: './header.html',
  styleUrl: './header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  /** Texto del título (h1). Opcional si se usa solo `subtitulo` como encabezado de sección. */
  readonly titulo = input<string | null>(null);

  /** Línea secundaria bajo el título (p. ej. nombre del módulo o acción). */
  readonly subtitulo = input<string | null>(null);

  /** Clase Bootstrap Icons sin el prefijo `bi` (p. ej. `collection` → `bi bi-collection`). */
  readonly icono = input<string | null>(null);

  /** Párrafo de apoyo bajo el título / subtítulo. */
  readonly descripcion = input<string | null>(null);

  /** `id` del h1 (p. ej. para `aria-labelledby` del contenedor). */
  readonly tituloId = input<string | null>(null);
}
