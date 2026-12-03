import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import type { Favorite } from '../../interfaces/favorite.interface';
import { FavoritesPanelComponent } from './favorites-panel.component';

describe('FavoritesPanelComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideNoopAnimations()] });
  });

  it('muestra el estado vacío y permite cerrar desde la capa móvil', async () => {
    const fixture = createFixture([]);
    await fixture.whenStable();
    const host = document.body;

    expect(host.textContent).toContain('No hay cotizaciones para mostrar.');
    host.querySelector<HTMLButtonElement>('[aria-label="Cerrar panel de cotizaciones"]')?.click();
    await fixture.whenStable();

    expect(fixture.componentInstance.visible()).toBe(false);
  });

  it('expone seleccionar, visualizar y confirmar antes de eliminar', async () => {
    const item = favorite();
    const summary = { ...item, schedule: item.content.schedule };
    const fixture = createFixture([item]);
    const selected = vi.fn();
    const previewRequested = vi.fn();
    const deleted = vi.fn();
    fixture.componentInstance.favoriteSelected.subscribe(selected);
    fixture.componentInstance.favoritePreviewRequested.subscribe(previewRequested);
    fixture.componentInstance.favoriteDeleted.subscribe(deleted);
    await fixture.whenStable();
    const host = document.body;

    buttonWithLabel(host, 'Seleccionar Brasil pedagógico').click();
    buttonWithLabel(host, 'Visualizar cotización').click();
    await fixture.whenStable();
    expect(selected).toHaveBeenCalledWith(summary);
    expect(previewRequested).toHaveBeenCalledWith(summary);
    fixture.componentRef.setInput('previewFavorite', item);
    await fixture.whenStable();
    expect(host.textContent).toContain('30 totales');

    buttonWithLabel(host, 'Eliminar cotización').click();
    await fixture.whenStable();
    expect(deleted).not.toHaveBeenCalled();
    const deleteButtons = [...host.querySelectorAll<HTMLButtonElement>('button')].filter(
      (button) => button.textContent?.trim() === 'Eliminar',
    );
    deleteButtons.at(-1)?.click();
    await fixture.whenStable();
    expect(deleted).toHaveBeenCalledWith(summary);
  });

  it('muestra completo un nombre largo y las cantidades en una tarjeta compacta', async () => {
    const item = { ...favorite(), creatorEmail: 'equipo@example.com' };
    item.name =
      'PLAN BASE PUCON, BARILOCHE VALDIVIA (3X2) - ÑUBLE, BIOBIO, ARAUCANIA, LOS RIOS Y LOS LAGOS';
    const fixture = createFixture([item]);
    await fixture.whenStable();
    const host = document.body;

    expect(host.textContent).toContain(item.name);
    expect(host.querySelector('p-tag.p-tag-info')?.textContent).toContain(item.creatorEmail);
    expect(host.querySelector<HTMLInputElement>('#favorite-search')?.placeholder).toBe(
      'Buscar cotización por nombre o correo',
    );
    expect(document.activeElement?.id).not.toBe('favorite-search');
    expect(host.textContent).toContain('7 días');
    expect(host.textContent).toContain('6 noches');
    expect(host.textContent).toContain('30 pasajeros');
    expect(host.textContent).toContain('2 liberados');
    expect(host.querySelector('.truncate')).toBeNull();
    const selectable = buttonWithLabel(host, `Seleccionar ${item.name}`);
    expect(selectable.classList).toContain('cursor-pointer');
    expect(selectable.classList).toContain('touch-manipulation');
    expect(selectable.closest('li')?.classList).toContain('grid');
    expect(selectable.closest('li')?.classList).toContain('grid-cols-[minmax(0,1fr)_auto]');
    expect(selectable.closest('li')?.classList).toContain('border-line/75');
    expect(selectable.closest('li')?.classList).toContain('dark:border-line/55');
  });

  it('deshabilita solo el detalle solicitado y sustituye el icono al actualizar', async () => {
    const first = favorite();
    const fixture = createFixture([first, { ...first, id: 'favorite-2', name: 'Brasil 2028' }]);
    fixture.componentRef.setInput('loadingDetailId', first.id);
    await fixture.whenStable();
    fixture.componentRef.setInput('deletingId', 'favorite-2');
    await fixture.whenStable();
    const host = document.body;
    const detailButtons = host.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Visualizar cotización"]',
    );
    expect([...detailButtons].map(({ disabled }) => disabled)).toEqual([true, false]);

    expect(detailButtons[0].querySelector('i.animate-spin')).not.toBeNull();
    const deleteButtons = host.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Eliminar cotización"]',
    );
    expect(deleteButtons[0].querySelector('i.animate-spin')).toBeNull();
    expect(deleteButtons[1].querySelector('i.animate-spin')).not.toBeNull();

    const refresh = buttonWithLabel(host, 'Actualizar cotizaciones');
    expect(refresh.querySelector('i')).not.toBeNull();
    fixture.componentRef.setInput('loading', true);
    await fixture.whenStable();
    expect(refresh.querySelector('i.animate-spin')).not.toBeNull();
    expect(refresh.querySelectorAll('i')).toHaveLength(1);
    fixture.componentRef.setInput('loading', false);
    await fixture.whenStable();
    expect(refresh.querySelector('i')).not.toBeNull();
    expect(refresh.querySelector('i.animate-spin')).toBeNull();
  });

  it('solicita un nombre no vacío antes de guardar', async () => {
    const fixture = createFixture([]);
    const submitted = vi.fn();
    fixture.componentInstance.saveSubmitted.subscribe(submitted);
    fixture.componentRef.setInput('saveDialogVisible', true);
    await fixture.whenStable();
    const host = document.body;

    expect(buttonNamed(host, 'Guardar').disabled).toBe(true);
    const input = host.querySelector<HTMLInputElement>('#favorite-name')!;
    input.value = 'Mi programa';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    buttonNamed(host, 'Guardar').click();

    expect(submitted).toHaveBeenCalledWith('Mi programa');
  });
});

function createFixture(favorites: Favorite[]) {
  const fixture = TestBed.createComponent(FavoritesPanelComponent);
  fixture.componentRef.setInput('scope', 'cotizacion');
  fixture.componentRef.setInput(
    'favorites',
    favorites.map((item) => ({ ...item, schedule: item.content.schedule })),
  );
  fixture.componentRef.setInput('visible', true);
  return fixture;
}

function favorite(): Favorite {
  return {
    id: 'favorite-1',
    name: 'Brasil pedagógico',
    scope: 'cotizacion',
    content: {
      generals: {
        name: 'Brasil 2027',
        description: null,
        plan: { id: 'study', display: 'Gira de estudio' },
        season: { id: '2027', display: '2027' },
        destination: { id: 'BRX', display: 'Brasil' },
        departureCity: 'Santiago',
      },
      schedule: {
        totalDays: 7,
        totalNights: 6,
        totalPassengers: 30,
        freePassengers: 2,
      },
      pricing: {
        usdIncreaseCLP: 50,
        brlIncreaseCLP: 10,
        utilityRate: 20,
        rechargeRate: 5,
      },
      crews: [],
      services: [],
    },
    createdAt: '2026-09-14T12:00:00Z',
    updatedAt: '2026-09-14T12:00:00Z',
  };
}

function buttonNamed(host: HTMLElement, text: string): HTMLButtonElement {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent?.trim() === text,
  )!;
}

function buttonWithLabel(host: HTMLElement, label: string): HTMLButtonElement {
  return host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
}
