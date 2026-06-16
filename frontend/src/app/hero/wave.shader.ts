export const waveVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const waveFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uOpacity;
  uniform vec2  uResolution;

  // flat float arrays — safest cross-platform way to pass arrays
  // uRipplePos: [x0,y0, x1,y1, ...x7,y7] = 16 floats total
  uniform float uRipplePos[16];
  uniform float uRippleBirth[8];
  uniform float uRippleStr[8];

  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(443.897, 441.423));
    p += dot(p, p + 19.19);
    return fract(p.x * p.y);
  }
  float smoothNoise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
  }
  float fbm(vec2 p) {
    float v=0.0,a=0.52;
    for(int i=0;i<5;i++){v+=a*smoothNoise(p);p=p*2.0+vec2(5.2,1.3);a*=0.48;}
    return v;
  }

  void main() {
    float aspect = uResolution.x / uResolution.y;

    // ── SCROLL WASH ───────────────────────────────────────
    float washFront = uScroll*1.8 - 0.1 + fbm(vec2(vUv.x*6.0,uTime*0.9+10.0))*0.07;
    float submerged = (1.0-smoothstep(washFront-0.04,washFront+0.02,vUv.y))
                    * smoothstep(0.05,0.25,uScroll);

    // ── SHORE ─────────────────────────────────────────────
    float shore = 0.60
                + sin(vUv.x*5.5 +uTime*0.22)*0.016
                + sin(vUv.x*12.0-uTime*0.18)*0.009
                + sin(vUv.x*2.2 +uTime*0.14)*0.013
                + uScroll*0.55;
    bool isSand = vUv.y > shore;

    // ── SAND ──────────────────────────────────────────────
    vec3 sandDry  = vec3(0.914,0.894,0.863);
    vec3 sandWet  = vec3(0.800,0.776,0.741);
    float wetness = 1.0-smoothstep(shore,shore+0.10,vUv.y);
    vec3 sandColor= mix(sandDry,sandWet,wetness*0.65)
                  + fbm(vUv*vec2(22.0,28.0))*0.04-0.02;

    // ── WATER ─────────────────────────────────────────────
    float depth = smoothstep(0.0,shore,vUv.y);
    vec3  water = mix(vec3(0.25,0.68,0.78), vec3(0.62,0.88,0.88), depth*depth);

    // rolling waves
    float sp=0.38;
    float w1=sin((vUv.x*3.2+vUv.y*5.5)-uTime*sp*2.8);
    float w2=sin((vUv.x*1.8-vUv.y*4.2)-uTime*sp*2.1+1.4);
    float w3=sin((vUv.x*5.1+vUv.y*3.0)-uTime*sp*3.2+2.6);
    float w4=sin((vUv.x*2.6+vUv.y*7.8)-uTime*sp*2.4+0.8);
    float waves=(w1*.5+.5)*(w2*.5+.5)*.55+(w3*.5+.5)*(w4*.5+.5)*.45;
    water=mix(water*0.84,water*1.12,clamp(waves,0.0,1.0));

    // ════════════════════════════════════════════════════
    // RADIAL FINGER RIPPLES
    // ════════════════════════════════════════════════════
    if (!isSand) {
      float rippleTotal = 0.0;
      vec2 uvA = vec2(vUv.x * aspect, vUv.y);

      for (int i = 0; i < 8; i++) {
        float birth    = uRippleBirth[i];
        float age      = uTime - birth;
        float lifespan = 1.4;

        if (age < 0.0 || age > lifespan) continue;

        // reconstruct vec2 from flat array
        vec2 rPos = vec2(uRipplePos[i*2] * aspect, uRipplePos[i*2+1]);
        float dist = distance(uvA, rPos);

        // ring expands outward at ringSpeed UV/sec
        float ringSpeed  = 0.18;
        float ringRadius = age * ringSpeed;
        float ringWidth  = 0.010 + age * 0.005;

        // smooth bright ring at the wavefront
        float ring = smoothstep(ringWidth, 0.0, abs(dist - ringRadius));

        // amplitude: strong early, fades to zero
        float decay = pow(1.0 - age / lifespan, 1.8);

        // only show where the ring has reached (no inner glow before arrival)
        float arrived = smoothstep(ringRadius - ringWidth, ringRadius, dist);
        ring *= decay * arrived * uRippleStr[i];

        // second inner ring (trailing band)
        float r2 = max(0.0, ringRadius - 0.055);
        float ring2 = smoothstep(ringWidth*0.4, 0.0, abs(dist - r2))
                    * decay * 0.4 * uRippleStr[i];

        rippleTotal += ring + ring2;
      }

      rippleTotal = clamp(rippleTotal, 0.0, 1.0);

      // bright ring crest + tiny dark trough just inside
      water += rippleTotal * 0.15 * vec3(0.85, 1.05, 1.05);
      water -= clamp(rippleTotal * 0.07, 0.0, 0.06) * vec3(0.3, 0.25, 0.2);
    }

    // ── CAUSTICS ──────────────────────────────────────────
    vec2 cUV=vUv*8.0;
    float c1=smoothNoise(cUV+vec2(uTime*.35,uTime*.25));
    float c2=smoothNoise(cUV*1.7-vec2(uTime*.28,uTime*.40));
    float c3=smoothNoise(cUV*.8+vec2(uTime*.20,-uTime*.30));
    water+=pow(clamp(c1*c2+c2*c3-.3,0.0,1.0),1.8)*.28*depth*depth*vec3(0.9,1.0,1.0);

    // sparkle
    float s1=smoothNoise(vUv*35.0+vec2(uTime*1.8,uTime*1.2));
    float s2=smoothNoise(vUv*28.0-vec2(uTime*1.4,uTime*1.9));
    water+=clamp(pow(max(s1*s2-.55,0.0),2.5)*.4,0.0,0.16)*vec3(1.0,1.0,0.95);

    // ── FOAM ──────────────────────────────────────────────
    vec3 foamC=vec3(0.96,0.975,0.98);
    float fN=fbm(vec2(vUv.x*9.0,uTime*.55));
    float foam=smoothstep(.028,0.0,abs(vUv.y-(shore-fN*.028-.005)))*(0.6+fN*.5);
    float wT=sin(uTime*.65+1.2)*.5+.5;
    float wN=fbm(vec2(vUv.x*7.0+3.0,uTime*.45));
    float wash=smoothstep(.018,0.0,abs(vUv.y-(shore-.06-wN*.022-wT*.015)))*(0.3+wN*.35)*wT;
    float rip=smoothstep(.010,0.0,abs(vUv.y-(shore-.11-fbm(vec2(vUv.x*6.0+7.0,uTime*.3))*.018)))*.35;
    water=mix(water,foamC,clamp(foam+wash+rip,0.0,1.0));

    // ── COMBINE ───────────────────────────────────────────
    vec3 color = isSand ? sandColor : water;
    if(isSand){
      float wu=smoothstep(shore+0.001,shore+0.05,vUv.y);
      color=mix(foamC,sandColor,wu*.92+.08);
      color=mix(sandWet*.95,color,smoothstep(shore,shore+.06,vUv.y));
    }

    // scroll flood
    vec3  floodC=vec3(0.62,0.88,0.90);
    float wFE=smoothstep(.06,0.0,abs(vUv.y-washFront));
    float wFN=fbm(vec2(vUv.x*11.0,uTime*1.1+5.0));
    color=mix(color,floodC,submerged*.92);
    color=mix(color,foamC,wFE*(0.5+wFN*.6)*smoothstep(0.05,0.2,uScroll));

    // vignette
    float vign=smoothstep(0.0,.5,vUv.x)*smoothstep(1.0,.5,vUv.x)
              *smoothstep(0.0,.3,vUv.y)*smoothstep(1.0,.7,vUv.y);
    color=mix(color*.88,color,vign);

    gl_FragColor=vec4(color,uOpacity);
  }
`;