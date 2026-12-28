import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { InputOtp } from 'primeng/inputotp';
import { MFA_CODE_LENGTH } from '../constants/mfa.constants';
import { normalizePastedCode } from '../fn/normalize-pasted-code';

/**
 * Hace que `p-inputotp` acepte el código tal como lo copian las apps autenticadoras.
 *
 * Google Authenticator copia «123 456» (con espacio, a veces espacio duro). El componente de PrimeNG con
 * `integerOnly` descarta en silencio todo texto que `Number()` no pueda leer, así que ese pegado se perdía.
 * La directiva intercepta el pegado en fase de captura, deja solo los dígitos y se los entrega al propio
 * componente: así PrimeNG sigue siendo quien actualiza sus campos y su modelo (`ngModel`), sin duplicar estado.
 * Un texto que no sea un código completo se ignora sin tocar lo que el usuario ya escribió.
 */
@Directive({ selector: 'p-inputotp[appOtpPaste]' })
export class OtpPasteDirective {
  private readonly otp = inject(InputOtp, { host: true });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const listener = (event: Event) => {
      const clipboard = (event as ClipboardEvent).clipboardData;
      if (!clipboard || this.otp.$disabled() || this.otp.readonly()) return;
      // Evita que el manejador propio de PrimeNG reciba el texto sin normalizar.
      event.preventDefault();
      event.stopPropagation();
      const code = normalizePastedCode(clipboard.getData('text'), MFA_CODE_LENGTH);
      if (code) this.otp.handleOnPaste(code, event);
    };
    host.addEventListener('paste', listener, true);
    inject(DestroyRef).onDestroy(() => host.removeEventListener('paste', listener, true));
  }
}
