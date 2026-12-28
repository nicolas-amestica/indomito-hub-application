import { describeDevice } from './describe-device';

const ua = {
  chromeMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  firefoxWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
  edgeWin:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  safariIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  chromeIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1',
  operaLinux:
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0',
  chromeOs:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
};

describe('describeDevice', () => {
  it.each([
    [ua.chromeMac, 'Chrome en macOS'],
    [ua.safariMac, 'Safari en macOS'],
    [ua.firefoxWin, 'Firefox en Windows'],
    [ua.edgeWin, 'Edge en Windows'],
    [ua.chromeAndroid, 'Chrome en Android'],
    [ua.safariIphone, 'Safari en iPhone'],
    [ua.chromeIphone, 'Chrome en iPhone'],
    [ua.operaLinux, 'Opera en Linux'],
    [ua.chromeOs, 'Chrome en ChromeOS'],
  ])('reconoce %#', (userAgent, expected) => {
    expect(describeDevice({ userAgent })).toBe(expected);
  });

  it('usa la plataforma y la marca de userAgentData cuando el user agent no alcanza', () => {
    expect(
      describeDevice({
        userAgent: '',
        userAgentData: {
          platform: 'macOS',
          brands: [{ brand: 'Not A;Brand' }, { brand: 'Chromium' }, { brand: 'Brave' }],
        },
      }),
    ).toBe('Brave en macOS');
  });

  it('con un solo dato devuelve solo ese', () => {
    expect(describeDevice({ userAgent: 'curl/8.0' })).toBe('');
    expect(describeDevice({ userAgentData: { platform: 'Windows' } })).toBe('Windows');
  });

  it.each([[null], [undefined], [{}], [{ userAgent: '' }]])(
    'devuelve cadena vacía si no puede identificar nada (%j)',
    (source) => {
      expect(describeDevice(source)).toBe('');
    },
  );

  it('nunca supera el máximo que acepta el servidor', () => {
    const long = { userAgentData: { platform: 'x'.repeat(100) } };
    expect(describeDevice(long).length).toBeLessThanOrEqual(40);
  });
});
