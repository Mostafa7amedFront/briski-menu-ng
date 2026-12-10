
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BottomNav } from './ui/bottom-nav';
import { Intro } from './ui/intro';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, BottomNav, Intro],
  template: `
    <app-intro />
    <div class="app">
      <router-outlet />
    </div>
    <app-bottom-nav />
  `,
})
export class App {}
