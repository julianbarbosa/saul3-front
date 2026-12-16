import { Component, HostBinding, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import {
  MenuChildItem,
  MenuConfig,
  MenuData,
  MenuModuleItem,
} from '../interfaces/menu.interface';
import { PermisosService } from '../services/permisos.service';
import menuData from './menu.json';

@Component({
  selector: 'app-menu',
  imports: [],
  templateUrl: './menu.html',
  styleUrl: './menu.css',
})
export class Menu {
  private readonly router = inject(Router);
  private readonly permisos = inject(PermisosService);

  readonly menuConfig: MenuConfig = (menuData as MenuData).menu;

  /** Barra lateral solo con iconos (mockup Gov.co). */
  readonly retraido = signal(false);

  @HostBinding('class.menu-host--retraido')
  get hostRetraido(): boolean {
    return this.retraido();
  }

  readonly modules = computed(() =>
    this.menuConfig.modules
      .filter((module) => this.mostrarPorPermiso(module.permissions))
      .map((module) => ({
        ...module,
        children: module.children.filter((child) => this.mostrarPorPermiso(child.permissions)),
      }))
      .filter((module) => module.children.length > 0),
  );

  private readonly rutaActual = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.normalizarRuta(this.router.url)),
      startWith(this.normalizarRuta(this.router.url)),
    ),
    { initialValue: this.normalizarRuta(this.router.url) },
  );

  private readonly seleccionActiva = computed(() => {
    const url = this.rutaActual();
    let mejor: { moduleId: string; childId: string; longitud: number } | null = null;

    for (const module of this.modules()) {
      for (const child of module.children) {
        if (!this.isNavigable(child.path)) {
          continue;
        }
        const itemUrl = this.normalizarRuta(this.urlDeItem(module, child));
        const coincide = url === itemUrl || url.startsWith(`${itemUrl}/`);
        if (!coincide) {
          continue;
        }
        if (!mejor || itemUrl.length > mejor.longitud) {
          mejor = { moduleId: module.id, childId: child.id, longitud: itemUrl.length };
        }
      }
    }

    return mejor;
  });

  /** Permite abrir otro acordeón sin navegar; se reinicia al cambiar de ruta. */
  private readonly moduloExpandidoManual = signal<string | null>(null);

  private readonly moduloExpandidoId = computed(() => {
    const manual = this.moduloExpandidoManual();
    if (manual !== null) {
      return manual;
    }
    return this.seleccionActiva()?.moduleId ?? null;
  });

  private mostrarPorPermiso(codigos: string[] | undefined): boolean {
    if (!codigos?.length) {
      return true;
    }
    return this.permisos.tieneAlguno(codigos);
  }

  isNavigable(path: string): boolean {
    return !path.includes(':');
  }

  /** Clases `bi bi-*` para ítems del menú definidos en `menu.json`. */
  iconoClase(icon?: string, predeterminado = 'grid'): string {
    const nombre = (icon?.replace(/^bi-/, '').trim() || predeterminado).trim();
    return `bi bi-${nombre}`;
  }

  esModuloExpandido(module: MenuModuleItem): boolean {
    return this.moduloExpandidoId() === module.id;
  }

  alternarRetraido(): void {
    this.retraido.update((valor) => !valor);
  }

  alternarModulo(module: MenuModuleItem): void {
    const abierto = this.moduloExpandidoId() === module.id;
    if (abierto) {
      if (this.seleccionActiva()?.moduleId === module.id) {
        return;
      }
      this.moduloExpandidoManual.set(null);
      return;
    }
    this.moduloExpandidoManual.set(module.id);
  }

  clickCabeceraModulo(module: MenuModuleItem): void {
    if (this.retraido()) {
      this.retraido.set(false);
      this.moduloExpandidoManual.set(module.id);
      return;
    }
    this.alternarModulo(module);
  }

  esModuloActivo(module: MenuModuleItem): boolean {
    return this.seleccionActiva()?.moduleId === module.id;
  }

  esHijoActivo(module: MenuModuleItem, child: MenuChildItem): boolean {
    const activo = this.seleccionActiva();
    return activo?.moduleId === module.id && activo?.childId === child.id;
  }

  navigateTo(module: MenuModuleItem, child: MenuChildItem): void {
    if (!this.isNavigable(child.path)) {
      return;
    }

    const url = this.urlDeItem(module, child);

    this.moduloExpandidoManual.set(null);
    sessionStorage.setItem('menuItemLabel', child.label);
    this.router.navigateByUrl(url);
  }

  private urlDeItem(module: MenuModuleItem, child: MenuChildItem): string {
    return [module.basePath ?? this.menuConfig.basePath, module.path, child.path]
      .join('/')
      .replace(/\/+/g, '/');
  }

  private normalizarRuta(url: string): string {
    const sinConsulta = url.split('?')[0]?.split('#')[0] ?? url;
    const sinBarraFinal = sinConsulta.replace(/\/+$/, '');
    return sinBarraFinal || '/';
  }
}
