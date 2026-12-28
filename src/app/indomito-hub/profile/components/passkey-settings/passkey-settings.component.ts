import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { ProgressSpinner } from 'primeng/progressspinner';
import { describeDevice } from '../../../../shared/mfa/fn/describe-device';
import { DEVICE_SOURCE } from '../../../../shared/mfa/services/device-source.token';
import { AccountPasskeyStore } from '../../stores/account-passkey.store';

/** Sección "Llaves de acceso" de Configuración: ver, agregar y eliminar las llaves de la cuenta. */
@Component({
  selector: 'app-passkey-settings',
  imports: [DatePipe, FormsModule, ButtonDirective, InputText, Message, ProgressSpinner],
  providers: [AccountPasskeyStore],
  templateUrl: './passkey-settings.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasskeySettingsComponent implements OnInit {
  protected readonly store = inject(AccountPasskeyStore);
  private readonly device = inject(DEVICE_SOURCE);
  protected readonly name = signal('');
  protected readonly password = signal('');
  protected readonly canSubmit = computed(
    () => !this.store.submitting() && this.password().length > 0,
  );

  ngOnInit(): void {
    void this.store.load();
  }

  protected openAdd(): void {
    this.reset();
    // Sugerencia editable según el navegador y el sistema actuales; el usuario puede cambiarla o borrarla.
    this.name.set(describeDevice(this.device));
    this.store.openAdd();
  }

  protected openRemove(id: string): void {
    const passkey = this.store.passkeys().find((candidate) => candidate.id === id);
    if (!passkey) return;
    this.reset();
    this.store.openRemove(passkey);
  }

  protected back(): void {
    this.reset();
    this.store.backToList();
  }

  protected register(): void {
    if (!this.canSubmit()) return;
    const { name, password } = { name: this.name().trim(), password: this.password() };
    void this.store.register(name, password).then(() => {
      if (this.store.view() === 'list') this.reset();
    });
  }

  protected remove(): void {
    if (!this.canSubmit()) return;
    void this.store.remove(this.password()).then(() => {
      if (this.store.view() === 'list') this.reset();
    });
  }

  private reset(): void {
    this.name.set('');
    this.password.set('');
  }
}
