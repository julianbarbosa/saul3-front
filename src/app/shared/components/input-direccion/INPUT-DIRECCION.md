# InputDireccion (`app-input-direccion`)

Campo de dirección con el plugin de nomenclatura del DAPM (reemplaza el plugin de Nomenclatura de SAUL). Componente standalone y transversal: no depende de ningún módulo; cualquier pantalla lo puede usar.

El campo es de solo lectura: al hacer clic abre una ventana donde el usuario escribe la dirección o el NPN. El backend la interpreta y la valida con las reglas del DAPM, la busca en la tabla `nomenclatura` y permite usarla como nueva aunque no esté registrada, como en SAUL.

## Ubicación

`src/app/shared/components/input-direccion/`

Al mismo nivel de `input-text`, `select` y `textarea` (KIT UI SAUL3), para que cualquier módulo lo use.

## Entradas

Las mismas de `app-input` (heredadas de `ValidacionCampo`), más las propias del campo.

| Entrada           | Tipo      | Descripción                                                                                                                  |
| ----------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `label`           | `string`  | Etiqueta visible. **Obligatoria.**                                                                                           |
| `id`              | `string`  | Id del campo. Por defecto `input-direccion`. Debe ser único en la pantalla.                                                  |
| `value`           | `string`  | Dirección actual (dirección + información adicional). Al abrir, queda escrita en la ventana para corregirla.                 |
| `placeholder`     | `string`  | Texto del campo vacío. Por defecto «Clic para ingresar la dirección».                                                        |
| `required`        | `boolean` | Marca el campo obligatorio («Campo requerido*» si queda vacío).                                                              |
| `validar`         | `boolean` | Fuerza a mostrar la validación sin que el usuario haya tocado el campo (p. ej. al pulsar «Continuar»).                       |
| `readOnly`        | `boolean` | Solo muestra la dirección: no abre la ventana. Úselo también para deshabilitarlo (`disabled` no tiene efecto en este campo). |
| `ocultarEtiqueta` | `boolean` | Oculta la etiqueta (queda para lectores de pantalla).                                                                        |
| `mensajeError`    | `string`  | Texto del error de obligatorio.                                                                                              |
| `invalidoExterno` | `boolean` | Marca el campo en error desde el padre.                                                                                      |

## Salidas

| Salida        | Dato                    | Cuándo                                                                                                                                                               |
| ------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `valueChange` | `string`                | Al pulsar «Agregar dirección». Trae lo que se debe guardar: dirección en formato DAPM + información adicional, como en SAUL (p. ej. `CL 47A OESTE 5C BIS 4 AP 301`). |
| `seleccion`   | `DireccionSeleccionada` | En el mismo momento, con todos los datos de la dirección elegida.                                                                                                    |

```typescript
// src/app/core/interfaces/nomenclatura.interface.ts
export interface DireccionSeleccionada {
  valor: string; // lo mismo que valueChange
  direccion: string; // CL 47A OESTE 5C BIS 4
  direccionVisual: string; // Calle 47A Oeste # 5C BIS - 04
  informacionAdicional: string; // AP 301
  idNomenclatura: number | null; // registro de nomenclatura; null si es dirección nueva
  idPredio: number | null;
  npn: string | null;
}
```

## Uso en un componente padre

```typescript
import { Component, signal } from "@angular/core";
import { InputDireccion } from "../../../shared/components/input-direccion/input-direccion";
import { DireccionSeleccionada } from "../../../core/interfaces/nomenclatura.interface";

@Component({
  selector: "app-ejemplo-direccion",
  imports: [InputDireccion],
  template: `
    <app-input-direccion
      id="direccion-predio"
      label="Dirección del predio"
      [required]="true"
      [validar]="validar()"
      [value]="direccion()"
      (valueChange)="direccion.set($event)"
      (seleccion)="guardarPredio($event)"
    />
  `,
})
export class EjemploDireccion {
  readonly direccion = signal("");
  readonly validar = signal(false);
  npn: string | null = null;

  guardarPredio(seleccion: DireccionSeleccionada): void {
    this.npn = seleccion.npn;
  }
}
```

La ruta relativa del `import` depende de dónde esté el componente padre.

## Cómo funciona la ventana

1. **Ingreso**: el usuario escribe la dirección (`cll 47a oeste # 5c bis-4`) o el NPN y pulsa «Interpretar».
2. **Resultado**: si la dirección es válida se muestra con «Agregar dirección». Si está registrada en `nomenclatura`, se listan las coincidencias con su predio y estado; si no, se puede usar como nueva.
3. **Formulario completo**: si falta un dato o no pasa la validación, se muestran todos los componentes (vía, número, letra, BIS, sector, cruce, placa, complemento) para corregirla. También con «Corregir componentes» o «Ingresar la dirección manualmente».
4. **NPN**: si lo escrito son solo números (10 a 30 dígitos), se traen las direcciones registradas de ese predio.
5. **Verificación con IA** (opcional): si el parámetro `nomenclatura_ia_activa` está en `1`, se muestra un aviso con la lectura de la IA. Solo informa; la dirección la deciden las reglas.

## Servicios y endpoints

El componente usa `NomenclaturaService` (`src/app/core/services/nomenclatura.service.ts`, `providedIn: 'root'`); el padre no tiene que proveer nada.

| Método | Ruta (saul3)                                   | Uso                                                     |
| ------ | ---------------------------------------------- | ------------------------------------------------------- |
| GET    | `/api/nomenclatura/catalogos-direccion`        | Catálogos del formulario (se piden una vez por sesión). |
| POST   | `/api/nomenclatura/direcciones/interpretacion` | Interpretar el texto o buscar el NPN.                   |
| POST   | `/api/nomenclatura/direcciones/normalizacion`  | Validar la dirección armada por componentes.            |

## Lo que NO hace (va en el padre)

- **Guardar**: solo emite el valor; el padre decide dónde y cuándo guardarlo.
- **Reglas del formulario**: qué campos usan el plugin. En visita lo decide `esDireccion()` en `features/visita/gestion/gestion.ts`.
- **Visitas duplicadas**: el aviso y «Ver duplicados» son de visita (`features/visita/components/visitas-duplicadas`), a partir de la salida `seleccion`.

## Ejemplo real: visita

`src/app/features/visita/gestion/gestion.html`:

```html
<app-input-direccion
  [id]="'campo-' + campo.id"
  [label]="etiqueta"
  [ocultarEtiqueta]="!!ocultarEtiqueta"
  [value]="valorCampo(campo)"
  [readOnly]="soloLectura(campo)"
  [required]="esRequerido(campo)"
  [validar]="validarCampo(campo)"
  (valueChange)="seleccionarDireccion(campo, $event)"
  (seleccion)="validarDuplicados(campo, $event)"
/>
```

## Pruebas

```bash
npm test -- --include=src/app/shared/components/input-direccion/**
```
