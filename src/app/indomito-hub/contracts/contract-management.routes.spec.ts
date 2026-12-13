import { TestBed } from '@angular/core/testing';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CONTRACT_MANAGEMENT_ROUTES } from './contract-management.routes';

describe('CONTRACT_MANAGEMENT_ROUTES', () => {
  it('declares a lazy protected route for CONTRACT_MANAGEMENT', () => {
    const route = CONTRACT_MANAGEMENT_ROUTES[0];
    expect(route.loadComponent).toBeTypeOf('function');
    expect(route.canActivate).toHaveLength(1);
  });

  it('allows only users with read access to the module', () => {
    const canAccess = vi.fn().mockReturnValue(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { canAccess, modules: () => [] } },
        { provide: Router, useValue: { createUrlTree: vi.fn() } },
      ],
    });
    const guard = CONTRACT_MANAGEMENT_ROUTES[0].canActivate?.[0] as CanActivateFn;
    const result = TestBed.runInInjectionContext(() => guard({} as never, {} as never));
    expect(result).toBe(true);
    expect(canAccess).toHaveBeenCalledWith('CONTRACT_MANAGEMENT');
  });
});
