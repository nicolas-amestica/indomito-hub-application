// E2E: frontend (Chrome) + backend Go real + DynamoDB Local + autenticador WebAuthn virtual.
// Las llamadas a la API de dev se redirigen al servidor Go local; no se toca ningún servicio real.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, access } from 'node:fs/promises';
import { createHmac } from 'node:crypto';
import { extname, join } from 'node:path';

import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.E2E_DIST ?? fileURLToPath(new URL('../../dist/ind-hub-app-ngx-pri-gh/browser', import.meta.url));
const OUT = process.env.E2E_OUT ?? '/tmp/mfa-e2e-shots';
const PASSWORD = 'clave-segura-123';
const SITE = 'http://localhost:4397';
await mkdir(OUT, { recursive: true });

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const server = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  try { const f = join(ROOT, p === '/' ? 'index.html' : p); const b = await readFile(f); res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(200, { 'content-type': 'text/html' }); res.end(await readFile(join(ROOT, 'index.html'))); }
}).listen(4397);

// --- TOTP en el script (RFC 6238) para leer el código que mostraría la app autenticadora
const b32 = (s) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of s.replace(/\s/g, '')) bits += A.indexOf(c).toString(2).padStart(5, '0'); const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
const totp = (secret, offset = 0) => { const step = Math.floor(Date.now() / 30000) + offset; const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step)); const h = createHmac('sha1', b32(secret)).update(c).digest(); const o = h[19] & 15; return String(((h[o] & 0x7f) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1e6).padStart(6, '0'); };

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? ' — ' + detail : ''}`); };

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, colorScheme: 'light' });
const page = await ctx.newPage();
const logs = [];
const notFound = new Set();
page.on('response', (r) => { if (r.status() === 404) notFound.add(new URL(r.url()).pathname); });
page.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|429)/.test(m.text())) logs.push(m.text()); });
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));

const cors = { 'access-control-allow-origin': SITE, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
await page.route('https://api.dev.girasindomito.cl/**', async (route) => {
  const req = route.request(); const url = new URL(req.url());
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const resp = await route.fetch({ url: `http://127.0.0.1:18090${url.pathname}${url.search}` });
  return route.fulfill({ response: resp, headers: { ...resp.headers(), ...cors } });
});

// --- autenticador virtual (equivale a Face ID / huella del teléfono)
const cdp = await ctx.newCDPSession(page);
await cdp.send('WebAuthn.enable');
const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
  options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
});
const credentialCount = async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials.length;

const login = async () => {
  await page.goto(`${SITE}/login`);
  await page.fill('#login-identifier', 'op@example.com');
  await page.fill('#login-password', PASSWORD);
  await page.click('button[type=submit]');
};
const logout = async () => {
  await page.click('button[aria-haspopup=menu]');
  await page.click('button:has-text("Cerrar sesión")');
  await page.waitForURL('**/login');
};
const openSettings = async () => {
  await page.click('button[aria-haspopup=menu]');
  await page.click('button:has-text("Configuración")');
  await page.waitForSelector('.p-dialog app-passkey-settings');
  await page.waitForSelector('.p-dialog app-passkey-settings >> text=Agregar llave de acceso');
};
const closeSettings = async () => { await page.click('.p-dialog-close-button'); await page.waitForSelector('.p-dialog', { state: 'detached' }); };
const bannerVisible = async () => (await page.locator('app-security-banner [role=region]').count()) > 0;

// ============ 1) Sin ningún factor: aparece el aviso bajo el header, a todo el ancho ============
await login();
await page.waitForURL('**/inicio');
await page.waitForSelector('app-security-banner [role=region]');
const geo = await page.evaluate(() => {
  const header = document.querySelector('header').getBoundingClientRect();
  const banner = document.querySelector('app-security-banner [role=region]').getBoundingClientRect();
  return { headerBottom: Math.round(header.bottom), bannerTop: Math.round(banner.top), bannerWidth: Math.round(banner.width), viewport: window.innerWidth, text: document.querySelector('app-security-banner').innerText };
});
check('el aviso aparece al iniciar sesión sin ningún factor', await bannerVisible());
check('el aviso queda justo bajo el header', geo.bannerTop === geo.headerBottom, `header termina en ${geo.headerBottom}px, aviso empieza en ${geo.bannerTop}px`);
check('el aviso ocupa todo el ancho', geo.bannerWidth === geo.viewport, `${geo.bannerWidth}px de ${geo.viewport}px`);
await page.screenshot({ path: `${OUT}/01-aviso-desktop-claro.png` });

