import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { InputOtp } from 'primeng/inputotp';
import { OtpPasteDirective } from './otp-paste.directive';

@Component({
  selector: 'app-otp-paste-host',
  imports: [FormsModule, InputOtp, OtpPasteDirective],
  template: `<p-inputotp
    [length]="6"
    [integerOnly]="true"
    [ngModel]="code()"
    (ngModelChange)="code.set($event ?? '')"
    [ngModelOptions]="{ standalone: true }"
    appOtpPaste
  />`,
})
class HostComponent {
  readonly code = signal('');
}

/** Dispara un paste con el texto indicado y devuelve si alguien lo canceló (PrimeNG o la directiva). */
function paste(fixture: ComponentFixture<HostComponent>, text: string): Event {
  const target = (fixture.nativeElement as HTMLElement).querySelector(
    'p-inputotp input',
  ) as HTMLElement;
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
  target.dispatchEvent(event);
  return event;
}

describe('OtpPasteDirective', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [HostComponent] });
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it.each([
    ['123 456', '123456'],
    ['123\u00a0456', '123456'],
    ['123-456', '123456'],
    ['123456', '123456'],
    [' 123 456\n', '123456'],
  ])('al pegar «%s» completa el código %s', (text, expected) => {
    paste(fixture, text);
    expect(fixture.componentInstance.code()).toBe(expected);
  });

  it.each(['12345', '1234567', 'abcdef', ''])(
    'ignora «%s» sin alterar lo ya escrito',
    async (text) => {
      paste(fixture, '654 321');
      expect(fixture.componentInstance.code()).toBe('654321');
      paste(fixture, text);
      expect(fixture.componentInstance.code()).toBe('654321');
    },
  );

  it('evita la inserción nativa del texto pegado', () => {
    expect(paste(fixture, '123 456').defaultPrevented).toBe(true);
  });

  it('deja de escuchar al destruirse', () => {
    const target = (fixture.nativeElement as HTMLElement).querySelector(
      'p-inputotp',
    ) as HTMLElement;
    fixture.destroy();
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => '111 111' } });
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
