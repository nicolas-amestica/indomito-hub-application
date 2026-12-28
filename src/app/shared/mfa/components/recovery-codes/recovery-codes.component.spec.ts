import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { RecoveryCodesComponent } from './recovery-codes.component';

describe('RecoveryCodesComponent', () => {
  let fixture: ComponentFixture<RecoveryCodesComponent>;
  const acknowledged = vi.fn();

  beforeEach(() => {
    acknowledged.mockClear();
    TestBed.configureTestingModule({
      imports: [RecoveryCodesComponent],
      providers: [MessageService],
    });
    fixture = TestBed.createComponent(RecoveryCodesComponent);
    fixture.componentRef.setInput('codes', ['AAAA-BBBB-CCCC', 'DDDD-EEEE-FFFF']);
    fixture.componentInstance.acknowledged.subscribe(acknowledged);
    fixture.detectChanges();
  });

  it('lista cada código', () => {
    const items = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('li'),
      (item) => item.textContent?.trim(),
    );
    expect(items).toEqual(['AAAA-BBBB-CCCC', 'DDDD-EEEE-FFFF']);
  });

  it('no deja continuar hasta confirmar que los guardó', () => {
    const state = fixture.componentInstance as unknown as {
      saved: { set(value: boolean): void };
      continue(): void;
    };
    state.continue();
    expect(acknowledged).not.toHaveBeenCalled();

    state.saved.set(true);
    state.continue();
    expect(acknowledged).toHaveBeenCalledTimes(1);
  });

  it('mantiene deshabilitado el botón de continuar mientras no se confirme', () => {
    const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
    const next = buttons.find((button) => button.textContent?.includes('Continuar'));
    expect(next?.hasAttribute('disabled')).toBe(true);
  });
});
