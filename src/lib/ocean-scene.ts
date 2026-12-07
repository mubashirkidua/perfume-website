import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type OceanIntensity = "full" | "subtle";

export interface OceanSceneHandle {
  dispose: () => void;
}

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  const probe = document.createElement("canvas");
  const gl =
    (probe.getContext("webgl2") as WebGL2RenderingContext | null) ??
    (probe.getContext("webgl") as WebGLRenderingContext | null);

  if (!gl) {
    return { supported: false, isSoftwareGl: false };
  }

  let rendererStr = "";
  try {
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "");
    }
  } catch {
    rendererStr = "";
  }

  try {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    // Ignore context loss errors on probe
  }

  const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
    rendererStr
  );

  return { supported: true, isSoftwareGl };
}

function createAfterDrawScheduler(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): {
  schedule: (tick: () => void) => void;
  cancel: () => void;
} {
  let rafId = 0;
  let timerId = 0;

  const cancel = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = 0;
    }
  };

  const gl = renderer.getContext();
  const gl2 =
    typeof WebGL2RenderingContext !== "undefined" &&
    gl instanceof WebGL2RenderingContext
      ? gl
      : null;

  const schedule = (tick: () => void) => {
    cancel();

    if (!isSoftwareGl || !gl2) {
      rafId = requestAnimationFrame(tick);
      return;
    }

    const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    gl2.flush();

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      cancel();
      try {
        gl2.deleteSync(sync);
      } catch {
        // Ignore deleted sync
      }
      tick();
    };

    const poll = () => {
      if (settled) return;
      const res = gl2.clientWaitSync(sync, 0, 0);
      if (res === gl2.ALREADY_SIGNALED || res === gl2.CONDITION_SATISFIED) {
        finish();
      } else {
        rafId = requestAnimationFrame(poll);
      }
    };

    rafId = requestAnimationFrame(poll);
    timerId = window.setTimeout(finish, 80);
  };

  return { schedule, cancel };
}