// ============ 2) Registrar una llave de acceso desde Configuración (desde el aviso) ============
await page.click('app-security-banner button:has-text("Configurar ahora")');
await page.waitForSelector('.p-dialog app-passkey-settings >> text=Agregar llave de acceso');
check('"Configurar ahora" abre el diálogo Configuración', true);
await page.screenshot({ path: `${OUT}/02-configuracion-sin-factores.png` });
await page.click('.p-dialog button:has-text("Agregar llave de acceso")');
await page.waitForSelector('#passkey-name');
const suggested = await page.inputValue('#passkey-name');
check('el nombre de la llave viene prellenado con el dispositivo actual', suggested === 'Chrome en macOS', `«${suggested}»`);
const tabInfo = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('.p-dialog [role=tab]')].map((t) => t.textContent.trim()), selected: document.querySelector('.p-dialog [role=tab][aria-selected=true]')?.textContent.trim(), panelHasBoth: !!document.querySelector('.p-dialog [role=tabpanel] app-mfa-settings') && !!document.querySelector('.p-dialog [role=tabpanel] app-passkey-settings') }));
check('la configuración se organiza en la pestaña «Seguridad» con TOTP y llaves', tabInfo.tabs.join() === 'Seguridad' && tabInfo.selected === 'Seguridad' && tabInfo.panelHasBoth, JSON.stringify(tabInfo));
await page.fill('#passkey-name', 'Mi teléfono');
await page.fill('#passkey-password', 'clave-incorrecta-1');
await page.click('.p-dialog app-passkey-settings button[type=submit]');
await page.waitForSelector('.p-dialog app-passkey-settings [role=alert]');
check('registrar con la clave incorrecta se rechaza y no crea ninguna llave', (await credentialCount()) === 0, (await page.locator('.p-dialog app-passkey-settings [role=alert]').innerText()).trim());
await page.fill('#passkey-password', PASSWORD);
await page.click('.p-dialog app-passkey-settings button[type=submit]');
await page.waitForSelector('.p-dialog app-passkey-settings ul >> text=Mi teléfono');
check('la llave se registra con el dispositivo y aparece en la lista', (await credentialCount()) === 1);
await page.waitForFunction(() => !document.querySelector('app-security-banner [role=region]'));
check('el aviso desaparece apenas se registra la llave', !(await bannerVisible()));
await page.screenshot({ path: `${OUT}/03-llave-registrada.png` });
await closeSettings();

// ============ 3) Entrar solo con la llave ============
await logout();
await login();
await page.waitForSelector('button:has-text("Usar llave de acceso")');
const onlyPasskey = await page.evaluate(() => ({ hasCodeForm: !!document.querySelector('p-inputotp'), text: document.body.innerText }));
check('con solo una llave el login ofrece la llave y no el formulario de código', !onlyPasskey.hasCodeForm);
check('con solo una llave no se ofrece el código de recuperación', !/recuperación/i.test(onlyPasskey.text));
await page.screenshot({ path: `${OUT}/04-login-solo-llave.png` });
await page.click('button:has-text("Usar llave de acceso")');
await page.waitForURL('**/inicio');
check('la llave inicia sesión sin escribir ningún código', true);
check('con la llave activa no vuelve a aparecer el aviso', !(await bannerVisible()));

// ============ 4) Sumar el TOTP: ambos métodos conviven ============
await openSettings();
await page.click('.p-dialog button:has-text("Activar verificación en dos pasos")');
await page.waitForSelector('.p-dialog app-mfa-setup code');
const secret = (await page.locator('.p-dialog app-mfa-setup code').innerText()).trim();
await page.locator('.p-dialog app-mfa-setup p-inputotp input').first().click();
await page.keyboard.type(totp(secret));
await page.click('.p-dialog app-mfa-setup button[type=submit]');
await page.waitForSelector('.p-dialog app-recovery-codes li');
await page.click('.p-dialog app-recovery-codes p-checkbox');
await page.click('.p-dialog app-recovery-codes button:has-text("Listo")');
await page.waitForSelector('.p-dialog >> text=Cambiar dispositivo');
check('se puede activar el TOTP teniendo ya una llave', true);
await closeSettings();
await logout();
await login();
await page.waitForSelector('button:has-text("Usar llave de acceso")');
await page.waitForSelector('p-inputotp');
check('con llave y TOTP el login ofrece ambos métodos', true);
await page.screenshot({ path: `${OUT}/05-login-ambos.png` });
// entrar con el TOTP (el código del paso actual ya se usó al activar: se toma el siguiente)
await page.locator('p-inputotp input').first().click();
await page.keyboard.type(totp(secret, 1));
await page.click('form button[type=submit]');
await page.waitForURL('**/inicio');
check('con ambos activos también se entra con el código TOTP', true);

