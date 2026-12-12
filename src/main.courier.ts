// التطبيق ده بيتحمّل من /courier.html. أي مسار تاني (زي /courier.html) بره الـ scope
// بتاع المانيفست، والريفريش عليه بيرمي المستخدم على تاب براوزر عادي. بنثبّت المسار هنا.
const WANT = '/courier';
if (location.pathname !== WANT && !location.pathname.startsWith(WANT + '/')) {
  history.replaceState(null, '', WANT + location.search + location.hash);
}

import { bootstrapApplication } from '@angular/platform-browser';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './routes.courier';
import { RoleShell } from './app/role-shell';

const config: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners(), provideRouter(routes)],
};

bootstrapApplication(RoleShell, config).catch((err) => console.error(err));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  });
}
