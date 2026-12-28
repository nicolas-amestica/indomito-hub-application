/** Lo que se necesita de `navigator` para describir el dispositivo. Se acota para poder probarlo sin un navegador. */
export interface DeviceSource {
  userAgent?: string;
  userAgentData?: { platform?: string; brands?: readonly { brand: string }[] };
}

const MAX_LENGTH = 40;

/** Marcas que `userAgentData` incluye como relleno y que no identifican al navegador. */
const GENERIC_BRANDS = /^(chromium|not.?a.?brand|not;a=brand)/iu;

function browserName(source: DeviceSource): string {
  const ua = source.userAgent ?? '';
  // El orden importa: Edge, Opera y los navegadores de iOS también dicen "Chrome" o "Safari".
  if (/Edg(e|A|iOS)?\//u.test(ua)) return 'Edge';
  if (/OPR\/|Opera/u.test(ua)) return 'Opera';
  if (/Firefox\/|FxiOS\//u.test(ua)) return 'Firefox';
  if (/SamsungBrowser\//u.test(ua)) return 'Samsung Internet';
  if (/CriOS\/|Chrome\//u.test(ua)) return 'Chrome';
  if (/Safari\//u.test(ua)) return 'Safari';
  const brand = source.userAgentData?.brands
    ?.map((b) => b.brand)
    .find((b) => !GENERIC_BRANDS.test(b));
  return brand ?? '';
}

function systemName(source: DeviceSource): string {
  const ua = source.userAgent ?? '';
  if (/iPhone/u.test(ua)) return 'iPhone';
  if (/iPad/u.test(ua)) return 'iPad';
  if (/Android/u.test(ua)) return 'Android';
  if (/CrOS/u.test(ua)) return 'ChromeOS';
  if (/Windows/u.test(ua)) return 'Windows';
  if (/Macintosh|Mac OS X/u.test(ua)) return 'macOS';
  if (/Linux/u.test(ua)) return 'Linux';
  return source.userAgentData?.platform ?? '';
}

/**
 * Sugiere un nombre para la llave a partir del navegador y el sistema actuales, por ejemplo «Chrome en macOS».
 * El navegador no expone el nombre que el usuario le dio a su equipo, así que esto es una sugerencia editable:
 * si la llave se crea en otro dispositivo (por ejemplo, escaneando un QR con el teléfono) no la describe.
 * Devuelve cadena vacía si no puede identificar nada, para que el servidor use su nombre por defecto.
 */
export function describeDevice(source: DeviceSource | null | undefined): string {
  if (!source) return '';
  const browser = browserName(source);
  const system = systemName(source);
  const name = browser && system ? `${browser} en ${system}` : browser || system;
  return name.slice(0, MAX_LENGTH);
}
