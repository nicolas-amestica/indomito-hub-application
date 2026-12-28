import { InjectionToken } from '@angular/core';
import { qrDataUrl } from './qr-data-url';

/** Generador del QR. Se inyecta para poder sustituirlo en pruebas, donde jsdom no implementa canvas. */
export const QR_GENERATOR = new InjectionToken<(text: string) => Promise<string>>('QR_GENERATOR', {
  providedIn: 'root',
  factory: () => qrDataUrl,
});
