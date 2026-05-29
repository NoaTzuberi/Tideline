// scroll.service.ts
// ─────────────────────────────────────────────────────────────
// Single responsibility: listen to window.scroll and convert
// the raw scrollY pixel value into a clean 0.0 → 1.0 number.
//
// 0.0 = user is at the very top (hero fully visible)
// 1.0 = user has scrolled one full viewport height down
//       (hero is gone, cards section is fully in view)
//
// The hero component subscribes to scrollProgress$ and feeds
// it into WaveScene.setScroll() every time it changes.
// ─────────────────────────────────────────────────────────────

import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { distinctUntilChanged, map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root', // one instance shared across the whole app
})
export class ScrollService implements OnDestroy {

  // ── BehaviorSubject ───────────────────────────────────────
  // BehaviorSubject is like a regular RxJS Subject but it:
  //   1. Always holds the current value (starts at 0.0)
  //   2. Immediately emits that value to any new subscriber
  //
  // We keep it private so outside code can't push values into it.
  // They can only read it through the public Observable below.
  private _scrollProgress = new BehaviorSubject<number>(0);

  // ── Public Observable ─────────────────────────────────────
  // Components subscribe to this to receive scroll updates.
  // distinctUntilChanged() skips emissions when the value
  // hasn't meaningfully changed — avoids redundant renders.
  readonly scrollProgress$: Observable<number> =
    this._scrollProgress.asObservable().pipe(
      distinctUntilChanged()
    );

  // ── Derived: is the hero section visible? ─────────────────
  // Convenience stream — emits true/false based on scroll.
  // The cards component can use this to trigger fade-in.
  readonly heroVisible$: Observable<boolean> =
    this.scrollProgress$.pipe(
      map(p => p < 0.85),
      distinctUntilChanged()
    );

  // ── Internal: bound listener reference ───────────────────
  // We store the bound function so we can remove the exact
  // same reference in ngOnDestroy. Without this, removeEventListener
  // doesn't work (it needs the same function reference).
  private boundHandler = this.onScroll.bind(this);

  constructor(private ngZone: NgZone) {
    this.startListening();
  }

  // ─────────────────────────────────────────────────────────
  // START LISTENING
  //
  // NgZone.runOutsideAngular() is important here.
  // By default, Angular's change detection runs every time
  // ANY browser event fires — including scroll, which can
  // fire 60+ times per second while scrolling.
  //
  // Running outside Angular means scroll events don't trigger
  // change detection on every pixel. We only re-enter Angular
  // (via ngZone.run()) when the value actually changes enough
  // to matter. This keeps the app fast during scroll.
  // ─────────────────────────────────────────────────────────
  private startListening(): void {
    this.ngZone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.boundHandler, { passive: true });
      // passive: true tells the browser we won't call preventDefault()
      // this allows the browser to scroll smoothly without waiting for JS
    });
  }

  // ─────────────────────────────────────────────────────────
  // ON SCROLL
  // Fires every time the user scrolls.
  // We calculate progress as: scrollY / window.innerHeight
  //
  // Example:
  //   scrollY = 0    → progress = 0.0  (top of page)
  //   scrollY = 400  → progress = 0.5  (half viewport scrolled, on 800px screen)
  //   scrollY = 800  → progress = 1.0  (one full viewport scrolled)
  //
  // Math.min(1, ...) clamps so it never exceeds 1.0
  // even if the user scrolls far down the page.
  // ─────────────────────────────────────────────────────────
  private onScroll(): void {
    const progress = Math.min(1, window.scrollY / window.innerHeight);

    // only push a new value if it changed meaningfully
    // rounding to 3 decimal places avoids micro-emissions
    const rounded = Math.round(progress * 1000) / 1000;

    if (rounded !== this._scrollProgress.value) {
      // re-enter Angular zone so subscribers (components) update correctly
      this.ngZone.run(() => {
        this._scrollProgress.next(rounded);
      });
    }
  }

  // ─────────────────────────────────────────────────────────
  // GET CURRENT VALUE (synchronous)
  // Sometimes you need the scroll value right now without
  // subscribing — e.g. when the component first initialises
  // and needs to set the initial wave state.
  // ─────────────────────────────────────────────────────────
  get currentProgress(): number {
    return this._scrollProgress.value;
  }

  // ─────────────────────────────────────────────────────────
  // DESTROY
  // Remove the scroll listener when the service is destroyed.
  // Services with providedIn: 'root' live as long as the app,
  // but it's still good practice to clean up.
  // ─────────────────────────────────────────────────────────
  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.boundHandler);
    this._scrollProgress.complete();
  }
}