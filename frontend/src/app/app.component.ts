import { Component, NgModule } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeroComponent } from "./hero/hero.component";
import { BoardsComponent } from './boards/boards.component';




@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeroComponent, BoardsComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'frontend';
}
