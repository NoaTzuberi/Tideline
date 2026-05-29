// wave.scene.ts
// ─────────────────────────────────────────────────────────────
// This class owns everything Three.js related.
// The Angular component just calls:
//   - init(canvas)   → sets up the scene
//   - setScroll(n)   → drives the wave animation from scroll
//   - destroy()      → cleans up on component destroy
//
// Keeping Three.js completely out of the component means your
// Angular code stays clean and testable.
// ─────────────────────────────────────────────────────────────

import * as THREE from 'three';
import { waveVertexShader, waveFragmentShader } from './wave.shader';

export class WaveScene {

  // ── Three.js core objects ─────────────────────────────────
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private waveMesh!: THREE.Mesh;
  private material!: THREE.ShaderMaterial;

  // ── Animation state ───────────────────────────────────────
  private animationId!: number;   // lets us cancel the loop on destroy
  private clock = new THREE.Clock(); // Three.js clock for smooth deltaTime

  // ── Scroll state ──────────────────────────────────────────
  private scrollProgress = 0;    // 0.0 → 1.0, set from outside

  // ─────────────────────────────────────────────────────────
  // INIT
  // Called once by the Angular component after the canvas
  // element exists in the DOM (inside ngAfterViewInit)
  // ─────────────────────────────────────────────────────────
  init(canvas: HTMLCanvasElement): void {
    this.setupRenderer(canvas);
    this.setupScene();
    this.setupCamera();
    this.setupWave();
    this.setupResize(canvas);
    this.animate();
  }

