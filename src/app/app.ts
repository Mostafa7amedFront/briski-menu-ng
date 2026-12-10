import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BottomNav } from './ui/bottom-nav';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, BottomNav],
  template: `
    <div class="app">
      <router-outlet />
    </div>
    <app-bottom-nav />
  `,
})
export class App {}
