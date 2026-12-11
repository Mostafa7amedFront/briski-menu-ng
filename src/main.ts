/* روابط على شكل /#/admin بتتحول لمسار حقيقي قبل ما الراوتر يقوم،
   عشان تفتح لوحة التحكم على الموبايل بدل ما تروح للمنيو. */
if (location.hash && location.hash.startsWith('#/')) {
  const path = location.pathname.replace(/\/index\.html$/, '').replace(/\/$/, '');
  history.replaceState(null, '', path + location.hash.slice(1) + location.search);
}
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));

/** تسجيل الـ service worker عشان الموقع يتثبت على الموبايل ويفتح من غير نت */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    // updateViaCache: none عشان المتصفح مايستخدمش نسخة قديمة من الـ sw نفسه،
    // وبنطلب تحديث فورًا وكل ما التطبيق يرجع للواجهة.
    navigator.serviceWorker
      .register('sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  });
}
