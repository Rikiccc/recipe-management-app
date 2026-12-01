import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { guestGuard } from '../../core/auth';
import { Activate } from './activate/activate';
import { Login } from './login/login';
import { Register } from './register/register';
import { ForgotPassword } from './forgot-password/forgot-password';
import { ResetPassword } from './reset-password/reset-password';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: Login, canActivate: [guestGuard], title: 'Prijava' },
  { path: 'register', component: Register, canActivate: [guestGuard], title: 'Registracija' },
  { path: 'activate', component: Activate, title: 'Aktivacija naloga' },
  { path: 'forgot-password', component: ForgotPassword, canActivate: [guestGuard], title: 'Zaboravljena lozinka' },
  { path: 'reset-password', component: ResetPassword, title: 'Nova lozinka' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AuthRoutingModule {}