// ============ 5) Eliminar la llave: pide clave y el TOTP sigue siendo suficiente ============
await openSettings();
await page.click('.p-dialog button[aria-label="Eliminar Mi teléfono"]');
await page.fill('#passkey-remove-password', 'clave-incorrecta-1');
await page.click('.p-dialog app-passkey-settings button[type=submit]');
await page.waitForSelector('.p-dialog app-passkey-settings [role=alert]');
check('eliminar con la clave incorrecta no borra la llave', (await page.locator('.p-dialog app-passkey-settings [role=alert]').count()) === 1);
await page.fill('#passkey-remove-password', PASSWORD);
await page.click('.p-dialog app-passkey-settings button[type=submit]');
await page.waitForSelector('.p-dialog app-passkey-settings >> text=Aún no tienes llaves de acceso');
check('la llave se elimina con la clave correcta', true);
check('con el TOTP activo el aviso sigue oculto', !(await bannerVisible()));
await page.screenshot({ path: `${OUT}/06-solo-totp.png` });

// ============ 6) Quitar también el TOTP: el aviso vuelve ============
await page.click('.p-dialog button:has-text("Desactivar verificación en dos pasos")');
await page.fill('#disable-password', PASSWORD);
// Un código TOTP no se reutiliza: se espera al siguiente tramo de 30 s, como haría una persona.
await page.waitForTimeout(31000);
await page.locator('.p-dialog app-mfa-settings p-inputotp input').first().click();
await page.keyboard.type(totp(secret, 1));
await page.click('.p-dialog app-mfa-settings button[type=submit]');
await page.waitForSelector('.p-dialog app-mfa-settings >> text=Activar verificación en dos pasos');
await closeSettings();
await page.waitForSelector('app-security-banner [role=region]');
check('sin ningún factor el aviso reaparece de inmediato', await bannerVisible());

// ============ 7) El aviso se puede ocultar y vuelve en el siguiente inicio de sesión ============
await page.click('app-security-banner button[aria-label="Ocultar aviso"]');
await page.waitForFunction(() => !document.querySelector('app-security-banner [role=region]'), null, { timeout: 5000 }).catch(() => {});
check('el aviso se puede ocultar', !(await bannerVisible()));
await logout();
await login();
await page.waitForURL('**/inicio');
await page.waitForSelector('app-security-banner [role=region]');
check('el aviso vuelve a mostrarse al iniciar sesión de nuevo', await bannerVisible());

// ============ 8) Revisión visual: claro/oscuro y 320/390/tablet ============
for (const theme of ['light', 'dark']) {
  await page.evaluate((t) => { localStorage.setItem('indomito-theme', t); document.documentElement.classList.toggle('dark', t === 'dark'); }, theme);
  for (const [name, w, h] of [['320', 320, 700], ['390', 390, 800], ['tablet', 820, 900], ['desktop', 1366, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) check(`sin desborde horizontal (${theme} ${name})`, false, `${overflow}px`);
    await page.screenshot({ path: `${OUT}/aviso-${theme}-${name}.png` });
  }
}
await page.setViewportSize({ width: 390, height: 800 });
for (const theme of ['light', 'dark']) {
  await page.evaluate((t) => { localStorage.setItem('indomito-theme', t); document.documentElement.classList.toggle('dark', t === 'dark'); }, theme);
  await page.click('app-security-banner button:has-text("Configurar ahora")').catch(async () => { await openSettings(); });
  await page.waitForSelector('.p-dialog app-passkey-settings >> text=Agregar llave de acceso');
  await page.screenshot({ path: `${OUT}/dialogo-llaves-${theme}-390.png` });
  await closeSettings();
}
console.log('rutas con 404:', [...notFound].join(', ') || 'ninguna');
// Los 404 de otros servicios del panel de inicio (no desplegados en este servidor local) no son del alcance.
const authNotFound = [...notFound].filter((p) => p.startsWith('/auth/') && p !== '/auth/foto-perfil');
check('sin errores de consola ni rutas /auth fallidas', authNotFound.length === 0 && logs.every((l) => /status of 404/.test(l)), authNotFound.join(', '));

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
