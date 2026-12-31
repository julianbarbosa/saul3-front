import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import {
  AccionEstadoVisita,
  DatosFirmaVisita,
  VisitaCambioEstadoRespuesta,
  VisitaCampo,
  VisitaDetalle,
  VisitaDuplicada,
} from '../../../core/interfaces/visita.interface';
import { VisitaLimpiaService } from '../../../core/services/visita-limpia.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { VisitaService } from '../../../core/services/visita.service';
import { CampoBarrioVisita } from '../components/campo-barrio-visita/campo-barrio-visita';
import { CampoVisita } from '../components/campo-visita/campo-visita';
import { Gestion, ID_VISITA_GESTION_SESION } from './gestion';

const visitaApi = {
  enviados: [] as { codigo: string; valor: string | number | null }[],
  imagenes: 0,
  /** Orden en que el componente llama al servicio. */
  llamadas: [] as string[],
  /** true: findById responde con error. */
  fallaDetalle: false,
  /** true: generar (obtenerFormulario) responde con error, como pasa en algunas visitas. */
  fallaFormulario: false,
  /** Cambios de estado pedidos (Enviar a revisión, Devolver, Pasar a firma, Firmar). */
  cambiosEstado: [] as {
    idVisita: number;
    accion: AccionEstadoVisita;
    comentario: string;
    firma: DatosFirmaVisita | null;
  }[],
  /** Respuesta de saul3 al cambio de estado; un HttpErrorResponse simula el error. */
  respuestaCambioEstado: { success: true, msg: 'La visita quedó en estado «Pendiente por verificar».' } as
    | VisitaCambioEstadoRespuesta
    | HttpErrorResponse,
  cambiarEstado: (
    idVisita: number,
    accion: AccionEstadoVisita,
    comentario: string,
    firma: DatosFirmaVisita | null = null,
  ) => {
    visitaApi.cambiosEstado.push({ idVisita, accion, comentario, firma });
    const respuesta = visitaApi.respuestaCambioEstado;
    return respuesta instanceof HttpErrorResponse ? throwError(() => respuesta) : of(respuesta);
  },
  /** Visitas en proceso que responde /visita/validar-direccion. */
  duplicadas: [] as VisitaDuplicada[],
  consultasDuplicadas: [] as { direccion: string; npn: string | null; excluir: number | null }[],
  buscarVisitasDuplicadas: (direccion: string, npn: string | null, excluir: number | null) => {
    visitaApi.consultasDuplicadas.push({ direccion, npn, excluir });
    return of(visitaApi.duplicadas);
  },
  pasadasAControlPosterior: [] as number[],
  pasarControlPosterior: (idVisita: number) => {
    visitaApi.pasadasAControlPosterior.push(idVisita);
    return of({ success: true, msg: 'La visita se cambió a control posterior.' });
  },
  obtenerFormulario: (idVisita: number) => {
    visitaApi.llamadas.push(`generar ${idVisita}`);
    if (visitaApi.fallaFormulario) {
      return throwError(() => new Error('500'));
    }
    return of([]);
  },
  findById: (idVisita: number) => {
    visitaApi.llamadas.push(`findById ${idVisita}`);
    if (visitaApi.fallaDetalle) {
      return throwError(() => new Error('500'));
    }
    const visita: VisitaDetalle = {
      idVisita,
      estado: { nombre: 'Pendiente por visita' },
      visitador: { firstName: 'Pedro A', lastName: 'Perez Muriel A' },
      supervisor: null,
      tipoVisita: { descripcion: 'Control Posterior' },
      solicitud: { radicado: '20264199800000044', radicadohijo: null },
      radicadoInspeccion: null,
      latitud: '3.4372',
      longitud: '-76.5225',
    };
    return of(visita);
  },
  guardarCampo: (
    _idVisita: number,
    campo: { codigo: string; valor: string | number | null },
    valor: string | number | null = campo.valor,
  ) => {
    visitaApi.enviados.push({ codigo: campo.codigo, valor });
    return of({ success: true, value: 'guardado-servidor' });
  },
  guardarImagen: () => {
    visitaApi.imagenes += 1;
    return of({ success: false, msg: 'no guardada' });
  },
  urlDocumento: (nombre: string) => `http://saul.local/upload/documentos/${nombre}`,
  descargarDocumento: () => of(new Blob(['img'], { type: 'image/png' })),
  listarAdjuntos: () => of([]),
  imagenesEliminadas: [] as { idVisita: number; codigo: string }[],
  /** Mensaje con el que saul3 rechaza «Eliminar imagen»; '' = la acepta. */
  rechazaEliminarImagen: '',
  eliminarImagen: (idVisita: number, codigo: string) => {
    if (visitaApi.rechazaEliminarImagen) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { success: false, msg: visitaApi.rechazaEliminarImagen },
          }),
      );
    }
    visitaApi.imagenesEliminadas.push({ idVisita, codigo });
    return of({ success: true, msg: 'Imagen eliminada.' });
  },
};

