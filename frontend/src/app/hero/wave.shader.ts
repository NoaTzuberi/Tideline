// wave.shader.ts
// ─────────────────────────────────────────────────────────────
// This file holds the two GLSL shader programs as TypeScript
// string constants. They get passed into ShaderMaterial later.
//
// VERTEX SHADER   — runs once per vertex, moves points in 3D
// FRAGMENT SHADER — runs once per pixel, decides the color
// ─────────────────────────────────────────────────────────────

// ── VERTEX SHADER ────────────────────────────────────────────
//
// Uniforms (variables we send FROM JavaScript INTO the shader):
//
//   uTime   → a clock that increments every frame
//             this is what makes the wave animate
//
//   uScroll → a 0.0 → 1.0 value driven by window.scrollY
//             0.0 = user is at the top (waves flat, calm)
//             1.0 = user has scrolled past the hero
//             we use it to lift the waves and increase choppiness
//
// Varyings (variables we pass FROM vertex shader → fragment shader):
//
//   vElevation → how high this vertex is after displacement
//                we pass it to the fragment shader so we can
//                make wave crests brighter (like sunlit foam)

export const waveVertexShader = /* glsl */ `
  // ── uniforms: sent from JavaScript each frame ──
  uniform float uTime;
  uniform float uScroll;

  // ── varyings: sent to the fragment shader ──
  varying float vElevation;

  void main() {
    // start with the original flat vertex position
    vec3 pos = position;

    // ── WAVE LAYER 1 — main long swells ──────────────────
    // low frequency (0.08) = wide waves spaced far apart
    // medium speed (0.4)   = gentle rolling motion
    float wave1 = sin(pos.x * 0.08 + uTime * 0.4) * 4.0;

    // ── WAVE LAYER 2 — mid chop ───────────────────────────
    // slightly higher freq  = tighter waves
    // different axis (pos.z) = waves travel at a different angle
    // the + 1.2 offset      = phase shift so they don't align
    float wave2 = sin(pos.x * 0.15 + pos.z * 0.1 + uTime * 0.5 + 1.2) * 2.5;

    // ── WAVE LAYER 3 — surface texture ───────────────────
    // high frequency = small ripples on the surface
    // low amplitude  = subtle, not dominant
    float wave3 = sin(pos.x * 0.3 + pos.z * 0.2 + uTime * 0.8 + 2.5) * 1.0;

    // ── SCROLL EFFECT — increase choppiness on scroll ────
    // as the user scrolls (uScroll 0→1), wave1 grows taller
    // this makes the waves "rise up" to meet the camera
    float scrollAmplitude = 1.0 + uScroll * 3.0;

    // ── COMBINE all three layers ──────────────────────────
    pos.y += (wave1 * scrollAmplitude) + wave2 + wave3;

    // ── SCROLL LIFT — push the whole surface upward ───────
    // moves the wave plane toward the camera as user scrolls
    pos.y += uScroll * 18.0;

    // ── pass elevation to fragment shader ─────────────────
    // normalized roughly to 0.0 → 1.0 range for coloring
    vElevation = (pos.y + 8.0) / 16.0;

    // ── final GPU position (required in every vert shader) ─
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

// ── FRAGMENT SHADER ──────────────────────────────────────────
//
// This runs once per pixel (fragment) on the wave surface.
// We use vElevation (from the vertex shader) to blend between:
//
//   uColorDeep  → deep water color (darker teal/blue)
//   uColorShallow → shallow/crest color (lighter, more white)
//
// Wave crests (high elevation) get the shallow color.
// Wave troughs (low elevation) get the deep color.
// This mimics how sunlight hits real ocean water.

export const waveFragmentShader = /* glsl */ `
  // ── uniforms: colors sent from JavaScript ──
  uniform vec3 uColorDeep;
  uniform vec3 uColorShallow;
  uniform float uOpacity;

  // ── varying: elevation value from vertex shader ──
  varying float vElevation;

  void main() {
    // mix() blends between two values based on a 0→1 factor
    // vElevation close to 0 = deep color
    // vElevation close to 1 = shallow/crest color
    vec3 color = mix(uColorDeep, uColorShallow, vElevation * 0.8);

    // add a subtle foam highlight at the very top of crests
    // smoothstep returns 0 below 0.7, ramps to 1 above 0.9
    float foam = smoothstep(0.7, 0.9, vElevation);
    color = mix(color, vec3(1.0), foam * 0.35); // blend toward white

    // gl_FragColor is the final pixel color (r, g, b, alpha)
    gl_FragColor = vec4(color, uOpacity);
  }
`;