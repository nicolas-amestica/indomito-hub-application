/** Pasos de la pantalla de acceso. */
export type LoginView = 'credentials' | 'mfa' | 'mfa-setup' | 'recovery-codes';

/** Título y descripción de cada paso. */
export const LOGIN_VIEW_COPY: Readonly<Record<LoginView, { title: string; description: string }>> =
  {
    credentials: {
      title: 'Bienvenido a Indómito Hub',
      description: 'Ingresa con tu RUT o correo corporativo.',
    },
    mfa: {
      title: 'Verificación en dos pasos',
      description: 'Ingresa el código de 6 dígitos que muestra tu app autenticadora.',
    },
    'mfa-setup': {
      title: 'Activa la verificación en dos pasos',
      description:
        'Por seguridad, tu cuenta debe tener una app autenticadora antes de ingresar. Toma menos de un minuto.',
    },
    'recovery-codes': {
      title: 'Guarda tus códigos de recuperación',
      description: 'Los necesitarás si pierdes el acceso a tu app autenticadora.',
    },
  };
