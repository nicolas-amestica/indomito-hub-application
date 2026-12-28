import { qrDataUrl } from './qr-data-url';

describe('qrDataUrl', () => {
  it('genera una imagen PNG con la librería real, sin exigir canvas', async () => {
    const url = await qrDataUrl('otpauth://totp/Indomito:a@b.cl?secret=GEZDGNBVGY3TQOJQ');
    expect(url.startsWith('data:image/png;base64,')).toBe(true);
    expect(url.length).toBeGreaterThan(200);
  });
});
