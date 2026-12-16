import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CargaArchivo } from './carga-archivo';

describe('CargaArchivo', () => {
  let component: CargaArchivo;
  let fixture: ComponentFixture<CargaArchivo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CargaArchivo],
    }).compileComponents();

    fixture = TestBed.createComponent(CargaArchivo);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('id', 'anexo');
    fixture.componentRef.setInput('label', 'Documento');
    fixture.componentRef.setInput('extensiones', ['pdf']);
    fixture.componentRef.setInput('pesoMaximo', 1024);
    await fixture.whenStable();
  });

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => raiz().querySelector('input[type="file"]')!;
  const botonCargar = (): HTMLButtonElement =>
    Array.from(raiz().querySelectorAll('button')).find((boton) =>
      boton.textContent?.includes('Cargar archivo'),
    ) as HTMLButtonElement;

  function elegir(archivos: File[]): void {
    Object.defineProperty(input(), 'files', {
      configurable: true,
      value: archivos,
    });
    input().dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('muestra la etiqueta, la ayuda y el botón de cargar deshabilitado', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(raiz().textContent).toContain('Documento');
    expect(raiz().textContent).toContain('Formatos: pdf.');
    expect(raiz().textContent).toContain('Peso máximo: 1 KB');
    expect(raiz().textContent).toContain('Sin archivo seleccionado');
    expect(botonCargar().disabled).toBe(true);
    expect(raiz().querySelector('.bi-file-earmark')).toBeNull();
  });

  it('con errorEnLinea=false avisa el error por errorArchivo y no lo pinta en el campo', async () => {
    fixture.componentRef.setInput('errorEnLinea', false);
    fixture.detectChanges();
    const errores: string[] = [];
    component.errorArchivo.subscribe((texto) => errores.push(texto));

    elegir([new File(['x'.repeat(2048)], 'grande.pdf', { type: 'application/pdf' })]);

    expect(errores).toHaveLength(1);
    expect(errores[0]).toContain('tamaño');
    expect(raiz().querySelector('.carga-archivo__alerta')).toBeNull();
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().getAttribute('aria-describedby')).toBe('anexo-ayuda');
  });

  it('acepta un pdf dentro del peso y lo adjunta al cargar', async () => {
    fixture.detectChanges();
    const cambios: File[][] = [];
    component.archivosChange.subscribe((archivos) => cambios.push(archivos));

    elegir([new File(['hola'], 'acta.pdf', { type: 'application/pdf' })]);

    expect(raiz().textContent).toContain('acta.pdf');
    expect(botonCargar().disabled).toBe(false);

    botonCargar().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(raiz().querySelector('.carga-archivo__adjunto-nombre')?.textContent).toBe('acta.pdf');
    expect(cambios.at(-1)?.map((archivo) => archivo.name)).toEqual(['acta.pdf']);
    expect(botonCargar().disabled).toBe(true);
  });

  it('rechaza un formato no permitido y un archivo que excede el peso', () => {
    fixture.detectChanges();
    elegir([new File(['hola'], 'foto.png', { type: 'image/png' })]);
    expect(raiz().textContent).toContain('Formato de archivo no permitido.');
    expect(raiz().querySelector('.carga-archivo__etiqueta--error')).not.toBeNull();
    expect(raiz().querySelector('.carga-archivo__detalle')).not.toBeNull();
    expect(input().disabled).toBe(false);
    expect(botonCargar().disabled).toBe(true);

    elegir([new File([new Uint8Array(2048)], 'grande.pdf', { type: 'application/pdf' })]);
    expect(raiz().textContent).toContain('El archivo excede el tamaño máximo permitido.');
  });

  it('quita un adjunto', async () => {
    fixture.detectChanges();
    elegir([new File(['hola'], 'acta.pdf', { type: 'application/pdf' })]);
    botonCargar().click();
    await fixture.whenStable();
    fixture.detectChanges();

    (raiz().querySelector('.carga-archivo__quitar') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(raiz().querySelector('.carga-archivo__adjunto')).toBeNull();
  });

  it('muestra el indicador mientras carga y deja el selector en azul', async () => {
    fixture.detectChanges();
    let resolver: (archivos: File[]) => void = () => undefined;
    component.alCargar = () =>
      new Promise((resolve) => {
        resolver = resolve;
      });

    elegir([new File(['hola'], 'acta.pdf', { type: 'application/pdf' })]);
    const carga = component.cargar();
    fixture.detectChanges();

    expect(raiz().querySelector('.carga-archivo__espera--visible')).not.toBeNull();
    expect(input().disabled).toBe(false);
    expect(botonCargar().disabled).toBe(true);

    resolver([]);
    await carga;
    fixture.detectChanges();

    expect(raiz().querySelector('.carga-archivo__espera--visible')).toBeNull();
    expect(raiz().textContent).toContain('Sin archivo seleccionado');
  });

  it('deja el selector gris al llegar al tope y lo reactiva al quitar', async () => {
    fixture.componentRef.setInput('cantidadMaxima', 1);
    fixture.detectChanges();

    elegir([new File(['hola'], 'acta.pdf', { type: 'application/pdf' })]);
    botonCargar().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(input().disabled).toBe(true);
    expect(raiz().querySelector('.carga-archivo__adjunto')).not.toBeNull();

    (raiz().querySelector('.carga-archivo__quitar') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(input().disabled).toBe(false);
  });
});
