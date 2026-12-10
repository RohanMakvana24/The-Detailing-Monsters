import * as THREE from 'three';

export interface WebGLCapabilitiesInfo {
  supported: boolean;
  isSoftwareGl: boolean;
  isMobile: boolean;
  maxAnisotropy: number;
}

let cachedCapabilities: WebGLCapabilitiesInfo | null = null;

export function detectWebGLCapabilities(): WebGLCapabilitiesInfo {
  if (typeof window === 'undefined') {
    return {
      supported: true,
      isSoftwareGl: false,
      isMobile: false,
      maxAnisotropy: 4,
    };
  }

  if (cachedCapabilities) return cachedCapabilities;

  const isMobile =
    window.innerWidth < 768 ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { powerPreference: 'high-performance' });

    if (!gl) {
      cachedCapabilities = {
        supported: false,
        isSoftwareGl: true,
        isMobile,
        maxAnisotropy: 1,
      };
      return cachedCapabilities;
    }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      debugInfo
        ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER)
    );

    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i.test(
        rendererStr
      );

    const anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    const maxAnisotropy = anisoExt
      ? Math.min(8, Number(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 4)
      : 4;

    gl.getExtension('WEBGL_lose_context')?.loseContext();

    cachedCapabilities = {
      supported: true,
      isSoftwareGl,
      isMobile,
      maxAnisotropy,
    };
    return cachedCapabilities;
  } catch {
    cachedCapabilities = {
      supported: false,
      isSoftwareGl: true,
      isMobile,
      maxAnisotropy: 1,
    };
    return cachedCapabilities;
  }
}

/**
 * Generates a soft feathered elliptical contact shadow + four-tire ambient occlusion
 * grounded directly beneath the Audi R8's exact wheelbase (Z = +1.22m & -1.43m, X = +-0.82m).
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft wide ambient underbody penumbra
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.56, 1.0);
  const outer = ctx.createRadialGradient(0, 0, size * 0.04, 0, 0, size * 0.48);
  outer.addColorStop(0.0, 'rgba(3, 4, 6, 0.88)');
  outer.addColorStop(0.45, 'rgba(4, 5, 7, 0.65)');
  outer.addColorStop(0.75, 'rgba(6, 7, 10, 0.22)');
  outer.addColorStop(1.0, 'rgba(6, 7, 10, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tight core shadow right underneath the chassis
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.42, 0.82);
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.44);
  core.addColorStop(0.0, 'rgba(0, 0, 0, 0.85)');
  core.addColorStop(0.65, 'rgba(0, 0, 0, 0.45)');
  core.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a photorealistic circular automotive studio floor illumination & subtle rim halo.
 * Creates the atmospheric illuminated platform pool beneath the Audi R8 across Stages 1, 3, and 4.
 */
export function createSpotlightRingTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.49;

  // Soft silver-grey studio illumination pool
  const pool = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, radius);
  pool.addColorStop(0.0, 'rgba(235, 240, 248, 0.24)');
  pool.addColorStop(0.32, 'rgba(205, 212, 224, 0.16)');
  pool.addColorStop(0.58, 'rgba(175, 182, 195, 0.08)');
  pool.addColorStop(0.75, 'rgba(190, 198, 212, 0.05)');
  pool.addColorStop(0.81, 'rgba(238, 242, 248, 0.15)');
  pool.addColorStop(0.85, 'rgba(230, 235, 244, 0.05)');
  pool.addColorStop(1.0, 'rgba(200, 206, 218, 0.0)');

  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a radial studio floor roughness / reflection falloff map so floor reflections
 * stay crisp under the car and soften organically into the seamless cyclorama perimeter.
 */
export function createFloorAlphaFadeTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.08, cx, cx, size * 0.5);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.38, '#e8e8e8');
  grad.addColorStop(0.68, '#666666');
  grad.addColorStop(0.9, '#121212');
  grad.addColorStop(1.0, '#000000');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft bokeh sprite texture for minimal floating studio dust particles.
 */
