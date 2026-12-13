import { inject } from '@angular/core';
import {
  type ActivatedRouteSnapshot,
  type CanActivateFn,
  Router,
  type RouterStateSnapshot,
} from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return (
    auth.authenticated() ||
    inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })
  );
};

function evaluateModuleAccess(code: string) {
  const auth = inject(AuthService);
  if (auth.canAccess(code)) return true;
  const fallback = auth.modules().find((module) => module.level === 'LV2') ?? auth.modules()[0];
  return inject(Router).createUrlTree([fallback?.path || '/login']);
}

export function moduleGuard(code: string): CanActivateFn;
export function moduleGuard(
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
): ReturnType<CanActivateFn>;
export function moduleGuard(
  codeOrRoute: string | ActivatedRouteSnapshot,
  _state?: RouterStateSnapshot,
): ReturnType<CanActivateFn> | CanActivateFn {
  if (typeof codeOrRoute === 'string') return () => evaluateModuleAccess(codeOrRoute);
  return evaluateModuleAccess(String(codeOrRoute.data['module']));
}
