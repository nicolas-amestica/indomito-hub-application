# Prueba de regresión MFA

Verifica de punta a punta el segundo factor (TOTP y passkeys): aviso sin factores, pestaña Seguridad, registro de llave, login con llave, con TOTP y con ambos, y el aspecto en claro/oscuro a 320 y 390 px.

```bash
npm run build:dev
npm run test:e2e:mfa
```

Usa DynamoDB Local (docker), el servidor Go real de `api-identity` (repo hermano, o `API_REPO`) y Chrome con un autenticador WebAuthn virtual. Las llamadas a `api.dev.girasindomito.cl` se redirigen al servidor local; no se toca AWS. Las capturas quedan en `/tmp/mfa-e2e-shots` (`E2E_OUT`).
