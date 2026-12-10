
import { Routes } from '@angular/router';
import { HomePage } from './pages/home';
import { MenuPage } from './pages/menu-page';
import { OffersPage } from './pages/offers';
import { ContactPage } from './pages/contact';
import { CategoryPage } from './pages/category';
import { CartPage } from './pages/cart-page';
import { CheckoutPage } from './pages/checkout';
import { DonePage } from './pages/done';

export const routes: Routes = [
  { path: '', component: HomePage },
  { path: 'menu', component: MenuPage },
  { path: 'offers', component: OffersPage },
  { path: 'contact', component: ContactPage },
  { path: 'c/:id', component: CategoryPage },
  { path: 'cart', component: CartPage },
  { path: 'checkout', component: CheckoutPage },
  { path: 'done', component: DonePage },
  { path: '**', component: HomePage },
];
