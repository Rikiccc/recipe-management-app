import { inject, NgModule } from '@angular/core';
import { CanActivateFn, Router, RouterModule, Routes } from '@angular/router';
import { AuthService, authGuard } from '../../core/auth';
import { Profile } from './profile';

const ownProfileGuard: CanActivateFn = () => {
  const user = inject(AuthService).user();
  return inject(Router).createUrlTree(user ? ['/profile', user.id] : ['/home']);
};

const routes: Routes = [
  { path: '', canActivate: [authGuard, ownProfileGuard], component: Profile },
  { path: ':id', component: Profile, title: 'Profil' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ProfileRoutingModule {}