describe('Gestion', () => {
  let component: Gestion;
  let fixture: ComponentFixture<Gestion>;

  /** Primer `app-campo-visita` pintado: así se prueba lo que hace la gestión con sus avisos. */
  const campoVisita = (): CampoVisita =>
    fixture.debugElement.query(By.directive(CampoVisita)).componentInstance;

  beforeEach(async () => {
    // jsdom no implementa scrollIntoView; la pantalla lo usa al abrir un paso o enfocar un campo.
    Element.prototype.scrollIntoView = vi.fn();
    visitaApi.enviados = [];
    visitaApi.duplicadas = [];
    visitaApi.consultasDuplicadas = [];
    visitaApi.imagenes = 0;
    visitaApi.imagenesEliminadas = [];
    visitaApi.rechazaEliminarImagen = '';
    visitaApi.llamadas = [];
    visitaApi.fallaDetalle = false;
    visitaApi.fallaFormulario = false;
    visitaApi.cambiosEstado = [];
    visitaApi.respuestaCambioEstado = {
      success: true,
      msg: 'La visita quedó en estado «Pendiente por verificar».',
    };
    // El id de la visita ya no va en la URL: el componente lo lee de history.state o de la sesión del tab.
    sessionStorage.setItem(ID_VISITA_GESTION_SESION, '3931');
    await TestBed.configureTestingModule({
      imports: [Gestion],
      providers: [
        VisitaLimpiaService,
        {
          provide: VisitaService,
          useValue: visitaApi,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ idVisita: '3931' })),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Gestion);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    // cargarFormulario encadena dos await (generar → findById): se deja terminar la cadena.
    await new Promise((resolver) => setTimeout(resolver));
  });

  describe('botones de estado (Enviar a revisión, Devolver, Pasar a firma, Firmar)', () => {
    it('pide confirmación con el modal de mensajes antes de llamar a saul3', () => {
      component.cambiarEstado('enviar-revision');
      fixture.detectChanges();

      expect(visitaApi.cambiosEstado).toEqual([]);
      // La pantalla tiene varios app-modal-mensaje; solo el de confirmación tiene contenido.
      const textos = [
        ...(fixture.nativeElement as HTMLElement).querySelectorAll('app-modal-mensaje'),
      ].map((modal) => modal.textContent ?? '');
      expect(textos.some((texto) => texto.includes('¿Confirma que desea enviar la visita a revisión?'))).toBe(
        true,
      );
      expect(component.cambioEstado.confirmacionCambioEstado()?.boton).toBe('Enviar a revisión');
    });

    it('al confirmar envía el comentario interno, muestra el mensaje y vuelve a consultar la visita', async () => {
      component.cambioEstado.comentarioInterno.set('  Revisar fotos  ');
      visitaApi.llamadas = [];

      component.cambiarEstado('enviar-revision');
      await component.confirmarCambioEstado();

      expect(visitaApi.cambiosEstado).toEqual([
        { idVisita: 3931, accion: 'enviar-revision', comentario: 'Revisar fotos', firma: null },
      ]);
      expect(component.cambioEstado.cambioEstadoPorConfirmar()).toBeNull();
      expect(component.mensajeExito()).toBe('La visita quedó en estado «Pendiente por verificar».');
      expect(component.cambioEstado.comentarioInterno()).toBe('');
      expect(visitaApi.llamadas).toEqual(['findById 3931']);
      expect(component.cambioEstado.cambiandoEstado()).toBe(false);
    });

    it('firmar envía el estado final y la nueva visita, y lo avisa en la confirmación', async () => {
      const firma = { idEstadoFinal: 7, fechaNuevaVisita: '2099-12-31' };

      component.cambiarEstado('firmar', firma);
      expect(component.cambioEstado.confirmacionCambioEstado()?.mensaje).toContain(
        'Se creará una nueva visita para el 31/12/2099.',
      );
      expect(component.cambioEstado.confirmacionCambioEstado()?.variante).toBe('advertencia');
      await component.confirmarCambioEstado();

      expect(visitaApi.cambiosEstado[0]).toEqual({
        idVisita: 3931,
        accion: 'firmar',
        comentario: '',
        firma,
      });
    });

    it('si el usuario cancela, no llama a saul3', async () => {
      component.cambiarEstado('devolver');
      component.cambioEstado.cancelar();
      await component.confirmarCambioEstado();

      expect(component.cambioEstado.cambioEstadoPorConfirmar()).toBeNull();
      expect(visitaApi.cambiosEstado).toEqual([]);
    });

    it('muestra el mensaje de saul3 cuando no se permite (barrio y comuna)', async () => {
      component.cambioEstado.comentarioInterno.set('No borrar');
      visitaApi.respuestaCambioEstado = new HttpErrorResponse({
        status: 422,
        error: { success: false, msg: 'Debe asignar barrio y comuna a la visita antes de continuar.' },
      });

      component.cambiarEstado('pasar-firma');
      await component.confirmarCambioEstado();

      expect(component.mensajeError()).toBe('Debe asignar barrio y comuna a la visita antes de continuar.');
      expect(component.mensajeExito()).toBe('');
      // Si falla, el comentario no se pierde.
      expect(component.cambioEstado.comentarioInterno()).toBe('No borrar');
      expect(component.cambioEstado.cambiandoEstado()).toBe(false);
    });

    it('en modo observación no abre la confirmación', () => {
      component.modoObservacion = true;

      component.cambiarEstado('firmar', { idEstadoFinal: 7, fechaNuevaVisita: null });

      expect(component.cambioEstado.cambioEstadoPorConfirmar()).toBeNull();
      expect(visitaApi.cambiosEstado).toEqual([]);
    });
  });

  it('«Pasar a control posterior»: botón, confirmación, llamada a saul3 y regreso a la bandeja', async () => {
    const permisos = TestBed.inject(PermisosService) as unknown as {
      aplicarLista(lista: string[]): void;
    };
    permisos.aplicarLista(['controlconstrucciones_pasarcontrolposterior']);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    visitaApi.pasadasAControlPosterior = [];
    component.visitaDetalle.update((visita) => ({
      ...visita!,
      estado: { codigo: 'pendientevisita', nombre: 'Por visita' },
      tipoVisita: { codigo: 'control_preventivo', descripcion: 'Control Preventivo' },
    }));
    fixture.detectChanges();
    const pantalla = fixture.nativeElement as HTMLElement;
    const pulsar = (texto: string) => {
      const boton = [...pantalla.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === texto,
      );
      expect(boton, texto).toBeTruthy();
      boton!.click();
      fixture.detectChanges();
    };

    pulsar('Pasar a control posterior');
    expect(pantalla.textContent).toContain('Este cambio es irreversible');
    expect(pantalla.querySelector('#motivo-accion-visita')).toBeNull();
    expect(visitaApi.pasadasAControlPosterior).toEqual([]);

    pulsar('Sí, pasar a control posterior');
    await new Promise((resolver) => setTimeout(resolver));
    expect(visitaApi.pasadasAControlPosterior).toEqual([3931]);
    expect(component.mensajeExito()).toBe('La visita se cambió a control posterior.');

    component.cerrarMensajeExito();
    expect(navegar).toHaveBeenCalledWith(['/visita/listar-visita']);
  });

  describe('modo Normal: pasos numerados (KIT UI SAUL3, pág. 12)', () => {
    beforeEach(() => {
      component.dataForm.set([
        { ...categoriaRegistro([]), id: 11, nombre: 'Datos generales' },
        { ...categoriaRegistro([]), id: 12, nombre: 'Licencia' },
      ]);
      fixture.detectChanges();
    });

    it('arma un paso por categoría, con el Mapa primero, y abre solo el primero', () => {
      expect(component.navegacion.pasos().map((paso) => paso.nombre)).toEqual([
        'Mapa',
        'Datos generales',
        'Licencia',
        'Archivos Adjuntos',
        'Observaciones',
      ]);
      const raiz: HTMLElement = fixture.nativeElement;
      expect(raiz.querySelectorAll('.paso')).toHaveLength(5);
      const abiertos = [...raiz.querySelectorAll<HTMLElement>('.paso__cuerpo')].filter(
        (cuerpo) => !cuerpo.hidden,
      );
      expect(abiertos).toHaveLength(1);
      expect([0, 1, 2].map((i) => component.navegacion.estadoPaso(i))).toEqual([
        'actual',
        'pendiente',
        'pendiente',
      ]);
    });

    it('Continuar marca el paso como hecho y abre el siguiente', () => {
      component.navegacion.continuarPaso(0);
      expect([0, 1, 2].map((i) => component.navegacion.estadoPaso(i))).toEqual([
        'hecho',
        'actual',
        'pendiente',
      ]);
    });

    it('se puede volver a un paso anterior sin perder los hechos', () => {
      component.navegacion.continuarPaso(0);
      component.navegacion.continuarPaso(1);
      component.navegacion.abrirPaso(0);
      expect([0, 1, 2].map((i) => component.navegacion.estadoPaso(i))).toEqual([
        'actual',
        'hecho',
        'pendiente',
      ]);
    });

    it('usa la línea de avance compartida con los id de sección de cada categoría', () => {
      const raiz: HTMLElement = fixture.nativeElement;
      expect(raiz.querySelector('app-linea-de-avance')).not.toBeNull();
      const seccion = `#${component.navegacion.idSeccionCategoria(11)}.paso`;
      expect(raiz.querySelector(seccion)).not.toBeNull();
      // El paso del Mapa pinta el mapa; los de categoría, sus campos.
      expect(component.navegacion.categoriaDePaso(component.navegacion.pasos()[0])).toBeNull();
      expect(component.navegacion.categoriaDePaso(component.navegacion.pasos()[1])?.id).toBe(11);
    });

    it('el último paso (Observaciones) no tiene Continuar', () => {
      const ultimoIndice = component.navegacion.pasos().length - 1;
      component.navegacion.abrirPaso(ultimoIndice);
      fixture.detectChanges();
      const pasos = (fixture.nativeElement as HTMLElement).querySelectorAll('.paso');
      const ultimo = pasos[ultimoIndice];
      expect(ultimo.querySelector('app-respuesta-visita')).not.toBeNull();
      expect(ultimo.querySelector('.paso__acciones')).toBeNull();
    });

    it('Archivos Adjuntos y Observaciones son pasos de la línea de avance', () => {
      const raiz: HTMLElement = fixture.nativeElement;
      const navegacion = component.navegacion;
      const adjuntos = raiz.querySelector(`#${navegacion.idSeccionCategoria(navegacion.pasoAdjuntosId)}`);
      const observaciones = raiz.querySelector(
        `#${navegacion.idSeccionCategoria(navegacion.pasoObservacionesId)}`,
      );
      expect(adjuntos?.querySelector('app-adjuntos-visita')).not.toBeNull();
      expect(observaciones?.querySelector('app-respuesta-visita')).not.toBeNull();
    });

    it('sin Archivos Adjuntos en una visita anexo de LIOEP, Observaciones sigue como paso', () => {
      component.visitaDetalle.update((visita) =>
        visita ? { ...visita, tipoVisita: { codigo: 'control_lioep_anexo' } } : visita,
      );
      expect(component.navegacion.pasos().map((paso) => paso.tipo)).toEqual([
        'mapa',
        'categoria',
        'categoria',
        'observaciones',
      ]);
    });
  });

  describe('campos obligatorios (KIT UI SAUL3: Input / Select)', () => {
    // Los obligatorios vienen del API (`requerido`, columna itemvisita.requerido).
    let titular: VisitaCampo;
    let estrato: VisitaCampo;
    let notas: VisitaCampo;

    beforeEach(() => {
      titular = { ...campoTexto(31, 'v_titular', 'Nombre titular', ''), requerido: true };
      estrato = {
        ...campoTexto(32, 'v_estrato', 'Estrato', ''),
        tipo: 'select-one',
        opciones: ['1', '2', '3'],
        requerido: true,
      };
      notas = campoTexto(33, 'v_notas', 'Notas internas', '');
      component.dataForm.set([
        { ...categoriaRegistro([titular, estrato, notas]), id: 21, nombre: 'Datos del proyecto' },
        { ...categoriaRegistro([]), id: 22, nombre: 'Cierre' },
      ]);
      fixture.detectChanges();
    });

    const raiz = (): HTMLElement => fixture.nativeElement;

    it('marca con * los campos que el API envía como requeridos y no los demás', () => {
      expect(component.navegacion.esRequerido(titular)).toBe(true);
      expect(component.navegacion.esRequerido(estrato)).toBe(true);
      expect(component.navegacion.esRequerido(notas)).toBe(false);
      expect(raiz().querySelector('label[for="campo-31"] .campo__requerido')).not.toBeNull();
      expect(raiz().querySelector('label[for="campo-33"] .campo__requerido')).toBeNull();
    });

    it('sin la marca del API no es obligatorio, aunque se llame como un campo obligatorio', () => {
      const comuna = campoTexto(34, 'v5_comuna', 'Comuna', '');
      component.dataForm.set([categoriaRegistro([comuna])]);
      expect(component.navegacion.esRequerido(comuna)).toBe(false);
    });

    it('Continuar no avanza si faltan obligatorios y muestra «Campo requerido*»', async () => {
      component.navegacion.abrirPaso(1);
      component.navegacion.continuarPaso(1);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.navegacion.estadoPaso(1)).toBe('actual');
      expect(raiz().querySelectorAll('.campo__mensaje-error')).toHaveLength(2);
      expect(raiz().querySelector('#campo-31')?.getAttribute('aria-invalid')).toBe('true');
    });

    it('Continuar avanza cuando los obligatorios tienen valor', () => {
      titular.valor = 'Constructora Ejemplo';
      estrato.valor = '3';
      component.navegacion.continuarPaso(1);
      expect([1, 2].map((i) => component.navegacion.estadoPaso(i))).toEqual(['hecho', 'actual']);
    });

    it('un valor de solo espacios no cuenta como diligenciado', () => {
      titular.valor = '   ';
      estrato.valor = '3';
      const pendientes = component.navegacion.obligatoriosPendientes(component.dataForm()[0]);
      expect(pendientes).toEqual([titular]);
    });

    it('en modo observación no exige obligatorios', () => {
      component.modoObservacion = true;
      expect(component.navegacion.validarFormulario()).toBe(true);
    });

    it('validarFormulario abre el paso con pendientes', () => {
      component.navegacion.abrirPaso(2);
      expect(component.navegacion.validarFormulario()).toBe(false);
      expect(component.navegacion.pasoActual()).toBe(1);
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('consulta la visita (findById) después de generar el formulario', () => {
    expect(visitaApi.llamadas).toEqual(['generar 3931', 'findById 3931']);
    expect(component.visitaDetalle()?.idVisita).toBe(3931);
    expect(component.visitaDetalle()?.latitud).toBe('3.4372');
  });

  it('si generar falla, igual consulta la visita, muestra el encabezado y avisa', async () => {
    visitaApi.fallaFormulario = true;
    visitaApi.llamadas = [];
    const otro = TestBed.createComponent(Gestion);
    otro.detectChanges();
    // Sin whenStable: esperaría también la carga del mapa ArcGIS (varios segundos).
    // Basta con dejar terminar la cadena generar (falla) → findById.
    await new Promise((resolver) => setTimeout(resolver));
    otro.detectChanges();

    expect(visitaApi.llamadas).toEqual(['generar 3931', 'findById 3931']);
    expect(otro.componentInstance.dataForm()).toEqual([]);
    expect(otro.componentInstance.encabezado()?.consecutivo).toBe(3931);
    expect(otro.componentInstance.mensajeError()).toBe(
      'No se pudo cargar el formulario de la visita. Intente recargar la página.',
    );
    const raiz: HTMLElement = otro.nativeElement;
    expect(raiz.querySelector('.gestion-encabezado h1')?.textContent?.trim()).toBe(
      'Registro de Visita',
    );
    expect(raiz.querySelector('app-modal-mensaje .modal-text-govco')?.textContent).toContain(
      'No se pudo cargar el formulario',
    );
    otro.destroy();
  });

  it('centra el mapa en la ubicación de la visita consultada', () => {
    expect(component.ubicacion()).toEqual({ latitud: 3.4372, longitud: -76.5225 });
    expect(component.centroMapa()).toEqual({ latitud: 3.4372, longitud: -76.5225 });
  });

  it('si la visita no trae coordenadas, el mapa queda en Cali', () => {
    component.visitaDetalle.set({ idVisita: 3931, latitud: null, longitud: '' });

    expect(component.ubicacion()).toBeNull();
    expect(component.centroMapa()).toEqual({ latitud: 3.4516, longitud: -76.5225 });
  });

  it('si la consulta de la visita falla, avisa y deja el formulario sin encabezado', async () => {
    visitaApi.fallaDetalle = true;
    component.visitaDetalle.set(null);

    await component.consultarVisita(3931);
    fixture.detectChanges();

    expect(component.mensajeError()).toBe(
      'No se pudo consultar la información de la visita. Intente recargar la página.',
    );
    expect(component.encabezado()).toBeNull();
    expect(fixture.nativeElement.querySelector('app-modal-mensaje .modal-text-govco')?.textContent).toContain(
      'No se pudo consultar la información de la visita',
    );
  });

  it('si Generar PDF funciona, avisa en el modal de éxito', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pdf');
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    (visitaApi as Record<string, unknown>)['generarInforme'] = () =>
      of(new Blob(['%PDF'], { type: 'application/pdf' }));

    await component.generarInforme();
    fixture.detectChanges();

    expect(clic).toHaveBeenCalled();
    expect(component.mensajeExito()).toBe('El PDF de la visita se generó correctamente.');
    expect(fixture.nativeElement.querySelector('app-modal-mensaje .modal-text-govco')?.textContent).toContain(
      'se generó correctamente',
    );
  });

  it('si falla Generar PDF, el error se muestra en el modal', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    (visitaApi as Record<string, unknown>)['generarInforme'] = () =>
      throwError(() => new Error('500'));

    await component.generarInforme();
    fixture.detectChanges();

    const modal: HTMLElement | null = fixture.nativeElement.querySelector(
      'app-modal-mensaje .modal-text-govco',
    );
    expect(modal?.textContent).toContain('No fue posible generar el PDF de la visita');
    expect(component.generandoInforme()).toBe(false);
  });

  it('muestra la sección «Archivos Adjuntos» de la visita', () => {
    fixture.detectChanges();
    const seccion = fixture.nativeElement.querySelector('app-adjuntos-visita');
    expect(seccion).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Archivos Adjuntos');
  });

  it('no muestra «Archivos Adjuntos» en una visita anexo de LIOEP (como SAUL)', () => {
    component.visitaDetalle.update((visita) =>
      visita ? { ...visita, tipoVisita: { codigo: 'control_lioep_anexo' } } : visita,
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-adjuntos-visita')).toBeNull();
  });

  it('muestra el encabezado «Registro de Visita» con los datos de GET /visita/{id}', () => {
    fixture.detectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    const encabezado = raiz.querySelector('.gestion-encabezado');
    expect(encabezado?.querySelector('h1')?.textContent?.trim()).toBe('Registro de Visita');
    const datosHost = encabezado?.querySelector('app-form-viewer .form-viewer__datos');
    const etiquetas = [...(datosHost?.querySelectorAll('dt') ?? [])] as HTMLElement[];
    const valores = [...(datosHost?.querySelectorAll('dd') ?? [])] as HTMLElement[];
    const datos = etiquetas.map((etiqueta, indice) =>
      [etiqueta.textContent?.trim(), valores[indice]?.textContent?.trim()].join(': '),
    );
    expect(datos).toEqual([
      'Consecutivo: 3931',
      'Estado: Pendiente por visita',
      'Visitador: Pedro A Perez Muriel A',
      'Revisor: Sin asignar',
      'Tipo de Visita: Control Posterior',
      'Radicado Solicitud: 20264199800000044',
    ]);
  });

  it('conserva solo el texto de celda que no repite fila ni columna', () => {
    const campo = {
      id: 1,
      codigo: 'v6_pago',
      nombre: 'Impuesto predial',
      tipo: 'texto-min',
      label: 'Impuesto predial',
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura: false,
      valor: null,
    };

    expect(component.etiquetaAdicional(campo, 'Valor', 'Impuesto predial')).toBe('');
    expect(
      component.etiquetaAdicional({ ...campo, label: 'Valor' }, 'Valor', 'Impuesto predial'),
    ).toBe('');
    expect(
      component.etiquetaAdicional(
        { ...campo, label: 'Valor en pesos' },
        'Valor',
        'Impuesto predial',
      ),
    ).toBe('Valor en pesos');
    expect(component.etiquetaAccesible('Impuesto predial', 'Valor', 'Valor en pesos')).toBe(
      'Impuesto predial, Valor, Valor en pesos',
    );
  });

  it('oculta las etiquetas repetidas en todas las tablas y las conserva fuera de ellas', () => {
    const pago = {
      id: 10,
      codigo: 'v6_predial_valor',
      nombre: 'Impuesto predial',
      tipo: 'texto-min',
      label: 'Impuesto predial',
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura: false,
      valor: '12000',
    };
    const estado = {
      id: 11,
      codigo: 'v6_predial_estado',
      nombre: 'Impuesto predial',
      tipo: 'select-one',
      label: 'Estado del pago',
      dominio: null,
      opciones: ['Al día', 'En mora'],
      descripcion: null,
      soloLectura: false,
      valor: 'Al día',
    };
    const direccion = {
      id: 20,
      codigo: 'v6_direccion',
      nombre: 'Dirección',
      tipo: 'texto-min',
      label: null,
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura: false,
      valor: 'Calle 10',
    };

    component.idVisita = 1;
    component.dataForm.set([
      {
        id: 1,
        nombre: 'Verificación de pagos',
        posicion: 1,
        descripcion: null,
        creadoEn: null,
        actualizadoEn: null,
        campos: [pago, estado],
        tabla: {
          encabezados: ['Ítem', 'Valor', 'Estado'],
          tituloIndependiente: true,
          filas: [{ titulo: 'Impuesto predial', celdas: [pago, estado] }],
        },
      },
      {
        id: 2,
        nombre: 'Datos',
        posicion: 2,
        descripcion: null,
        creadoEn: null,
        actualizadoEn: null,
        campos: [direccion],
        tabla: null,
      },
    ]);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    const etiquetasTabla = [...raiz.querySelectorAll('.gestion-tabla label')];
    expect(etiquetasTabla).toHaveLength(2);
    expect(
      etiquetasTabla.every((etiqueta) => etiqueta.classList.contains('campo-etiqueta--oculta')),
    ).toBe(true);
    expect(etiquetasTabla[1].textContent).toContain('Impuesto predial, Estado, Estado del pago');
    expect(raiz.querySelectorAll('.gestion-celda__detalle')).toHaveLength(0);
    expect(
      raiz.querySelector('.gestion-campo label')?.classList.contains('campo-etiqueta--oculta'),
    ).toBe(false);
    expect(raiz.querySelector('.gestion-campo label')?.textContent).toContain('Dirección');
  });

  it('guarda el texto al perder el foco y aplica el valor devuelto', () => {
    const campo = campoTexto(20, 'v6_propietario', 'Propietario', '');
    component.dataForm.set([categoriaRegistro([campo])]);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#campo-20') as HTMLInputElement;
    input.value = 'Ana Pérez';
    input.dispatchEvent(new Event('blur'));

    expect(visitaApi.enviados).toEqual([{ codigo: 'v6_propietario', valor: 'Ana Pérez' }]);
    expect(campo.valor).toBe('guardado-servidor');
  });

  /** Campo como llega de `itemvisita`: label = parametro.label (puede no venir). */
  const campoItem = (id: number, codigo: string, nombre: string, label: string | null = null) => ({
    ...campoTexto(id, codigo, nombre, ''),
    nombre,
    label,
  });

  it('pinta el campo de barrio con la lista de catastro y guarda lo elegido', () => {
    const barrio = campoItem(40, 'v6_nombre_barrio', 'Nombre barrio');
    component.barrios.set([{ idbarrio: 1, nombre: 'San Fernando', codigo: '1904' }]);
    component.dataForm.set([categoriaRegistro([barrio])]);
    fixture.detectChanges();

    const lista = fixture.debugElement.query(By.directive(CampoBarrioVisita));
    expect(lista).not.toBeNull();
    lista.componentInstance.elegir('San Fernando');

    expect(visitaApi.enviados).toEqual([{ codigo: 'v6_nombre_barrio', valor: 'San Fernando' }]);
  });

  it('al elegir el barrio llena «Codigo barrio» y «Comuna» del mismo formulario (v6)', () => {
    const barrio = campoItem(40, 'v6_nombre_barrio', 'Nombre barrio');
    const codigo = campoItem(41, 'v6_codigo_barrio', 'Codigo barrio');
    const comuna = campoItem(42, 'v6_comuna', 'Comuna');
    component.dataForm.set([categoriaRegistro([barrio, codigo, comuna])]);

    component.seleccionarBarrio(barrio, { nombre: 'San Fernando', codigo: '1904', comuna: '19' });

    expect(visitaApi.enviados).toEqual([
      { codigo: 'v6_nombre_barrio', valor: 'San Fernando' },
      { codigo: 'v6_codigo_barrio', valor: '1904' },
      { codigo: 'v6_comuna', valor: '19' },
    ]);
  });

  it('los campos tipo direccion usan el plugin de nomenclatura y guardan la dirección elegida', () => {
    const campo = {
      ...campoTexto(22, 'v6_direccion', 'Dirección', 'CL 5 38 20'),
      tipo: 'direccion',
    };
    component.dataForm.set([categoriaRegistro([campo])]);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('app-input-direccion')).not.toBeNull();
    const input = raiz.querySelector('#campo-22') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('CL 5 38 20');

    campoVisita().cambiarDireccion('CL 47A OESTE 5C BIS 4 AP 301');

    expect(visitaApi.enviados).toEqual([
      { codigo: 'v6_direccion', valor: 'CL 47A OESTE 5C BIS 4 AP 301' },
    ]);
  });

  it('al elegir la dirección avisa las visitas en proceso y deja verlas de nuevo con «Ver duplicados»', () => {
    const campo = { ...campoTexto(22, 'v6_direccion', 'Dirección', ''), tipo: 'direccion' };
    component.dataForm.set([categoriaRegistro([campo])]);
    component.idVisita = 3814;
    visitaApi.duplicadas = [
      {
        idVisita: 3700,
        idSolicitud: 120,
        radicado: '202641730100001',
        tipoVisita: 'Control Preventivo',
        estado: 'Pendiente de visita',
        direccion: 'CL 23 1 25',
        npn: '760010100031200030039000000039',
        coincidePor: 'direccion_npn',
      },
    ];
    fixture.detectChanges();

    component.validarDuplicados(campo, {
      valor: 'CL 23 1 25',
      direccion: 'CL 23 1 25',
      direccionVisual: 'Calle 23 # 1 - 25',
      informacionAdicional: '',
      idNomenclatura: 5,
      idPredio: 9,
      npn: '760010100031200030039000000039',
    });
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(visitaApi.consultasDuplicadas).toEqual([
      { direccion: 'CL 23 1 25', npn: '760010100031200030039000000039', excluir: 3814 },
    ]);
    expect(raiz.querySelector('app-visitas-duplicadas')).not.toBeNull();

    (
      raiz.querySelector('app-visitas-duplicadas .modal-footer button') as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(raiz.querySelector('app-visitas-duplicadas')).toBeNull();

    const verDuplicados = [...raiz.querySelectorAll('button')].find((boton) =>
      boton.textContent?.includes('Ver duplicados (1)'),
    ) as HTMLButtonElement;
    verDuplicados.click();
    fixture.detectChanges();
    expect(raiz.querySelector('app-visitas-duplicadas')).not.toBeNull();
  });

  it('el calendario guarda solo cuando la fecha está completa', () => {
    const campo = { ...campoTexto(22, 'v_fecha', 'Fecha', ''), tipo: 'fecha' };
    component.dataForm.set([categoriaRegistro([campo])]);
    fixture.detectChanges();

    campoVisita().cambiarFecha('20/10/20');
    expect(visitaApi.enviados).toEqual([]);

    campoVisita().cambiarFecha('20/10/2026');
    expect(visitaApi.enviados).toEqual([{ codigo: 'v_fecha', valor: '10/20/2026' }]);
  });

  it('envía la fecha con el formato de America/Bogota', () => {
    const campo = { ...campoTexto(21, 'v_fecha', 'Fecha', '2026-10-20'), tipo: 'fecha' };
    component.dataForm.set([categoriaRegistro([campo])]);
    component.saveItem(campo);

    expect(visitaApi.enviados[0].codigo).toBe('v_fecha');
    // El día elegido, sin correrse a 10/19 por la diferencia UTC/Bogotá.
    expect(visitaApi.enviados[0].valor).toBe('10/20/2026');
    expect(campo.valor).toBe('guardado-servidor');
  });

  it('en modo observación no guarda nada y deja los campos en solo lectura', () => {
    const campo = campoTexto(30, 'v6_obs', 'Observación', 'texto');
    component.idVisita = 9;
    component.modoObservacion = true;
    component.dataForm.set([categoriaRegistro([campo])]);
    fixture.detectChanges();

    component.actualizarValor(campo, 'cambiado');
    component.saveItem(campo);

    expect(visitaApi.enviados).toEqual([]);
    expect(campo.valor).toBe('texto');
    const input = fixture.nativeElement.querySelector('#campo-30') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
  });

  it('usa app-calendario para la fecha e inputs nativos de hora y número con el valor que guarda SAUL', () => {
    const fecha = { ...campoTexto(31, 'v_fecha', 'Fecha', '10/20/2026'), tipo: 'fecha' };
    const hora = { ...campoTexto(32, 'v_hora', 'Hora', '1/1/1970, 2:30:00 PM'), tipo: 'hora' };
    const numero = { ...campoTexto(33, 'v_num', 'Número', '1.00'), tipo: 'numero' };
    component.idVisita = 9;
    component.dataForm.set([categoriaRegistro([fecha, hora, numero])]);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    const inputFecha = raiz.querySelector('#campo-31') as HTMLInputElement;
    const inputHora = raiz.querySelector('#campo-32') as HTMLInputElement;
    const inputNumero = raiz.querySelector('#campo-33') as HTMLInputElement;
    expect(inputFecha.closest('app-calendario')).not.toBeNull();
    expect(inputFecha.value).toBe('20/10/2026');
    expect(inputHora.type).toBe('time');
    expect(inputHora.value).toBe('14:30');
    expect(inputNumero.type).toBe('number');
    expect(inputNumero.getAttribute('step')).toBe('0.01');
  });

  it('la hora se guarda al cambiar (como ng-change de SAUL) y no otra vez al perder el foco', () => {
    const hora = { ...campoTexto(34, 'v_hora', 'Hora', ''), tipo: 'hora' };
    component.idVisita = 9;
    component.dataForm.set([categoriaRegistro([hora])]);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#campo-34') as HTMLInputElement;
    input.value = '14:30';
    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('blur'));

    expect(visitaApi.enviados).toEqual([{ codigo: 'v_hora', valor: '1/1/1970, 2:30:00 PM' }]);
  });

  it('no envía una imagen con extensión distinta de png, jpeg o jpg', async () => {
    const campo = campoImagen(30, 'v13_imagen_fachada', 'Foto fachada', null);
    const archivo = new File(['img'], 'fachada.gif', { type: 'image/gif' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [archivo] });

    component.idVisita = 9;
    await component.onArchivoSeleccionado(campo, { target: input } as unknown as Event);

    expect(visitaApi.imagenes).toBe(0);
    expect(component.mensajeError()).toContain('PNG, JPEG o JPG');
    expect(campo.valor).toBeNull();
  });

  it('no envía un archivo renombrado a .jpg que no es una imagen', async () => {
    const campo = campoImagen(30, 'v13_imagen_fachada', 'Foto fachada', null);
    const archivo = new File(['<?php echo 1; ?>'], 'fachada.jpg', { type: 'image/jpeg' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [archivo] });

    component.idVisita = 9;
    await component.onArchivoSeleccionado(campo, { target: input } as unknown as Event);

    expect(visitaApi.imagenes).toBe(0);
    expect(component.imagenes.archivoPendiente(campo.codigo)).toBeNull();
    expect(component.mensajeError()).toContain('no es una imagen válida');
  });

  it('conserva la imagen guardada al quitar una selección pendiente', async () => {
    const campo = {
      id: 30,
      codigo: 'v13_imagen_fachada',
      nombre: 'Foto fachada',
      tipo: 'imagen',
      label: null,
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura: false,
      valor: 'fachada-guardada.png',
    };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const archivo = new File([png], 'fachada.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [archivo] });

    component.idVisita = 9;
    await component.onArchivoSeleccionado(campo, { target: input } as unknown as Event);

    expect(component.imagenes.archivoPendiente(campo.codigo)).toBe(archivo);
    expect(component.imagenes.vistaPrevia(campo.codigo)).toContain('blob:');
    expect(campo.valor).toBe('fachada-guardada.png');

    component.imagenes.quitarSeleccion(campo.codigo);

    expect(component.imagenes.archivoPendiente(campo.codigo)).toBeNull();
    expect(campo.valor).toBe('fachada-guardada.png');
  });

  it('al guardar una imagen editada la muestra de una vez, sin volver a descargarla', async () => {
    const campo = {
      id: 32,
      codigo: 'v13_imagen_registro2',
      nombre: 'Imagen registro2',
      tipo: 'imagen',
      label: null,
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura: false,
      valor: 'original.png',
    };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const editada = new File([png], 'original-editada.png', { type: 'image/png' });
    const guardarOriginal = visitaApi.guardarImagen;
    const descargarOriginal = visitaApi.descargarDocumento;
    let descargas = 0;
    visitaApi.guardarImagen = () =>
      of({ success: true, msg: 'Almacenamiento Exitoso.', value: 'editada-servidor.png' });
    visitaApi.descargarDocumento = () => {
      descargas += 1;
      return of(new Blob(['img'], { type: 'image/png' }));
    };
    try {
      component.idVisita = 9;
      // El valor que devuelve saul3 se aplica al campo del formulario (actualizarPorAtributo).
      component.dataForm.set([categoriaRegistro([campo])]);
      await component.onImagenEditada(campo, editada);
      const vistaPrevia = component.imagenes.vistaPrevia(campo.codigo);

      expect(vistaPrevia).toBeNull();
      expect(campo.valor).toBe('editada-servidor.png');
      expect(component.imagenes.urlGuardada(campo)).toContain('blob:');
      expect(descargas).toBe(0);
    } finally {
      visitaApi.guardarImagen = guardarOriginal;
      visitaApi.descargarDocumento = descargarOriginal;
    }
  });

  it('si saul3 rechaza la imagen muestra el motivo, no un mensaje general', async () => {
    const campo = {
      id: 33,
      codigo: 'v13_imagen_registro3',
      nombre: 'Imagen registro3',
      tipo: 'imagen',
      label: null,
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura: false,
      valor: 'original.png',
    };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const imagen = new File([png], 'captura.png', { type: 'image/png' });
    const motivo = 'No se guardó el archivo: El nombre del archivo contiene más de una extensión.';
    const guardarOriginal = visitaApi.guardarImagen;
    visitaApi.guardarImagen = () =>
      throwError(() => new HttpErrorResponse({ status: 422, error: { success: false, msg: motivo } }));
    try {
      component.idVisita = 9;
      component.dataForm.set([categoriaRegistro([campo])]);
      await component.onImagenEditada(campo, imagen);

      expect(component.mensajeError()).toBe(motivo);
    } finally {
      visitaApi.guardarImagen = guardarOriginal;
    }
  });

  it('si el servidor no responde muestra un mensaje para reintentar', async () => {
    const campo = {
      id: 34,
      codigo: 'v13_imagen_registro4',
      nombre: 'Imagen registro4',
      tipo: 'imagen',
      label: null,
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura: false,
      valor: 'original.png',
    };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const guardarOriginal = visitaApi.guardarImagen;
    visitaApi.guardarImagen = () => throwError(() => new HttpErrorResponse({ status: 0 }));
    try {
      component.idVisita = 9;
      component.dataForm.set([categoriaRegistro([campo])]);
      await component.onImagenEditada(campo, new File([png], 'foto.png', { type: 'image/png' }));

      expect(component.mensajeError()).toBe(
        'No fue posible guardar el dato. No hay conexión con el servidor. Revise su conexión e intente de nuevo.',
      );
    } finally {
      visitaApi.guardarImagen = guardarOriginal;
    }
  });

  describe('eliminar la imagen guardada (reglas de los botones de estado)', () => {
    const campoConImagen = (soloLectura = false): VisitaCampo => ({
      id: 31,
      codigo: 'v13_imagen_registro1',
      nombre: 'Imagen registro1',
      tipo: 'imagen',
      label: null,
      dominio: null,
      opciones: null,
      descripcion: null,
      soloLectura,
      valor: 'foto-guardada.png',
    });

    /** Usuario 7 con los permisos dados y la visita en el estado dado (visitador 7 u otro). */
    const preparar = (estado: string, permisos: string[], idVisitador = 7): void => {
      TestBed.inject(PermisosService)['aplicarRespuesta']({ success: true, id: 7, permisos });
      component.visitaDetalle.set({
        idVisita: 9,
        idVisitador,
        estado: { codigo: estado, nombre: estado },
      } as VisitaDetalle);
      component.idVisita = 9;
    };

    it('el visitador asignado, en Pendiente por visita, confirma y saul3 vacía el campo', () => {
      preparar('pendientevisita', ['visita_gestionar']);
      const campo = campoConImagen();

      component.pedirEliminarImagen(campo);
      expect(component.imagenes.porEliminar()).toBe(campo);
      expect(visitaApi.imagenesEliminadas).toEqual([]);

      component.eliminarImagen();

      expect(visitaApi.imagenesEliminadas).toEqual([{ idVisita: 9, codigo: 'v13_imagen_registro1' }]);
      expect(campo.valor).toBeNull();
      expect(component.imagenes.porEliminar()).toBeNull();
      expect(component.imagenes.eliminando()).toBeNull();
    });

    it('el revisor puede en Pendiente por verificar', () => {
      preparar('pendienteverificar', ['visita_revisar'], 99);

      expect(component.puedeEliminarImagenes()).toBe(true);
    });

    it('nadie puede en firma ni con la visita emitida; tampoco otro usuario en gestión', () => {
      preparar('preaprobada', ['visita_gestionar', 'visita_revisar', 'visita_firmar']);
      expect(component.puedeEliminarImagenes()).toBe(false);

      preparar('emitido', ['visita_gestionar', 'visita_revisar', 'visita_firmar']);
      expect(component.puedeEliminarImagenes()).toBe(false);

      preparar('devuelto', ['visita_gestionar'], 99);
      expect(component.puedeEliminarImagenes()).toBe(false);

      const campo = campoConImagen();
      component.pedirEliminarImagen(campo);
      expect(component.imagenes.porEliminar()).toBeNull();
    });

    it('cancelar no envía nada', () => {
      preparar('pendientevisita', ['visita_gestionar']);
      const campo = campoConImagen();

      component.pedirEliminarImagen(campo);
      component.imagenes.porEliminar.set(null);
      component.eliminarImagen();

      expect(visitaApi.imagenesEliminadas).toEqual([]);
      expect(campo.valor).toBe('foto-guardada.png');
    });

    it('no ofrece eliminar en un campo de solo lectura ni sin imagen guardada', () => {
      preparar('pendientevisita', ['visita_gestionar']);

      component.pedirEliminarImagen(campoConImagen(true));
      expect(component.imagenes.porEliminar()).toBeNull();

      component.pedirEliminarImagen({ ...campoConImagen(), valor: null });
      expect(component.imagenes.porEliminar()).toBeNull();
    });

    it('si saul3 rechaza, conserva la imagen y muestra su mensaje', () => {
      preparar('pendientevisita', ['visita_gestionar']);
      const campo = campoConImagen();
      visitaApi.rechazaEliminarImagen = 'No se pueden eliminar imágenes de la visita en su estado actual.';

      component.pedirEliminarImagen(campo);
      component.eliminarImagen();

      expect(campo.valor).toBe('foto-guardada.png');
      expect(component.mensajeError()).toBe(
        'No se pueden eliminar imágenes de la visita en su estado actual.',
      );
    });
  });

  it('pone dos imágenes seguidas sin descripción en la misma fila', () => {
    component.idVisita = 9;
    component.dataForm.set([
      categoriaRegistro([campoImagen(1, 'p', 'Uno', null), campoImagen(2, 'q', 'Dos', null)]),
    ]);
    fixture.detectChanges();

    const filas = [...fixture.nativeElement.querySelectorAll('.gestion-registro')] as HTMLElement[];
    expect(filas).toHaveLength(1);
    expect(idsEnOrden(filas[0])).toEqual(['campo-1', 'campo-2']);
    expect(columna(filas[0], 'campo-1').classList.contains('order-md-1')).toBe(true);
    expect(columna(filas[0], 'campo-2').classList.contains('order-md-2')).toBe(true);
  });

  it('deja la descripción de la segunda imagen debajo de ella cuando la primera no tiene', () => {
    component.idVisita = 9;
    component.dataForm.set([
      categoriaRegistro([
        campoImagen(1, 'p', 'Sin nota', null),
        campoImagen(2, 'q', 'Con nota', null),
        campoTexto(3, 'r', 'Nota', 'texto'),
      ]),
    ]);
    fixture.detectChanges();

    const fila = fixture.nativeElement.querySelector('.gestion-registro') as HTMLElement;
    expect(idsEnOrden(fila)).toEqual(['campo-1', 'campo-2', 'campo-3']);
    const descripcion = columna(fila, 'campo-3');
    expect(descripcion.classList.contains('order-md-4')).toBe(true);
    expect(descripcion.classList.contains('offset-md-6')).toBe(true);
    expect(descripcion.classList.contains('col-md-6')).toBe(true);
    expect(fila.querySelector('.w-100.d-md-block')).toBeNull();
  });

  it('en una tabla de dos filas solo deja visibles los encabezados y los títulos de fila', () => {
    const celda = (id: number, nombre: string) => campoTexto(id, `t${id}`, nombre, '');
    const filaA = [celda(1, 'CESIÓN DE VÍAS'), celda(2, 'CESIÓN DE VÍAS')];
    const filaB = [celda(3, 'RED DE GAS'), celda(4, 'RED DE GAS')];
    component.idVisita = 9;
    component.dataForm.set([
      {
        ...categoriaRegistro([...filaA, ...filaB]),
        tabla: {
          encabezados: ['Ítem', 'Aprobado en planos', 'Verificado en obra'],
          tituloIndependiente: true,
          filas: [
            { titulo: 'CESIÓN DE VÍAS', celdas: filaA },
            { titulo: 'RED DE GAS', celdas: filaB },
          ],
        },
      },
    ]);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(
      [...raiz.querySelectorAll('.gestion-tabla thead th')].map((th) => th.textContent?.trim()),
    ).toEqual(['Ítem', 'Aprobado en planos', 'Verificado en obra']);
    expect(
      [...raiz.querySelectorAll('.gestion-tabla tbody th')].map((th) => th.textContent?.trim()),
    ).toEqual(['CESIÓN DE VÍAS', 'RED DE GAS']);
    const celdas = [...raiz.querySelectorAll('.gestion-tabla td')] as HTMLElement[];
    expect(celdas).toHaveLength(4);
    for (const td of celdas) {
      const visibles = [...td.querySelectorAll('label, p, span')].filter(
        (nodo) =>
          !nodo.classList.contains('campo-etiqueta--oculta') &&
          !nodo.classList.contains('gestion-celda__columna'),
      );
      expect(visibles).toEqual([]);
      expect(td.querySelector('.gestion-celda__columna')?.getAttribute('aria-hidden')).toBe('true');
    }
    expect(raiz.querySelector('label[for="campo-2"]')?.textContent).toContain(
      'CESIÓN DE VÍAS, Verificado en obra',
    );
  });

  it('no pinta la columna del título si ninguna fila lo trae', () => {
    const filaA = [campoTexto(1, 'a', '', ''), campoTexto(2, 'b', '', '')];
    component.idVisita = 9;
    component.dataForm.set([
      {
        ...categoriaRegistro(filaA),
        tabla: {
          encabezados: ['', 'Uno', 'Dos'],
          tituloIndependiente: true,
          filas: [{ titulo: '', celdas: filaA }],
        },
      },
    ]);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelectorAll('.gestion-tabla tbody th')).toHaveLength(0);
    expect(
      [...raiz.querySelectorAll('.gestion-tabla thead th')].map((th) => th.textContent?.trim()),
    ).toEqual(['Uno', 'Dos']);
  });

  it('no agrega columna de numeración "#" a una tabla ancha sin columna de título', () => {
    const encabezados = Array.from({ length: 10 }, (_, i) => `Columna ${i + 1}`);
    const tabla = tablaDePrueba(encabezados, false, ['1', '2', '3', '4', '5'], 10);
    pintarTabla(tabla);

    const raiz: HTMLElement = fixture.nativeElement;
    const contenedor = raiz.querySelector('.gestion-tabla__contenedor');
    expect(contenedor?.classList.contains('gestion-tabla__contenedor--compacta')).toBe(false);
    expect(raiz.querySelector('colgroup')).toBeNull();
    const encabezadosPintados = [...raiz.querySelectorAll('.gestion-tabla thead th')];
    expect(encabezadosPintados.map((th) => th.textContent?.trim())).toEqual(encabezados);
    expect(encabezadosPintados[0].className).toBe('');
    expect(raiz.querySelectorAll('.gestion-tabla tbody th')).toHaveLength(0);
    expect(raiz.querySelectorAll('.gestion-tabla tbody tr:first-child td')).toHaveLength(10);
    expect(tabla.encabezados).toEqual(encabezados);
    expect(component.etiquetaColumna(tabla, 0)).toBe('Columna 1');
    expect(component.etiquetaColumna(tabla, 9)).toBe('Columna 10');
    expect(raiz.querySelector('label[for="campo-1"]')?.textContent).toContain('1, Columna 1');
  });

  it('deja compacta una tabla de tres columnas con título de fila propio', () => {
    const tabla = tablaDePrueba(
      ['Ítem', 'Aprobado en planos', 'Verificado en obra'],
      true,
      ['CESIÓN DE VÍAS', 'RED DE GAS'],
      2,
    );
    pintarTabla(tabla);

    const raiz: HTMLElement = fixture.nativeElement;
    const contenedor = raiz.querySelector('.gestion-tabla__contenedor');
    expect(contenedor?.classList.contains('gestion-tabla__contenedor--compacta')).toBe(true);
    const encabezadosPintados = [...raiz.querySelectorAll('.gestion-tabla thead th')];
    expect(encabezadosPintados.map((th) => th.textContent?.trim())).toEqual([
      'Ítem',
      'Aprobado en planos',
      'Verificado en obra',
    ]);
    expect(encabezadosPintados[0].classList.contains('gestion-tabla__titulo')).toBe(true);
    const titulos = [...raiz.querySelectorAll('.gestion-tabla tbody th[scope="row"]')];
    expect(titulos.map((th) => th.textContent?.trim())).toEqual(['CESIÓN DE VÍAS', 'RED DE GAS']);
    expect(titulos.every((th) => th.classList.contains('gestion-tabla__titulo'))).toBe(true);
    expect(raiz.querySelector('.gestion-tabla__numero')).toBeNull();
    expect(component.etiquetaColumna(tabla, 0)).toBe('Aprobado en planos');
    expect(component.etiquetaColumna(tabla, 1)).toBe('Verificado en obra');
  });

  it('no numera filas cuando los títulos se repiten o vienen vacíos', () => {
    for (const titulos of [
      ['A', 'A', 'B'],
      ['1', '', '3'],
      [' Uno ', 'uno', 'Dos'],
    ]) {
      const tabla = tablaDePrueba(['Uno', 'Dos'], false, titulos, 2);
      pintarTabla(tabla);

      const raiz: HTMLElement = fixture.nativeElement;
      expect(
        [...raiz.querySelectorAll('.gestion-tabla thead th')].map((th) => th.textContent?.trim()),
      ).toEqual(['Uno', 'Dos']);
      expect(raiz.querySelectorAll('.gestion-tabla tbody th')).toHaveLength(0);
      expect(raiz.querySelector('.gestion-tabla__numero')).toBeNull();
      expect(component.etiquetaColumna(tabla, 0)).toBe('Uno');
      expect(component.etiquetaColumna(tabla, 1)).toBe('Dos');
    }
  });

  function tablaDePrueba(
    encabezados: string[],
    tituloIndependiente: boolean,
    titulos: string[],
    columnas: number,
  ) {
    let id = 0;
    return {
      encabezados,
      tituloIndependiente,
      filas: titulos.map((titulo) => ({
        titulo,
        celdas: Array.from({ length: columnas }, () => {
          id += 1;
          return campoTexto(id, `t${id}`, '', '');
        }),
      })),
    };
  }

  function pintarTabla(tabla: ReturnType<typeof tablaDePrueba>): void {
    component.idVisita = 9;
    component.dataForm.set([
      { ...categoriaRegistro(tabla.filas.flatMap((fila) => fila.celdas)), tabla },
    ]);
    fixture.detectChanges();
  }

  it('deja un registro impar al final en media fila, con su descripción bajo la imagen', () => {
    const campos = [
      campoImagen(1, 'a', 'Uno', null),
      campoTexto(2, 'b', 'Nota uno', ''),
      campoImagen(3, 'c', 'Dos', null),
      campoTexto(4, 'd', 'Nota dos', ''),
      campoImagen(5, 'e', 'Tres', null),
      campoTexto(6, 'f', 'Nota tres', ''),
    ];

    const filas = component.bloquesCampos(campos)[0].filas;

    expect(filas).toHaveLength(2);
    expect(filas[1].map((celda) => [celda.campo.id, celda.clase, celda.salto])).toEqual([
      [5, 'col-12 col-md-6 order-md-1', false],
      [6, 'col-12 col-md-6 order-md-3', true],
    ]);

    component.idVisita = 9;
    component.dataForm.set([categoriaRegistro(campos)]);
    fixture.detectChanges();
    const ultima = [
      ...fixture.nativeElement.querySelectorAll('.gestion-registro'),
    ][1] as HTMLElement;
    const salto = ultima.querySelector('.w-100.d-md-block');
    expect(salto?.classList.contains('order-md-2')).toBe(true);
    expect(columna(ultima, 'campo-6').className).not.toContain('col-md-12');
  });

  it('pone una fecha suelta en media fila y un texto largo a lo ancho con textarea que guarda al salir', () => {
    const fecha = { ...campoTexto(40, 'x1', 'Fecha', '2026-10-20'), tipo: 'fecha' };
    const observaciones = {
      ...campoTexto(41, 'x2', 'Observaciones', 'texto previo'),
      tipo: 'texto-largo',
    };
    const sinFila = {
      ...campoTexto(42, 'x3', 'Suelto', ''),
      tipo: 'select-one',
      opciones: ['Si', 'No'],
    };
    component.idVisita = 9;
    component.dataForm.set([categoriaRegistro([fecha, observaciones, sinFila])]);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    const columnaFecha = raiz.querySelector('#campo-40')?.closest('.gestion-campo') as HTMLElement;
    expect(columnaFecha.className).toContain('col-12');
    expect(columnaFecha.className).toContain('col-md-6');
    expect(
      (raiz.querySelector('#campo-42')?.closest('.gestion-campo') as HTMLElement).className,
    ).toContain('col-md-6');

    const cuadro = raiz.querySelector('#campo-41') as HTMLTextAreaElement;
    expect(cuadro.tagName).toBe('TEXTAREA');
    expect(cuadro.closest('app-textarea')).not.toBeNull();
    const columnaTexto = cuadro.closest('.gestion-campo') as HTMLElement;
    expect(columnaTexto.className).toContain('col-12');
    expect(columnaTexto.className).not.toContain('col-md-6');

    cuadro.value = 'línea 1\nlínea 2';
    cuadro.dispatchEvent(new Event('blur'));

    expect(visitaApi.enviados).toEqual([{ codigo: 'x2', valor: 'línea 1\nlínea 2' }]);
    expect(observaciones.valor).toBe('guardado-servidor');
  });

  it('renderiza un par de registro', () => {
    component.idVisita = 9;
    component.dataForm.set([
      categoriaRegistro([
        campoImagen(2, 'v13_imagen_registro1', 'FOTO No. 1', 'foto-1.png'),
        campoTexto(3, 'v13_descripcion_registro1', 'Descripción FOTO No. 1', 'norte'),
      ]),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.gestion-registro').length).toBe(1);
  });

  it('renderiza fachada y dos pares', () => {
    component.idVisita = 9;
    component.dataForm.set([
      categoriaRegistro([
        campoImagen(1, 'v13_imagen_fachada', 'Foto fachada', null),
        campoImagen(2, 'v13_imagen_registro1', 'FOTO No. 1', 'foto-1.png'),
        campoTexto(3, 'v13_descripcion_registro1', 'Descripción FOTO No. 1', 'norte'),
        campoImagen(4, 'v13_imagen_registro2', 'FOTO No. 2', 'foto-2.png'),
        campoTexto(5, 'v13_descripcion_registro2', 'Descripción FOTO No. 2', ''),
      ]),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.gestion-registro').length).toBe(2);
  });

  it('renderiza un registro suelto', () => {
    component.idVisita = 9;
    component.dataForm.set([
      categoriaRegistro([
        campoImagen(10, 'v13_imagen_registro5', 'FOTO No. 5', 'foto-5.png'),
        campoTexto(11, 'v13_descripcion_registro5', 'Descripción FOTO No. 5', ''),
      ]),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.w-100.d-none.d-md-block')).not.toBeNull();
  });

  it('renderiza dos filas de pares', () => {
    component.idVisita = 9;
    component.dataForm.set([
      categoriaRegistro([
        campoImagen(2, 'v13_imagen_registro1', 'FOTO No. 1', 'foto-1.png'),
        campoTexto(3, 'v13_descripcion_registro1', 'Descripción FOTO No. 1', 'norte'),
        campoImagen(4, 'v13_imagen_registro2', 'FOTO No. 2', null),
        campoTexto(5, 'v13_descripcion_registro2', 'Descripción FOTO No. 2', ''),
        campoImagen(6, 'v13_imagen_registro3', 'FOTO No. 3', null),
        campoTexto(7, 'v13_descripcion_registro3', 'Descripción FOTO No. 3', ''),
        campoImagen(8, 'v13_imagen_registro4', 'FOTO No. 4', 'foto-4.png'),
        campoTexto(9, 'v13_descripcion_registro4', 'Descripción FOTO No. 4', ''),
        campoImagen(10, 'v13_imagen_registro5', 'FOTO No. 5', null),
        campoTexto(11, 'v13_descripcion_registro5', 'Descripción FOTO No. 5', ''),
      ]),
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.gestion-registro').length).toBe(3);
  });

  it('alinea cada imagen con la columna de su descripción', () => {
    const fachada = campoImagen(1, 'v13_imagen_fachada', 'Foto fachada', null);
    const foto1 = campoImagen(2, 'v13_imagen_registro1', 'FOTO No. 1', 'foto-1.png');
    const desc1 = campoTexto(
      3,
      'v13_descripcion_registro1',
      'Descripción FOTO No. 1',
      'Fachada norte',
    );
    const foto2 = campoImagen(4, 'v13_imagen_registro2', 'FOTO No. 2', null);
    const desc2 = campoTexto(5, 'v13_descripcion_registro2', 'Descripción FOTO No. 2', '');
    const foto3 = campoImagen(6, 'v13_imagen_registro3', 'FOTO No. 3', null);
    const desc3 = campoTexto(7, 'v13_descripcion_registro3', 'Descripción FOTO No. 3', '');
    const nombreLargo =
      'plano-de-localizacion-con-un-nombre-extremadamente-largo-que-no-debe-desbordar.png';
    const foto4 = campoImagen(8, 'v13_imagen_registro4', 'FOTO No. 4', nombreLargo);
    const desc4 = campoTexto(9, 'v13_descripcion_registro4', 'Descripción FOTO No. 4', '');
    const foto5 = campoImagen(10, 'v13_imagen_registro5', 'FOTO No. 5', null);
    const desc5 = campoTexto(11, 'v13_descripcion_registro5', 'Descripción FOTO No. 5', '');

    component.idVisita = 9;
    component.dataForm.set([
      {
        id: 8,
        nombre: 'Registros fotográficos',
        posicion: 1,
        descripcion: null,
        creadoEn: null,
        actualizadoEn: null,
        campos: [fachada, foto1, desc1, foto2, desc2, foto3, desc3, foto4, desc4, foto5, desc5],
        tabla: null,
      },
    ]);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    const filas = [...raiz.querySelectorAll('.gestion-registro')];
    expect(filas).toHaveLength(3);
    expect(idsEnOrden(filas[0])).toEqual(['campo-1', 'campo-2', 'campo-3']);
    expect(idsEnOrden(filas[1])).toEqual(['campo-4', 'campo-5', 'campo-6', 'campo-7']);
    expect(idsEnOrden(filas[2])).toEqual(['campo-8', 'campo-9', 'campo-10', 'campo-11']);

    expect(columna(filas[0], 'campo-1').classList.contains('order-md-1')).toBe(true);
    expect(columna(filas[0], 'campo-2').classList.contains('order-md-2')).toBe(true);
    expect(columna(filas[0], 'campo-3').classList.contains('order-md-4')).toBe(true);
    expect(columna(filas[0], 'campo-3').classList.contains('offset-md-6')).toBe(true);
    expect(columna(filas[1], 'campo-4').classList.contains('order-md-1')).toBe(true);
    expect(columna(filas[1], 'campo-6').classList.contains('order-md-2')).toBe(true);
    expect(columna(filas[1], 'campo-5').classList.contains('order-md-3')).toBe(true);
    expect(columna(filas[1], 'campo-7').classList.contains('order-md-4')).toBe(true);
    expect(columna(filas[0], 'campo-2').className).toContain('col-md-6');
    expect(columna(filas[0], 'campo-3').className).toContain('col-md-6');

    const selector = raiz.querySelector('#campo-2') as HTMLInputElement;
    expect(selector.type).toBe('file');
    expect(raiz.querySelector('label[for="campo-2"]')?.textContent).toContain('FOTO No. 1');
    expect(
      columna(filas[0], 'campo-2')
        .querySelector('.gestion-archivo')
        ?.classList.contains('form-control'),
    ).toBe(true);
    expect(
      columna(filas[0], 'campo-2').querySelector('.gestion-archivo__nombre')?.textContent,
    ).toBe('foto-1.png');
    expect(columna(filas[0], 'campo-2').querySelector('img')?.getAttribute('src')).toContain(
      'foto-1.png',
    );
    expect(
      columna(filas[1], 'campo-4').querySelector('.gestion-archivo__nombre')?.textContent,
    ).toBe('Ningún archivo seleccionado');

    const archivo = new File(['img'], nombreLargo, { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [archivo] });
    component.onArchivoSeleccionado(foto4, { target: input } as unknown as Event);
    fixture.detectChanges();

    const grupoPendiente = columna(filas[2], 'campo-8');
    expect(grupoPendiente.querySelector('.gestion-archivo__nombre')?.textContent).toBe(nombreLargo);
    expect(grupoPendiente.querySelector('img')?.getAttribute('alt')).toContain(nombreLargo);
    expect(grupoPendiente.textContent).toContain('Quitar selección');
    expect(foto4.valor).toBe(nombreLargo);
  });
});

/** Ids de los campos de la fila, en orden. Se excluye el «Tomar foto» de las imágenes (`-camara`). */
function idsEnOrden(fila: Element): string[] {
  return [...fila.querySelectorAll('[id^="campo-"]:not([id$="-camara"])')].map(
    (elemento) => elemento.id,
  );
}

function columna(fila: Element, id: string): HTMLElement {
  const campo = fila.querySelector(`#${id}`)?.closest('.gestion-campo');
  if (!(campo instanceof HTMLElement)) {
    throw new Error(`No está la columna ${id}`);
  }
  return campo;
}

function categoriaRegistro(campos: VisitaCampo[]) {
  return {
    id: 8,
    nombre: 'Registros fotográficos',
    posicion: 1,
    descripcion: null,
    creadoEn: null,
    actualizadoEn: null,
    campos,
    tabla: null,
  };
}

function campoImagen(id: number, codigo: string, nombre: string, valor: string | null) {
  return {
    id,
    codigo,
    nombre,
    tipo: 'imagen',
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
  };
}

function campoTexto(id: number, codigo: string, nombre: string, valor: string) {
  return {
    id,
    codigo,
    nombre,
    tipo: 'texto-min',
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
    clase: 'col-md-6',
  };
}
