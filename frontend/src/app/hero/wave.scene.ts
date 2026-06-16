import * as THREE from 'three';
import { waveVertexShader, waveFragmentShader } from './wave.shader';

const MAX_RIPPLES = 8;

export class WaveScene {

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.OrthographicCamera;
  private waveMesh!: THREE.Mesh;
  private material!: THREE.ShaderMaterial;
  private animationId!: number;
  private initialized = false;
  private clock = new THREE.Clock();
  private scrollProgress = 0;

  // Internal state — plain JS arrays we mutate
  private posArr   = new Array(MAX_RIPPLES * 2).fill(-9);   // [x0,y0,x1,y1,...]
  private birthArr = new Array(MAX_RIPPLES).fill(-999);
  private strArr   = new Array(MAX_RIPPLES).fill(0);

  private rippleIndex    = 0;
  private lastRippleTime = 0;
  private mouseBound!: (e: MouseEvent) => void;

  init(canvas: HTMLCanvasElement): void {
    try {
      this.setupRenderer(canvas);
      this.setupScene();
      this.setupCamera();
      this.setupWave();
      this.setupResize();
      this.setupMouse();
      this.initialized = true;
      this.animate();
    } catch (error) {
      console.warn('Wave scene could not start:', error);
      this.destroy();
    }
  }

  private setupRenderer(canvas: HTMLCanvasElement): void {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private setupScene(): void { this.scene = new THREE.Scene(); }

  private setupCamera(): void {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  private setupWave(): void {
    const geometry = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      vertexShader:   waveVertexShader,
      fragmentShader: waveFragmentShader,
      uniforms: {
        uTime:        { value: 0.0 },
        uScroll:      { value: 0.0 },
        uOpacity:     { value: 1.0 },
        uResolution:  { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        // initialise with Float32Arrays — reassigned every frame to force upload
        uRipplePos:   { value: new Float32Array(this.posArr)   },
        uRippleBirth: { value: new Float32Array(this.birthArr) },
        uRippleStr:   { value: new Float32Array(this.strArr)   },
      },
    });
    this.waveMesh = new THREE.Mesh(geometry, this.material);
    this.scene.add(this.waveMesh);
  }

  private setupMouse(): void {
    this.mouseBound = (e: MouseEvent) => {
      const now = this.clock.getElapsedTime();
      if (now - this.lastRippleTime < 0.30) return;

      const x =  e.clientX / window.innerWidth;
      const y = 1.0 - e.clientY / window.innerHeight;

      const i = this.rippleIndex % MAX_RIPPLES;
      this.posArr[i * 2]     = x;
      this.posArr[i * 2 + 1] = y;
      this.birthArr[i]       = now;
      this.strArr[i]         = 1.0;

      this.rippleIndex++;
      this.lastRippleTime = now;
    };
    window.addEventListener('mousemove', this.mouseBound);
  }

  private setupResize(): void {
    window.addEventListener('resize', () => {
      const w = window.innerWidth, h = window.innerHeight;
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.material.uniforms['uResolution'].value.set(w, h);
    });
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());

    this.material.uniforms['uTime'].value = this.clock.getElapsedTime();

    // KEY FIX: reassign .value with a fresh Float32Array every frame
    // This is the only reliable way to force Three.js to re-upload
    // array uniforms to the GPU — needsUpdate doesn't exist on IUniform
    this.material.uniforms['uRipplePos'].value   = new Float32Array(this.posArr);
    this.material.uniforms['uRippleBirth'].value = new Float32Array(this.birthArr);
    this.material.uniforms['uRippleStr'].value   = new Float32Array(this.strArr);

    const cur = this.material.uniforms['uScroll'].value;
    this.material.uniforms['uScroll'].value += (this.scrollProgress - cur) * 0.04;
    this.material.uniforms['uOpacity'].value = 1.0;

    this.renderer.render(this.scene, this.camera);
  }

  setScroll(progress: number): void { this.scrollProgress = progress; }

  destroy(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    if (this.mouseBound) {
      window.removeEventListener('mousemove', this.mouseBound);
    }
    if (this.waveMesh) {
      this.waveMesh.geometry.dispose();
    }
    this.material?.dispose();
    this.renderer?.dispose();
    this.initialized = false;
  }
}