  // ─────────────────────────────────────────────────────────
  // RENDERER
  // WebGLRenderer is the bridge between Three.js and the GPU.
  // We attach it to the canvas element Angular gives us.
  // ─────────────────────────────────────────────────────────
  private setupRenderer(canvas: HTMLCanvasElement): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,   // smooth edges — worth the small perf cost
      alpha: true,       // transparent background (CSS handles the sky gradient)
    });

    // match the canvas to the screen's pixel density
    // without this, it looks blurry on retina/HiDPI screens
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ─────────────────────────────────────────────────────────
  // SCENE
  // The scene is just a container — we don't set a background
  // color here because we're using alpha: true on the renderer.
  // The CSS gradient behind the canvas becomes the "sky".
  // ─────────────────────────────────────────────────────────
  private setupScene(): void {
    this.scene = new THREE.Scene();

    // optional: add a subtle directional light
    // ShaderMaterial ignores built-in lighting by default,
    // but we add it for future use if you switch materials
    const sun = new THREE.DirectionalLight(0xfff5e0, 1.2); // warm sunlight
    sun.position.set(10, 30, 10);
    this.scene.add(sun);

    const ambient = new THREE.AmbientLight(0xa8dff5, 0.6); // sky fill light
    this.scene.add(ambient);
  }

  // ─────────────────────────────────────────────────────────
  // CAMERA
  // PerspectiveCamera placed high on Y axis looking down.
  // This gives us the "bird's eye view of ocean" effect.
  //
  //   fov  = 60 degrees — wide enough to feel immersive
  //   near = 0.1        — don't clip objects very close
  //   far  = 1000       — don't clip objects far away
  // ─────────────────────────────────────────────────────────
  private setupCamera(): void {
    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);

    // position: high up (y=80), slightly forward (z=20)
    // this gives us a downward angle — we're looking at the ocean floor
    this.camera.position.set(0, 80, 20);

    // lookAt: look toward the center of the wave plane
    // try changing z to a positive number to look more "horizon"
    this.camera.lookAt(0, 0, -10);
  }

  // ─────────────────────────────────────────────────────────
  // WAVE MESH
  // This is the ocean surface.
  //
  // PlaneGeometry creates a flat grid of vertices.
  // 200×200 units wide, 128×128 segments.
  // More segments = smoother wave curves = better quality
  // (but more GPU work — 128 is a good balance)
  //
  // We rotate it -90° on X so it lies flat (horizontal).
  // By default PlaneGeometry is vertical (facing the camera).
  // ─────────────────────────────────────────────────────────
  private setupWave(): void {
    // ── GEOMETRY ──────────────────────────────────────────
    const geometry = new THREE.PlaneGeometry(
      200,   // width
      200,   // depth
      128,   // segments along X — more = smoother waves
      128    // segments along Z
    );

    // rotate flat so it becomes a horizontal ocean floor
    geometry.rotateX(-Math.PI / 2);

    // ── MATERIAL ──────────────────────────────────────────
    // ShaderMaterial lets us pass in our custom GLSL shaders.
    // The uniforms object maps to the `uniform` declarations
    // at the top of wave.shader.ts — names must match exactly.
    this.material = new THREE.ShaderMaterial({
      vertexShader: waveVertexShader,
      fragmentShader: waveFragmentShader,
      transparent: true,  // needed because we use opacity uniform

      uniforms: {
        // clock — incremented in the animation loop
        uTime: { value: 0.0 },

        // scroll progress — set from outside via setScroll()
        uScroll: { value: 0.0 },

        // deep water color — darker teal (wave troughs)
        // matches our palette: deep ocean #0a4a5e
        uColorDeep: { value: new THREE.Color('#0a4a5e') },

        // shallow/crest color — lighter cyan (wave peaks)
        // matches our palette: shallow sea #6ec9e8
        uColorShallow: { value: new THREE.Color('#6ec9e8') },

        // opacity — fades the whole scene out as user scrolls
        // starts at 1.0 (fully visible), goes to 0.0 at scroll end
        uOpacity: { value: 1.0 },
      },
    });

    // ── MESH ──────────────────────────────────────────────
    // Mesh = geometry + material combined into one object
    this.waveMesh = new THREE.Mesh(geometry, this.material);
    this.scene.add(this.waveMesh);
  }

  // ─────────────────────────────────────────────────────────
  // RESIZE HANDLER
  // When the window resizes, we need to:
  //   1. Update the renderer size
  //   2. Update the camera aspect ratio
  //   3. Call camera.updateProjectionMatrix() — this recalculates
  //      the camera's internal math with the new aspect ratio.
  //      Without this, the scene stretches on resize.
  // ─────────────────────────────────────────────────────────
  private setupResize(canvas: HTMLCanvasElement): void {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;

      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix(); // must call after changing aspect

      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    });
  }

  // ─────────────────────────────────────────────────────────
  // ANIMATION LOOP
  // requestAnimationFrame tells the browser: "call this function
  // before the next screen repaint" — typically 60 times/second.
  // We update uTime each frame so the waves keep moving.
  //
  // clock.getElapsedTime() returns seconds since the clock started.
  // Using elapsed time (not frame count) means the animation runs
  // at the same speed regardless of frame rate.
  // ─────────────────────────────────────────────────────────
  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());

    // get seconds elapsed — this is our smooth time value
    const elapsed = this.clock.getElapsedTime();

    // push the time into the shader uniform
    // the vertex shader reads this as uTime to move the waves
    this.material.uniforms['uTime'].value = elapsed;

    // smoothly interpolate scrollProgress into the shader
    // instead of jumping instantly, we ease toward the target
    // 0.05 = lerp factor (lower = smoother, higher = snappier)
    const currentScroll = this.material.uniforms['uScroll'].value;
    this.material.uniforms['uScroll'].value +=
      (this.scrollProgress - currentScroll) * 0.05;

    // fade opacity: 1.0 at top, 0.0 when scroll > 0.7
    // Math.max(0, ...) clamps so it never goes negative
    const targetOpacity = Math.max(0, 1.0 - this.scrollProgress * 1.4);
    const currentOpacity = this.material.uniforms['uOpacity'].value;
    this.material.uniforms['uOpacity'].value +=
      (targetOpacity - currentOpacity) * 0.05;

    // draw the frame — this is what actually puts pixels on screen
    this.renderer.render(this.scene, this.camera);
  }

  // ─────────────────────────────────────────────────────────
  // SET SCROLL
  // Called by the Angular ScrollService every time the user scrolls.
  // We just store the value — the animation loop reads it each frame.
  //
  // @param progress — number from 0.0 (top) to 1.0 (scrolled past hero)
  // ─────────────────────────────────────────────────────────
  setScroll(progress: number): void {
    this.scrollProgress = progress;
  }

  // ─────────────────────────────────────────────────────────
  // DESTROY
  // Angular calls this when the hero component is destroyed.
  // Always clean up Three.js — forgetting this causes memory
  // leaks because the GPU holds onto geometry and textures.
  // ─────────────────────────────────────────────────────────
  destroy(): void {
    // stop the animation loop
    cancelAnimationFrame(this.animationId);

    // free GPU memory
    this.waveMesh.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }
}