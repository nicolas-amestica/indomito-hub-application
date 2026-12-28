import { DOCUMENT } from '@angular/common';
import { inject, InjectionToken } from '@angular/core';
import type { DeviceSource } from '../fn/describe-device';

/** Navegador actual desde el que se describe el dispositivo. Se inyecta para poder sustituirlo en pruebas. */
export const DEVICE_SOURCE = new InjectionToken<DeviceSource | null>('DEVICE_SOURCE', {
  providedIn: 'root',
  factory: () => inject(DOCUMENT).defaultView?.navigator ?? null,
});
