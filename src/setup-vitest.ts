/**
 * Configuracion global del entorno de pruebas de Vitest.
 *
 * Se ejecuta una vez antes de cada archivo de test (ver `setupFiles` en
 * `angular.json`). Fija el minimo de iteraciones por defecto para los tests
 * de propiedad con `fast-check`, segun la estrategia de testing del diseño
 * de `program-form` (`numRuns: 100`).
 */
import fc from 'fast-check';

fc.configureGlobal({ numRuns: 100 });

/**
 * jsdom no implementa `ResizeObserver`, que usan los componentes de PrimeNG con indicador animado
 * (por ejemplo `p-tablist`). Un doble inerte basta: ningún test depende de las mediciones de tamaño.
 */
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}
