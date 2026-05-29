// hero.component.ts
import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';

import { WaveScene } from './wave.scene';
import { ScrollService } from '../core/services/scroll.service';

@Component({
  selector: 'app-hero',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './hero.component.html',
  styleUrl: './hero.component.css',
})
export class HeroComponent implements AfterViewInit, OnDestroy {

  @ViewChild('waveCanvas', { static: false })
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private waveScene = new WaveScene();
  private scrollSub!: Subscription;
  heroVisible = true;

  constructor(private scrollService: ScrollService) {}

  ngAfterViewInit(): void {
    this.waveScene.init(this.canvasRef.nativeElement);
    this.waveScene.setScroll(this.scrollService.currentProgress);

    this.scrollSub = this.scrollService.scrollProgress$.subscribe(
      (progress: number) => {
        this.waveScene.setScroll(progress);
      }
    );

    this.scrollService.heroVisible$.subscribe(
      (visible: boolean) => {
        this.heroVisible = visible;
      }
    );
  }

  ngOnDestroy(): void {
    this.scrollSub?.unsubscribe();
    this.waveScene.destroy();
  }
}