export function createParticleSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.28, 'rgba(226, 232, 240, 0.42)');
  grad.addColorStop(0.68, 'rgba(190, 198, 212, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle hydrophobic water-beading normal map for Stage 02 (Ceramic Coating).
 * Properly calibrated for SketchUp world-scale UVs with gentle contact-angle micro-beads.
 */
export function createWaterBeadingNormalTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 128;
    data[i + 1] = 128;
    data[i + 2] = 255;
    data[i + 3] = 255;
  }

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const beadCount = 190;
  for (let b = 0; b < beadCount; b++) {
    const bx = rand() * size;
    const by = rand() * size;
    const r = 3.0 + Math.pow(rand(), 2.0) * 9.0;
    const rCeil = Math.ceil(r);

    for (let dy = -rCeil; dy <= rCeil; dy++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const distSq = dx * dx + dy * dy;
        const rSq = r * r;
        if (distSq >= rSq) continue;

        const nx = dx / r;
        const ny = dy / r;
        const nz = Math.sqrt(Math.max(0.05, 1.0 - nx * nx - ny * ny));

        const px = ((Math.round(bx) + dx) % size + size) % size;
        const py = ((Math.round(by) + dy) % size + size) % size;
        const idx = (py * size + px) * 4;

        const edge = 1.0 - Math.sqrt(distSq) / r;
        const weight = Math.min(1.0, edge * 2.6);

        data[idx] = Math.round(128 + nx * 92 * weight);
        data[idx + 1] = Math.round(128 - ny * 92 * weight);
        data[idx + 2] = Math.round(128 + nz * 127);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // Calibrated for the Audi R8's world-scale UVs (-80..+80) -> ~12cm tile repeat with zero moire
  texture.repeat.set(0.048, 0.048);
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft feathered studio softbox lightbank texture so reflections across
 * curved metallic graphite bodywork have natural photography gradient falloff (never harsh rectangles).
 */
function createSoftboxLightTexture(
  peakBrightness: number,
  warmth: [number, number, number]
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Horizontal & vertical feathered scrim
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const ny = (y / (h - 1)) * 2 - 1;
    const vy = Math.pow(Math.max(0, 1 - ny * ny), 1.8);
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1)) * 2 - 1;
      const vx = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(nx), 2.8)), 1.4);
      const val = vx * vy * peakBrightness;
      const idx = (y * w + x) * 4;
      d[idx] = Math.min(255, Math.round(val * warmth[0] * 255));
      d[idx + 1] = Math.min(255, Math.round(val * warmth[1] * 255));
      d[idx + 2] = Math.min(255, Math.round(val * warmth[2] * 255));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a high-fidelity automotive photography light-tent PMREM environment map.
 * Uses smooth feathered overhead softboxes, long sculpted side reflection strips,
 * and balanced charcoal-silver cyclorama bounce so Dark Metallic Graphite Grey paint
 * displays rich tonal depth, clear body contours, and liquid reflections.
 */
export function createAutomotiveStudioEnvMap(
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#14161a');

  // Subtle vertical studio cyclorama gradient shell inside the reflection environment
  const domeCanvas = document.createElement('canvas');
  domeCanvas.width = 64;
  domeCanvas.height = 256;
  const dCtx = domeCanvas.getContext('2d')!;
  const dGrad = dCtx.createLinearGradient(0, 0, 0, 256);
  dGrad.addColorStop(0.0, '#262a32'); // illuminated soft ceiling
  dGrad.addColorStop(0.32, '#1d2027'); // upper cyclorama
  dGrad.addColorStop(0.52, '#2d313a'); // soft horizon bounce band (sculpts side body lines!)
  dGrad.addColorStop(0.62, '#15171c'); // lower studio floor transition
  dGrad.addColorStop(1.0, '#0c0d10'); // deep floor reflection base
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 64, 256);
  const domeTex = new THREE.CanvasTexture(domeCanvas);
  domeTex.colorSpace = THREE.SRGBColorSpace;

  const domeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(28, 32, 24),
    new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide })
  );
  envScene.add(domeMesh);

  const mainSoftboxTex = createSoftboxLightTexture(1.0, [0.97, 0.98, 1.0]);
  const sideSoftboxTex = createSoftboxLightTexture(1.0, [0.94, 0.96, 1.0]);
  const warmKeyTex = createSoftboxLightTexture(1.0, [1.0, 0.97, 0.93]);

  const addSoftbox = (
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number],
    tex: THREE.CanvasTexture,
    intensity: number
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(intensity, intensity, intensity),
      transparent: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  // Large overhead automotive studio main softbox (creates smooth liquid roof & hood highlights)
  addSoftbox(14.5, 4.4, [0, 9.2, 0], [Math.PI / 2, 0, Math.PI / 2], mainSoftboxTex, 2.5);

  // Two angled upper-flank softboxes (sculpts the R8 shoulder creases and fender arches)
  addSoftbox(15.0, 2.2, [5.6, 6.8, 0], [Math.PI / 2, 0.52, Math.PI / 2], sideSoftboxTex, 1.85);
  addSoftbox(15.0, 2.2, [-5.6, 6.8, 0], [Math.PI / 2, -0.52, Math.PI / 2], sideSoftboxTex, 1.85);

  // Long low-horizon automotive strip diffusers (produces signature crisp horizon line along door & quarter panels!)
  addSoftbox(16.0, 1.35, [11.2, 2.35, 0], [0, -Math.PI / 2, 0], sideSoftboxTex, 1.45);
  addSoftbox(16.0, 1.35, [-11.2, 2.35, 0], [0, Math.PI / 2, 0], sideSoftboxTex, 1.45);

  // Front three-quarter warm key diffuser (brings out hood contours, front grille & headlight depth)
  addSoftbox(10.5, 2.8, [3.2, 4.6, 11.2], [0.22, Math.PI + 0.25, 0], warmKeyTex, 1.9);

  // Rear sculpting rim softbox (highlights rear haunches, spoiler, and tail contours)
  addSoftbox(9.5, 2.2, [-2.5, 4.4, -11.4], [-0.2, -0.2, 0], sideSoftboxTex, 1.55);

  const envRT = pmrem.fromScene(envScene, 0.032);

  // Clean up temporary environment scene assets
  domeTex.dispose();
  mainSoftboxTex.dispose();
  sideSoftboxTex.dispose();
  warmKeyTex.dispose();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();

  return envRT.texture;
}
