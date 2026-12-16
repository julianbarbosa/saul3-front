import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BandejaObjecionesService } from './bandeja-objeciones.service';

describe('BandejaObjecionesService', () => {
  let servicio: BandejaObjecionesService;
  let http: HttpTestingController;
  const url = `${environment.SAUL3_API_URL}/objeciones/gestion/bandeja`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(BandejaObjecionesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('consulta la página solicitada', async () => {
    const respuesta = firstValueFrom(
      servicio.listar({
        currentPage: 2,
        numPerPage: 30,
      }),
    );

    const peticion = http.expectOne(
      (request) =>
        request.url === url &&
        request.params.get('currentPage') === '2' &&
        request.params.get('numPerPage') === '30' &&
        request.params.keys().length === 2,
    );
    expect(peticion.request.method).toBe('GET');
    peticion.flush({
      success: true,
      data: [],
      totalItems: 0,
      currentPage: 2,
      numPerPage: 30,
      totalPages: 0,
    });

    expect((await respuesta).currentPage).toBe(2);
  });

  it('consulta el detalle con el identificador en la ruta del servicio', async () => {
    const respuesta = firstValueFrom(servicio.obtenerDetalle(139));
    const peticion = http.expectOne(`${environment.SAUL3_API_URL}/objeciones/gestion/139`);

    expect(peticion.request.method).toBe('GET');
    peticion.flush({
      success: true,
      data: {
        id: 139,
        fechaobjecion: '2026-12-13T19:36:53.000000Z',
        idcomparendo: 619936,
        numero_radicado_orfeo: '20264199800094362',
        imponermedida: null,
        argumentos: 'Solicito revisión del comparendo',
        telefono: '3001234567',
        email: 'prueba@correo.com',
        direccionnotifica: 'Calle 1 # 2-3 Cali',
        conciliacion: null,
        recursoapelacion: null,
        decision: null,
        idinspector: 7903,
        idestado: 151,
        created_at: '2026-12-13T19:36:53.000000Z',
        updated_at: '2026-12-13T19:36:53.000000Z',
        fecha_inicio_gestion: null,
        fecha_cierre_gestion: null,
        comparendo: {
          expediente: '76-001-6-2024-100667',
          fechacomparendo: '2026-12-14T01:17:31.000000Z',
          identificacioninfractor: '1004810625',
          nombreinfractor: 'JOEL DAVID',
          apellidoinfractor: 'ORELLANOS ORTEGA',
          direccion: 'Calle 13 A Carrera 9',
          inspeccion: 'INSPECCIÓN FRAYDAMIAN',
          barrio: 'EL CALVARIO',
          hechos: 'Hechos del comparendo',
          descargos: 'Descargos del infractor',
          estado: null,
        },
        estado: {
          nombre: 'Radicada',
          descripcion: 'Objeción recibida y pendiente de gestión.',
          codigo: 'objecion_radicada',
          tipo: 'abierto',
        },
        archivos: [],
        historial_estados: [],
      },
    });

    expect((await respuesta).data.idcomparendo).toBe(619936);
  });

  it('inicia la gestión mediante POST y devuelve el nuevo estado', async () => {
    const respuesta = firstValueFrom(servicio.iniciarGestion(139));
    const peticion = http.expectOne(
      `${environment.SAUL3_API_URL}/objeciones/gestion/139/iniciar-gestion`,
    );

    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({});
    peticion.flush({
      success: true,
      msg: 'La gestión de la objeción se inició correctamente.',
      data: {
        idObjecion: 139,
        estado: 'objecion_en_gestion',
        estado_nombre: 'En gestión',
        fecha_inicio_gestion: '2026-12-13 15:40:00',
      },
    });

    expect((await respuesta).data.estado_nombre).toBe('En gestión');
  });

  it('registra el análisis y lo envía en el cuerpo del POST', async () => {
    const respuesta = firstValueFrom(servicio.registrarAnalisis(139, 'Análisis del caso'));
    const peticion = http.expectOne(
      `${environment.SAUL3_API_URL}/objeciones/gestion/139/registrar-analisis`,
    );

    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ analisis: 'Análisis del caso' });
    peticion.flush({ success: true, msg: 'Análisis registrado correctamente.' });

    expect((await respuesta).success).toBe(true);
  });

  it('registra la decisión con los campos y valores del formulario', async () => {
    const respuesta = firstValueFrom(
      servicio.registrarDecision(139, {
        decision: 'Se declara procedente la objeción presentada por el ciudadano.',
        imponermedida: 0,
        conciliacion: null,
        recursoapelacion: null,
      }),
    );
    const peticion = http.expectOne(
      `${environment.SAUL3_API_URL}/objeciones/gestion/139/registrar-decision`,
    );

    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      decision: 'Se declara procedente la objeción presentada por el ciudadano.',
      imponermedida: 0,
      conciliacion: null,
      recursoapelacion: null,
    });
    peticion.flush({
      success: true,
      msg: 'La decisión de la objeción fue registrada correctamente.',
      data: {
        id: 139,
        idestado: 0,
        estado: 'Objeción decidida',
        decision: 'Se declara procedente la objeción presentada por el ciudadano.',
      },
    });

    expect((await respuesta).data.estado).toBe('Objeción decidida');
  });

  it('cierra la gestión y envía la observación en el POST', async () => {
    const observacion =
      'Se finaliza la gestión una vez registrada y comunicada la decisión correspondiente.';
    const respuesta = firstValueFrom(servicio.cerrarGestion(139, observacion));
    const peticion = http.expectOne(`${environment.SAUL3_API_URL}/objeciones/gestion/139/cerrar`);

    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ observacion });
    peticion.flush({
      success: true,
      msg: 'La gestión de la objeción fue cerrada correctamente.',
      data: {
        id: 139,
        idestado: 0,
        estado: 'Objeción finalizada',
        fecha_cierre_gestion: '2026-12-13 17:00:00',
      },
    });

    expect((await respuesta).data.estado).toBe('Objeción finalizada');
  });
});