function createBackdropDome(intensityScale: number): {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uMouse: { value: THREE.Vector2 };
    uScroll: { value: number };
    uIntensity: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uScroll: { value: 0 },
    uIntensity: { value: intensityScale },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uScroll;
      uniform float uIntensity;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float y = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

        // Rich abyssal ocean sky gradient
        vec3 abyss = vec3(0.006, 0.018, 0.044);
        vec3 deepNavy = vec3(0.016, 0.072, 0.155);
        vec3 oceanMid = vec3(0.032, 0.155, 0.285);
        vec3 goldGlow = vec3(0.92, 0.78, 0.46);
        vec3 aquaGlow = vec3(0.18, 0.62, 0.88);

        vec3 col = mix(abyss, deepNavy, smoothstep(0.15, 0.56, y));
        col = mix(col, oceanMid, smoothstep(0.42, 0.92, y) * 0.72);

        // Sweeping live volumetric god-rays clearly gliding across the upper water column
        float rayCoord = d.x * 4.5 + d.y * 1.4 - uMouse.x * 0.45;
        float ray1 = fbm(vec2(rayCoord * 1.3 + uTime * 0.24, uTime * 0.16 + uScroll * 0.4));
        float ray2 = fbm(vec2(rayCoord * 2.4 - uTime * 0.31, 4.2 + uTime * 0.18));
        float shafts = pow(clamp(ray1 * 0.65 + ray2 * 0.55, 0.0, 1.0), 2.1);
        float upperMask = smoothstep(0.22, 0.92, y) * (1.0 - smoothstep(0.94, 1.0, y) * 0.25);

        col += aquaGlow * shafts * upperMask * 0.44 * uIntensity;
        col += goldGlow * shafts * upperMask * 0.22 * uIntensity;

        // Luminous horizon band with moving gold & cyan aurora swell
        float horizonWave = sin(d.x * 5.0 + uTime * 0.65) * 0.04;
        float horizonBand = exp(-pow((d.y + 0.03 + horizonWave) * 4.2, 2.0));
        float shimmer = 0.65 + 0.35 * sin(d.x * 7.5 - uTime * 0.9);
        col += mix(oceanMid, goldGlow, 0.42) * horizonBand * shimmer * 0.32 * uIntensity;

        // Moving underwater caustic veil overhead
        float caust = fbm(vec2(d.x * 6.0 + uTime * 0.38, d.z * 3.5 - uTime * 0.28));
        caust = pow(smoothstep(0.38, 0.78, caust), 2.5);
        col += mix(aquaGlow, goldGlow, 0.35) * caust * smoothstep(0.5, 0.95, y) * 0.28 * uIntensity;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geometry = new THREE.SphereGeometry(78, 36, 24);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createOceanSurface(
  isSoftwareGl: boolean,
  intensityScale: number
): {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uMouse: { value: THREE.Vector2 };
    uIntensity: { value: number };
  };
} {
  const segX = isSoftwareGl ? 68 : 116;
  const segZ = isSoftwareGl ? 50 : 88;
  const geometry = new THREE.PlaneGeometry(88, 64, segX, segZ);
  geometry.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uIntensity: { value: intensityScale },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x05223b),
    roughness: 0.28,
    metalness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    ior: 1.333,
    reflectivity: 0.55,
    envMapIntensity: 0.32,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uMouse = uniforms.uMouse;
    shader.uniforms.uIntensity = uniforms.uIntensity;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform vec2 uMouse;
        varying vec3 vOceanLocalPos;
        varying float vWaveCrest;

        // Returns vec3(height, dH/dx, dH/dz)
        vec3 evalOceanWaves(vec2 p, float t) {
          float h = 0.0;
          float dx = 0.0;
          float dz = 0.0;

          // Primary rolling luxury swell
          float p1 = p.x * 0.21 + p.y * 0.16 + t * 1.25 + uMouse.x * 0.45;
          float a1 = 0.62;
          h += sin(p1) * a1;
          dx += cos(p1) * a1 * 0.21;
          dz += cos(p1) * a1 * 0.16;

          // Cross diagonal tide
          float p2 = p.x * -0.28 + p.y * 0.24 - t * 1.55;
          float a2 = 0.42;
          h += sin(p2) * a2;
          dx += cos(p2) * a2 * -0.28;
          dz += cos(p2) * a2 * 0.24;

          // Mid-frequency silk wave crests
          float p3 = p.x * 0.52 + p.y * 0.62 + t * 2.05;
          float a3 = 0.20;
          h += sin(p3) * a3;
          dx += cos(p3) * a3 * 0.52;
          dz += cos(p3) * a3 * 0.62;

          // Fine champagne shimmer ripple
          float p4 = p.x * -0.88 + p.y * 0.78 - t * 2.6;
          float a4 = 0.085;
          h += sin(p4) * a4;
          dx += cos(p4) * a4 * -0.88;
          dz += cos(p4) * a4 * 0.78;

          return vec3(h, dx, dz);
        }
        `
      )
      .replace(
        "#include <beginnormal_vertex>",
        /* glsl */ `
        vec3 waveData = evalOceanWaves(position.xz, uTime);
        vec3 objectNormal = normalize(vec3(-waveData.y, 1.0, -waveData.z));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(tangent.xyz);
        #endif
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        vec3 transformed = vec3(position);
        transformed.y += waveData.x;
        vOceanLocalPos = transformed;
        vWaveCrest = waveData.x;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uIntensity;
        varying vec3 vOceanLocalPos;
        varying float vWaveCrest;

        float oceanCausticPattern(vec2 p, float t) {
          vec2 i = p;
          float c = 0.0;
          float inten = 0.045;
          for (int n = 0; n < 3; n++) {
            float ft = t * (1.0 - (2.8 / float(n + 1)));
            i = p + vec2(
              cos(ft - i.x) + sin(ft + i.y),
              sin(ft - i.y) + cos(ft + i.x)
            );
            c += 1.0 / max(length(vec2(p.x / (sin(i.x + ft) / inten), p.y / (cos(i.y + ft) / inten))), 0.001);
          }
          c /= 3.0;
          c = 1.15 - pow(c, 1.35);
          return clamp(pow(abs(c), 5.2), 0.0, 1.0);
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float crestFactor = smoothstep(-0.65, 0.85, vWaveCrest);
        vec3 troughCol = vec3(0.012, 0.055, 0.12);
        vec3 crestCol = vec3(0.08, 0.42, 0.66);
        diffuseColor.rgb = mix(troughCol, crestCol, crestFactor);
        `
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `
        #include <emissivemap_fragment>
        float caust = oceanCausticPattern(vOceanLocalPos.xz * 0.24, uTime * 0.62);
        float crestGlow = smoothstep(0.05, 0.88, vWaveCrest);
        vec3 aquaSubsurface = vec3(0.14, 0.62, 0.90) * crestGlow * 0.48;
        vec3 goldFiligree = vec3(0.92, 0.78, 0.48) * caust * (0.38 + crestGlow * 0.58);
        totalEmissiveRadiance += (aquaSubsurface + goldFiligree) * uIntensity;
        `
      );
  };

  const mesh = new THREE.Mesh(geometry, material);
  // Deep rolling horizon swells without washing out foreground hero typography
  mesh.position.set(0, -2.95, -14);
  mesh.rotation.x = 0.05;
  return { mesh, uniforms };
}

function createLuxurySilkRibbons(intensityScale: number): {
  group: THREE.Group;
  uniforms: {
    uTime: { value: number };
    uIntensity: { value: number };
  };
} {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uIntensity: { value: intensityScale },
  };

  const makeRibbonMat = (
    colorA: THREE.Color,
    colorB: THREE.Color,
    phaseOffset: number,
    opacityScale: number
  ) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uIntensity: uniforms.uIntensity,
        uColorA: { value: colorA },
        uColorB: { value: colorB },
        uPhase: { value: phaseOffset },
        uOpacity: { value: opacityScale },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        varying vec2 vUv;
        varying float vWave;

        void main() {
          vUv = uv;
          vec3 p = position;
          float wave1 = sin(p.x * 0.26 + uTime * 1.15 + uPhase) * 1.15;
          float wave2 = cos(p.x * 0.44 - uTime * 0.85 + p.y * 0.8 + uPhase) * 0.55;
          p.y += wave1 + wave2;
          p.z += sin(p.x * 0.32 + uTime * 0.95 + uPhase) * 1.1;
          vWave = wave1 + wave2;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vWave;

        void main() {
          // Soft silky edges across ribbon width & length
          float edgeY = sin(vUv.y * 3.14159265);
          float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          float ribLine = pow(edgeY, 1.6);
          float shimmer = 0.6 + 0.4 * sin(vUv.x * 14.0 - uTime * 2.2 + vUv.y * 5.0);
          float highlight = pow(edgeY, 6.0) * 1.35;

          vec3 col = mix(uColorA, uColorB, clamp(vUv.x * 0.65 + vWave * 0.2 + 0.25, 0.0, 1.0));
          float alpha = (ribLine * 0.42 + highlight * 0.55) * edgeX * shimmer * uOpacity * uIntensity;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

  const ribbonGeo = new THREE.PlaneGeometry(34, 2.2, 96, 12);

  // Upper sweeping golden-aqua silk wave
  const ribbon1 = new THREE.Mesh(
    ribbonGeo,
    makeRibbonMat(new THREE.Color(0x2fa6e0), new THREE.Color(0xf0d9a8), 0.0, 0.34)
  );
  ribbon1.position.set(0, 1.45, -11.5);
  ribbon1.rotation.set(-0.18, 0.05, -0.09);

  // Lower counter-flowing sapphire-gold wave ribbon
  const ribbon2 = new THREE.Mesh(
    ribbonGeo,
    makeRibbonMat(new THREE.Color(0xd6b36a), new THREE.Color(0x2fa6e0), 2.4, 0.28)
  );
  ribbon2.position.set(0, -0.35, -13.5);
  ribbon2.rotation.set(0.12, -0.06, 0.07);

  group.add(ribbon1, ribbon2);
  return { group, uniforms };
}

interface CrystalCluster {
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  basePos: THREE.Vector3;
  rotSpeedY: number;
  rotSpeedX: number;
  orbitRadiusX: number;
  orbitSpeed: number;
  bobPhase: number;
  bobAmp: number;
  parallaxScale: number;
}

function createLuxuryCrystals(intensityScale: number): {
  root: THREE.Group;
  clusters: CrystalCluster[];
} {
  const root = new THREE.Group();
  const clusters: CrystalCluster[] = [];

  // Vivid iridescent ocean-crystal material (clearly visible on all GPUs)
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x6ad0ff),
    emissive: new THREE.Color(0x0b3f66),
    emissiveIntensity: 0.65 * intensityScale,
    metalness: 0.16,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.9,
    iridescenceIOR: 1.45,
    transparent: true,
    opacity: 0.82,
    envMapIntensity: 2.2,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xf0d9a8),
    emissive: new THREE.Color(0x664912),
    emissiveIntensity: 0.42 * intensityScale,
    metalness: 0.96,
    roughness: 0.15,
    envMapIntensity: 2.0,
  });

  // Shared faceted perfume-prism geometries
  const prismShaftGeo = new THREE.CylinderGeometry(0.18, 0.48, 1.65, 6);
  const prismCrownGeo = new THREE.ConeGeometry(0.18, 0.38, 6);
  prismCrownGeo.translate(0, 1.015, 0);
  const prismBaseGeo = new THREE.ConeGeometry(0.48, 0.52, 6);
  prismBaseGeo.rotateX(Math.PI);
  prismBaseGeo.translate(0, -1.085, 0);

  const collarGeo = new THREE.CylinderGeometry(0.26, 0.28, 0.18, 24);
  collarGeo.translate(0, 0.78, 0);

  const haloOuterGeo = new THREE.TorusGeometry(1.08, 0.024, 12, 64);
  const haloInnerGeo = new THREE.TorusGeometry(0.84, 0.016, 10, 56);

  // Positioned cleanly in visible framing lanes on desktop & mobile without blocking center copy
  const specs = [
    { x: -5.6, y: 1.5, z: -8.6, scale: 0.92, rx: 0.28, rz: -0.22, p: 1.0 },
    { x: 5.8, y: 1.65, z: -9.2, scale: 0.96, rx: -0.24, rz: 0.26, p: 1.1 },
    { x: -7.8, y: -0.65, z: -12.4, scale: 1.18, rx: 0.2, rz: 0.16, p: 0.8 },
    { x: 8.1, y: -0.5, z: -12.8, scale: 1.14, rx: -0.2, rz: -0.18, p: 0.85 },
    { x: -3.2, y: 2.95, z: -14.2, scale: 0.72, rx: 0.32, rz: 0.14, p: 0.65 },
    { x: 3.4, y: 2.8, z: -14.8, scale: 0.75, rx: -0.3, rz: -0.15, p: 0.7 },
  ];

  specs.forEach((spec, idx) => {
    const group = new THREE.Group();
    group.position.set(spec.x, spec.y, spec.z);
    group.scale.setScalar(spec.scale);
    group.rotation.set(spec.rx, idx * 1.1, spec.rz);

    const shaft = new THREE.Mesh(prismShaftGeo, crystalMat);
    const crown = new THREE.Mesh(prismCrownGeo, crystalMat);
    const base = new THREE.Mesh(prismBaseGeo, crystalMat);
    const collar = new THREE.Mesh(collarGeo, goldMat);

    const ringOuter = new THREE.Mesh(haloOuterGeo, goldMat);
    ringOuter.rotation.set(Math.PI * 0.36, idx * 0.6, Math.PI * 0.14);

    const ringInner = new THREE.Mesh(haloInnerGeo, goldMat);
    ringInner.rotation.set(-Math.PI * 0.32, idx * 0.8, -Math.PI * 0.22);

    group.add(shaft, crown, base, collar, ringOuter, ringInner);
    root.add(group);

    clusters.push({
      group,
      ringOuter,
      ringInner,
      basePos: new THREE.Vector3(spec.x, spec.y, spec.z),
      rotSpeedY: (idx % 2 === 0 ? 1 : -1) * (0.42 + idx * 0.05),
      rotSpeedX: (idx % 2 === 0 ? -1 : 1) * 0.14,
      orbitRadiusX: 0.35 + (idx % 3) * 0.12,
      orbitSpeed: 0.45 + idx * 0.08,
      bobPhase: idx * 1.37,
      bobAmp: 0.48 + (idx % 3) * 0.14,
      parallaxScale: spec.p,
    });
  });

  return { root, clusters };
}

function createLuxuryDustField(
  isSoftwareGl: boolean,
  intensityScale: number
): {
  points: THREE.Points;
  uniforms: {
    uTime: { value: number };
    uPixelRatio: { value: number };
    uIntensity: { value: number };
    uScroll: { value: number };
  };
} {
  const count = isSoftwareGl ? 220 : 380;
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const tones = new Float32Array(count);

  let seed = 20260903;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed % 10000) / 10000;
  };

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rnd() - 0.5) * 32;
    positions[i * 3 + 1] = (rnd() - 0.45) * 16;
    positions[i * 3 + 2] = -2.5 - rnd() * 20;
    scales[i] = 0.7 + rnd() * 1.75;
    phases[i] = rnd() * Math.PI * 2;
    tones[i] = rnd();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aTone", new THREE.BufferAttribute(tones, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2) },
    uIntensity: { value: intensityScale },
    uScroll: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uScroll;
      attribute float aScale;
      attribute float aPhase;
      attribute float aTone;
      varying float vTone;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float speed = 0.95 + aScale * 0.35;
        float span = 16.0;
        p.y = mod(p.y + uTime * speed + uScroll * 3.0 + 8.0, span) - 7.5;
        p.x += sin(uTime * 0.85 + aPhase) * 1.15;
        p.z += cos(uTime * 0.7 + aPhase * 1.3) * 0.9;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float dist = max(-mvPos.z, 1.0);
        gl_PointSize = clamp((44.0 * aScale * uPixelRatio) / dist, 3.0, 42.0);

        float twinkle = 0.55 + 0.45 * sin(uTime * 2.6 + aPhase * 3.0);
        float verticalFade = smoothstep(-7.5, -4.5, p.y) * (1.0 - smoothstep(5.5, 8.5, p.y));
        vAlpha = twinkle * verticalFade;
        vTone = aTone;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      varying float vTone;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 24.0);
        float halo = smoothstep(0.5, 0.0, d) * 0.42;
        float starX = exp(-abs(uv.y) * 24.0) * smoothstep(0.46, 0.0, abs(uv.x));
        float starY = exp(-abs(uv.x) * 24.0) * smoothstep(0.46, 0.0, abs(uv.y));
        float star = (starX + starY) * step(0.62, vTone) * 0.7;

        vec3 goldCol = vec3(0.98, 0.88, 0.64);
        vec3 aquaPearl = vec3(0.58, 0.88, 1.0);
        vec3 col = mix(aquaPearl, goldCol, smoothstep(0.32, 0.65, vTone));

        float alpha = (core + halo + star) * vAlpha * 0.88 * uIntensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, uniforms };
}

export function createOceanScene(
  container: HTMLElement,
  intensity: OceanIntensity = "subtle"
): OceanSceneHandle | null {
  const { supported, isSoftwareGl } = detectSoftwareWebGL();
  if (!supported) {
    return null;
  }

  const intensityScale = intensity === "full" ? 1.18 : 1.0;
  const width = Math.max(container.clientWidth || window.innerWidth, 1);
  const height = Math.max(container.clientHeight || window.innerHeight, 1);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = intensity === "full" ? 1.24 : 1.15;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.setSize(width, height);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020b16);
  scene.fog = new THREE.FogExp2(0x020b16, 0.017);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
  const baseCamPos = new THREE.Vector3(0, 1.55, 6.4);
  const lookTarget = new THREE.Vector3(0, -0.65, -12);
  camera.position.copy(baseCamPos);
  camera.lookAt(lookTarget);

  // Studio & Abyssal Lighting
  const hemiLight = new THREE.HemisphereLight(0x2a76b0, 0x020812, 0.44);
  scene.add(hemiLight);

  const goldKeyLight = new THREE.DirectionalLight(0xf6da9c, 2.75 * intensityScale);
  goldKeyLight.position.set(8, 12, -3);
  scene.add(goldKeyLight);

  const aquaRimLight = new THREE.PointLight(0x2fa6e0, 24 * intensityScale, 52, 1.3);
  aquaRimLight.position.set(-7, 4.8, -7);
  scene.add(aquaRimLight);

  const warmHorizonLight = new THREE.PointLight(
    0xe7c989,
    20 * intensityScale,
    44,
    1.35
  );
  warmHorizonLight.position.set(4, 0.4, -12);
  scene.add(warmHorizonLight);

  // Build Live 3D Layers
  const backdrop = createBackdropDome(intensityScale);
  scene.add(backdrop.mesh);

  const oceanSurface = createOceanSurface(isSoftwareGl, intensityScale);
  scene.add(oceanSurface.mesh);

  const silkRibbons = createLuxurySilkRibbons(intensityScale);
  scene.add(silkRibbons.group);

  const crystals = createLuxuryCrystals(intensityScale);
  scene.add(crystals.root);

  const dustField = createLuxuryDustField(isSoftwareGl, intensityScale);
  scene.add(dustField.points);

  // Interactive Pointer & Scroll State (zero per-frame allocations)
  const pointerTarget = { x: 0, y: 0 };
  const pointerCurrent = new THREE.Vector2(0, 0);
  let scrollTarget = 0;
  let scrollCurrent = 0;

  const updateScroll = () => {
    const docHeight = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1
    );
    scrollTarget = THREE.MathUtils.clamp(window.scrollY / docHeight, 0, 1);
  };
  updateScroll();

  const onPointerMove = (e: PointerEvent) => {
    const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
    pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
    pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("scroll", updateScroll, { passive: true });

  const onResize = () => {
    const w = Math.max(container.clientWidth || window.innerWidth, 1);
    const h = Math.max(container.clientHeight || window.innerHeight, 1);
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    dustField.uniforms.uPixelRatio.value = pr;
  };
  window.addEventListener("resize", onResize, { passive: true });

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  const scheduler = createAfterDrawScheduler(renderer, isSoftwareGl);
  const clock = new THREE.Clock();
  let elapsed = 0;
  let disposed = false;

  const renderStep = (rawDt: number) => {
    const motionFactor = reducedMotionQuery.matches ? 0.35 : 1.0;
    const dt = rawDt * motionFactor;
    elapsed += dt;

    pointerCurrent.x = THREE.MathUtils.damp(
      pointerCurrent.x,
      pointerTarget.x,
      4.2,
      rawDt
    );
    pointerCurrent.y = THREE.MathUtils.damp(
      pointerCurrent.y,
      pointerTarget.y,
      4.2,
      rawDt
    );
    scrollCurrent = THREE.MathUtils.damp(scrollCurrent, scrollTarget, 3.6, rawDt);

    // Update shaders
    backdrop.uniforms.uTime.value = elapsed;
    backdrop.uniforms.uMouse.value.copy(pointerCurrent);
    backdrop.uniforms.uScroll.value = scrollCurrent;

    oceanSurface.uniforms.uTime.value = elapsed;
    oceanSurface.uniforms.uMouse.value.copy(pointerCurrent);

    silkRibbons.uniforms.uTime.value = elapsed;

    dustField.uniforms.uTime.value = elapsed;
    dustField.uniforms.uScroll.value = scrollCurrent;

    // Gentle living camera glide + pointer & scroll parallax
    const swayX = Math.sin(elapsed * 0.38) * 0.52 + pointerCurrent.x * 1.15;
    const swayY =
      Math.cos(elapsed * 0.32) * 0.28 +
      pointerCurrent.y * 0.65 -
      scrollCurrent * 0.95;
    camera.position.set(
      baseCamPos.x + swayX,
      baseCamPos.y + swayY,
      baseCamPos.z - scrollCurrent * 1.6
    );
    lookTarget.set(
      pointerCurrent.x * 0.75,
      -0.65 + pointerCurrent.y * 0.45 - scrollCurrent * 0.6,
      -12
    );
    camera.lookAt(lookTarget);

    // Sweeping dynamic studio reflections across water & crystals
    aquaRimLight.position.x =
      -7 + pointerCurrent.x * 3.0 + Math.sin(elapsed * 0.65) * 2.2;
    aquaRimLight.position.y = 4.8 + pointerCurrent.y * 1.8;
    warmHorizonLight.position.x =
      4 - pointerCurrent.x * 2.6 + Math.cos(elapsed * 0.52) * 2.4;

    // Animate 3D crystals & counter-rotating orbital gold halos
    for (let i = 0; i < crystals.clusters.length; i++) {
      const c = crystals.clusters[i];
      c.group.position.x =
        c.basePos.x +
        Math.sin(elapsed * c.orbitSpeed + c.bobPhase) * c.orbitRadiusX +
        pointerCurrent.x * 0.72 * c.parallaxScale;
      c.group.position.y =
        c.basePos.y +
        Math.sin(elapsed * 0.95 + c.bobPhase) * c.bobAmp +
        pointerCurrent.y * 0.48 * c.parallaxScale +
        scrollCurrent * 1.1 * c.parallaxScale;
      c.group.rotation.y += c.rotSpeedY * dt;
      c.group.rotation.x += c.rotSpeedX * dt;
      c.ringOuter.rotation.z += 0.55 * dt;
      c.ringOuter.rotation.x += 0.22 * dt;
      c.ringInner.rotation.z -= 0.75 * dt;
      c.ringInner.rotation.y += 0.35 * dt;
    }

    renderer.render(scene, camera);
  };

  const tick = () => {
    if (disposed || document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    renderStep(dt);
    scheduler.schedule(tick);
  };

  const onVisibilityChange = () => {
    if (disposed) return;
    if (document.hidden) {
      scheduler.cancel();
    } else {
      clock.getDelta();
      scheduler.schedule(tick);
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  // Start continuous live render loop
  renderStep(0.016);
  scheduler.schedule(tick);

  return {
    dispose: () => {
      disposed = true;
      scheduler.cancel();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Points ||
          obj instanceof THREE.Line
        ) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });

      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
