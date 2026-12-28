type QrModule = typeof import('qrcode');

/**
 * Genera el QR en el navegador. La librería se carga bajo demanda para no sumarla al arranque, y el
 * secreto no sale del dispositivo. Fondo blanco fijo: un QR necesita contraste claro/oscuro en ambos temas.
 */
export async function qrDataUrl(text: string): Promise<string> {
  // `qrcode` es CommonJS: según el empaquetador la API llega en el módulo o bajo `default`.
  const loaded = (await import('qrcode')) as QrModule & { default?: QrModule };
  const { toDataURL } = loaded.default ?? loaded;
  return toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 224,
    color: { dark: '#000000', light: '#ffffff' },
  });
}
