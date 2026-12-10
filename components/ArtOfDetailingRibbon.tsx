'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { detectWebGLCapabilities } from '@/lib/webgl-utils';

gsap.registerPlugin(ScrollTrigger);

const IMAGE_ASPECT = 1672 / 941; // Exact verified aspect ratio of the 9 supplied PNGs
const SPLINE_SAMPLES = 480;
const SEGMENTS_X = 24;
const SEGMENTS_Y = 6;
const CAMERA_FOV = 42;
const CAMERA_Z = 10;

interface DetailingImageAsset {
  id: number;
  webp: string;
  png: string;
  alt: string;
}

const DETAILING_RIBBON_IMAGES: readonly DetailingImageAsset[] = [
  {
    id: 1,
    webp: '/images/art-of-detailing/01-premium-car-wash.webp',
    png: '/images/art-of-detailing/01-premium-car-wash.png',
    alt: 'Premium Car Wash',
  },
  {
    id: 2,
    webp: '/images/art-of-detailing/02-paint-correction.webp',
    png: '/images/art-of-detailing/02-paint-correction.png',
    alt: 'Paint Correction',
  },
  {
    id: 3,
    webp: '/images/art-of-detailing/03-ceramic-coating.webp',
    png: '/images/art-of-detailing/03-ceramic-coating.png',
    alt: 'Ceramic Coating',
  },
  {
    id: 4,
    webp: '/images/art-of-detailing/04-paint-protection-film.webp',
    png: '/images/art-of-detailing/04-paint-protection-film.png',
    alt: 'Paint Protection Film',
  },
  {
    id: 5,
    webp: '/images/art-of-detailing/05-interior-detailing.webp',
    png: '/images/art-of-detailing/05-interior-detailing.png',
    alt: 'Interior Detailing',
  },
  {
    id: 6,
    webp: '/images/art-of-detailing/06-wheel-tyre-detailing.webp',
    png: '/images/art-of-detailing/06-wheel-tyre-detailing.png',
    alt: 'Wheel and Tyre Detailing',
  },
  {
    id: 7,
    webp: '/images/art-of-detailing/07-headlight-restoration.webp',
    png: '/images/art-of-detailing/07-headlight-restoration.png',
    alt: 'Headlight Restoration',
  },
  {
    id: 8,
    webp: '/images/art-of-detailing/08-hydrophobic-protection.webp',
    png: '/images/art-of-detailing/08-hydrophobic-protection.png',
    alt: 'Hydrophobic Protection',
  },
  {
    id: 9,
    webp: '/images/art-of-detailing/09-final-masterpiece.webp',
    png: '/images/art-of-detailing/09-final-masterpiece.png',
    alt: 'Final Masterpiece',
  },
] as const;

const RIBBON_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vWorldZ;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldZ = worldPos.z;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/**
 * Unlit photographic sRGB shader:
 * - Un-mirrors back-facing surfaces via gl_FrontFacing so reversed ribbon arcs stay legible
 * - Anti-aliased aspect-corrected rounded corners
 * - Subtle atmospheric depth fade into pure black in the far distance
 * - Razor-thin subtle frame rim so dark studio edges separate cleanly from pure #000000
 */
const RIBBON_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasTexture;
  uniform float uAspect;
  uniform float uRadius;
  uniform float uOpacity;
  uniform float uGridBlend;

  varying vec2 vUv;
  varying float vWorldZ;

  float roundedBoxSDF(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    // Prevent horizontal mirroring whenever the back side of the curved ribbon is visible
    vec2 sampleUv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);

    // Aspect-corrected SDF for uniform rounded corners on 16:9 image cards
    vec2 centered = (vUv - 0.5) * vec2(uAspect, 1.0);
    vec2 halfExtents = vec2(0.5 * uAspect, 0.5);
    float dist = roundedBoxSDF(centered, halfExtents, uRadius);

    float aa = max(fwidth(dist), 0.0022);
    float cornerMask = 1.0 - smoothstep(-aa, aa, dist);
    if (cornerMask < 0.004) discard;

    vec4 texColor = uHasTexture > 0.5
      ? texture2D(uMap, sampleUv)
      : vec4(0.06, 0.06, 0.065, 1.0);

    // Subtle depth dimming only when deep in the distant background; 100% full fidelity in foreground & final grid
    float depthFade = mix(smoothstep(-18.5, -5.5, vWorldZ), 1.0, uGridBlend);
    float backDim = gl_FrontFacing ? 1.0 : mix(0.84, 1.0, uGridBlend);
    vec3 color = texColor.rgb * depthFade * backDim;

    // Subtle 1px hairline border so dark image edges remain subtly defined on pure black
    float rimWidth = max(aa * 1.45, 0.0045);
    float rim = smoothstep(-rimWidth * 1.8, -rimWidth * 0.2, dist) * cornerMask;
    color = mix(color, color + vec3(0.085), rim * (0.5 + 0.35 * uGridBlend));

    float alpha = cornerMask * uOpacity * mix(smoothstep(-19.5, -11.0, vWorldZ), 1.0, uGridBlend);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

interface SplineLUT {
  count: number;
  totalLength: number;
  pos: Float32Array;
  tangent: Float32Array;
  up: Float32Array;
  normal: Float32Array;
}

interface GridSlot {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CardRig {
  mesh: THREE.Mesh;
  geometry: THREE.PlaneGeometry;
  material: THREE.ShaderMaterial;
  baseLx: Float32Array;
  baseLy: Float32Array;
  vertexCount: number;
}

const emptySubscribe = () => () => {};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.00001, edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Builds the fixed 3D spatial rail and precomputes uniform arc-length frames.
 * Uses a world-up stabilized parallel frame so images never flip upside-down.
 */
function buildSplineLUT(aspect: number): SplineLUT {
  const sx = Math.min(1.08, Math.max(0.46, aspect / 1.52));
  const sy = aspect < 0.85 ? 0.92 : 1.0;
  const sz = aspect < 0.85 ? 0.82 : 1.0;

  const points = [
    // Lower distant entrance
    new THREE.Vector3(4.0 * sx, -5.6 * sy, -15.0 * sz),
    new THREE.Vector3(6.6 * sx, -3.45 * sy, -7.2 * sz),
    // Approaching foreground right
    new THREE.Vector3(5.6 * sx, -1.45 * sy, 0.85 * sz),
    // Broad shallow near-camera hero arc (right-center -> left-center)
    new THREE.Vector3(1.95 * sx, -0.45 * sy, 3.45 * sz),
    new THREE.Vector3(-2.35 * sx, 0.12 * sy, 3.2 * sz),
    // Wide left spatial turn rising gracefully into depth
    new THREE.Vector3(-6.1 * sx, 1.35 * sy, -0.8 * sz),
    // Elevated mid-distant spiral pass gliding visibly across upper depth behind foreground
    new THREE.Vector3(-3.2 * sx, 2.55 * sy, -6.0 * sz),
    new THREE.Vector3(3.1 * sx, 3.3 * sy, -7.8 * sz),
    // Upper distant spiral exit
    new THREE.Vector3(6.0 * sx, 4.35 * sy, -12.2 * sz),
    new THREE.Vector3(1.4 * sx, 6.25 * sy, -18.0 * sz),
  ];

  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const totalLength = curve.getLength();

  const count = SPLINE_SAMPLES;
  const pos = new Float32Array(count * 3);
  const tangent = new Float32Array(count * 3);
  const up = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);

  const worldUp = new THREE.Vector3(0, 1, 0);
  const tmpP = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    curve.getPointAt(u, tmpP);
    curve.getTangentAt(u, tmpT).normalize();

    // Stabilized world-up frame: normal = normalize(worldUp × tangent), binormal = tangent × normal
    tmpN.crossVectors(worldUp, tmpT);
    if (tmpN.lengthSq() < 1e-5) {
      tmpN.set(0, 0, 1);
    } else {
      tmpN.normalize();
    }
    tmpB.crossVectors(tmpT, tmpN).normalize();

    const o = i * 3;
    pos[o] = tmpP.x;
    pos[o + 1] = tmpP.y;
    pos[o + 2] = tmpP.z;

    tangent[o] = tmpT.x;
    tangent[o + 1] = tmpT.y;
    tangent[o + 2] = tmpT.z;

    up[o] = tmpB.x;
    up[o + 1] = tmpB.y;
    up[o + 2] = tmpB.z;

    normal[o] = tmpN.x;
    normal[o + 1] = tmpN.y;
    normal[o + 2] = tmpN.z;
  }

  return { count, totalLength, pos, tangent, up, normal };
}

function sampleSplineLUT(
  lut: SplineLUT,
  uRaw: number,
  outPos: THREE.Vector3,
  outTangent: THREE.Vector3,
  outUp: THREE.Vector3,
  outNormal: THREE.Vector3
) {
  const maxIdx = lut.count - 1;
  const u = Math.max(0, Math.min(1, uRaw));
  const f = u * maxIdx;
  const i0 = Math.min(maxIdx - 1, Math.floor(f));
  const i1 = i0 + 1;
  const t = f - i0;
  const o0 = i0 * 3;
  const o1 = i1 * 3;

  outPos.set(
    lut.pos[o0] + (lut.pos[o1] - lut.pos[o0]) * t,
    lut.pos[o0 + 1] + (lut.pos[o1 + 1] - lut.pos[o0 + 1]) * t,
    lut.pos[o0 + 2] + (lut.pos[o1 + 2] - lut.pos[o0 + 2]) * t
  );

  // Smooth linear extrapolation beyond spline ends so entering/exiting cards never bunch up
  if (uRaw < 0 || uRaw > 1) {
    const ext = (uRaw < 0 ? uRaw : uRaw - 1) * lut.totalLength;
    const edgeOffset = uRaw < 0 ? 0 : maxIdx * 3;
    outPos.x += lut.tangent[edgeOffset] * ext;
    outPos.y += lut.tangent[edgeOffset + 1] * ext;
    outPos.z += lut.tangent[edgeOffset + 2] * ext;
  }

  outTangent
    .set(
      lut.tangent[o0] + (lut.tangent[o1] - lut.tangent[o0]) * t,
      lut.tangent[o0 + 1] + (lut.tangent[o1 + 1] - lut.tangent[o0 + 1]) * t,
      lut.tangent[o0 + 2] + (lut.tangent[o1 + 2] - lut.tangent[o0 + 2]) * t
    )
    .normalize();

  outUp
    .set(
      lut.up[o0] + (lut.up[o1] - lut.up[o0]) * t,
      lut.up[o0 + 1] + (lut.up[o1 + 1] - lut.up[o0 + 1]) * t,
      lut.up[o0 + 2] + (lut.up[o1 + 2] - lut.up[o0 + 2]) * t
    )
    .normalize();

  outNormal
    .set(
      lut.normal[o0] + (lut.normal[o1] - lut.normal[o0]) * t,
      lut.normal[o0 + 1] + (lut.normal[o1 + 1] - lut.normal[o0 + 1]) * t,
      lut.normal[o0 + 2] + (lut.normal[o1 + 2] - lut.normal[o0 + 2]) * t
    )
    .normalize();
}

/**
 * Computes responsive world-space final gallery slots on the z = 0 plane:
 * - Desktop & landscape tablet: symmetrical 3x3 equal-sized grid clearing the fixed navbar
 * - Portrait mobile: readable 2-column grid (4 rows of 2 + centered final 9th image)
 */
function computeGridSlots(viewportW: number, viewportH: number): GridSlot[] {
  const aspect = viewportW / Math.max(1, viewportH);
  const viewH = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV * 0.5));
  const viewW = viewH * aspect;

  // Preserve breathing room below the existing fixed website navbar
  const topClearPx = viewportW >= 640 ? 92 : 76;
  const topMargin = (topClearPx / Math.max(1, viewportH)) * viewH + 0.14;
  const bottomMargin = viewportW >= 640 ? 0.34 : 0.28;
  const sideMargin = viewW * (viewportW >= 1024 ? 0.048 : 0.042);

  const availW = Math.max(0.5, viewW - sideMargin * 2);
  const availH = Math.max(0.5, viewH - topMargin - bottomMargin);
  const centerY = (bottomMargin - topMargin) * 0.5;

  const isPortraitMobile = viewportW < 768 && aspect < 0.95;
  const slots: GridSlot[] = [];

  if (!isPortraitMobile) {
    const cols = 3;
    const rows = 3;
    const gapX = availW * 0.022;
    const gapY = availH * 0.028;

    const maxWFromCols = (availW - gapX * (cols - 1)) / cols;
    const maxWFromRows = ((availH - gapY * (rows - 1)) / rows) * IMAGE_ASPECT;
    const cellW = Math.min(maxWFromCols, maxWFromRows);
    const cellH = cellW / IMAGE_ASPECT;

    const totalW = cols * cellW + (cols - 1) * gapX;
    const totalH = rows * cellH + (rows - 1) * gapY;

    for (let i = 0; i < DETAILING_RIBBON_IMAGES.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = -totalW * 0.5 + cellW * 0.5 + col * (cellW + gapX);
      const y = centerY + totalH * 0.5 - cellH * 0.5 - row * (cellH + gapY);
      slots.push({ x, y, width: cellW, height: cellH });
    }
  } else {
    // Portrait mobile: 4 rows of 2 + 1 centered crowning frame so every image stays crisp & readable
    const cols = 2;
    const rows = 5;
    const gapX = availW * 0.036;
    const gapY = availH * 0.02;

    const maxWFromCols = (availW - gapX * (cols - 1)) / cols;
    const maxWFromRows = ((availH - gapY * (rows - 1)) / rows) * IMAGE_ASPECT;
    const cellW = Math.min(maxWFromCols, maxWFromRows);
    const cellH = cellW / IMAGE_ASPECT;

    const totalW = cols * cellW + (cols - 1) * gapX;
    const totalH = rows * cellH + (rows - 1) * gapY;

    for (let i = 0; i < DETAILING_RIBBON_IMAGES.length; i++) {
      const isLast = i === DETAILING_RIBBON_IMAGES.length - 1;
      const col = isLast ? 0 : i % cols;
      const row = isLast ? 4 : Math.floor(i / cols);
      const x = isLast ? 0 : -totalW * 0.5 + cellW * 0.5 + col * (cellW + gapX);
      const y = centerY + totalH * 0.5 - cellH * 0.5 - row * (cellH + gapY);
      slots.push({ x, y, width: cellW, height: cellH });
    }
  }

  return slots;
}

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function ArtOfDetailingRibbon() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);

  const [runtimeWebGLError, setRuntimeWebGLError] = useState(false);

  const webglSupported = isClient ? detectWebGLCapabilities().supported : true;
  const useStaticFallback =
    isClient && (prefersReducedMotion || !webglSupported || runtimeWebGLError);

  useEffect(() => {
    if (!isClient || useStaticFallback) return;

    const caps = detectWebGLCapabilities();
    const section = sectionRef.current;
    const stage = stageRef.current;
    const host = canvasHostRef.current;
    if (!section || !stage || !host) return;

    // Local isolated animation state (zero React state updates per animation frame)
    let targetProgress = 0;
    let smoothProgress = 0;
    let isSectionActive = false;
    let isNearSection = false;
    let isTabHidden = document.hidden;
    let isDisposed = false;
    let initialized = false;
    let texturesRequested = false;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let splineLUT: SplineLUT | null = null;
    let gridSlots: GridSlot[] = [];
    let cardRigs: CardRig[] = [];
    const loadedTextures: THREE.Texture[] = [];

    let rafId = 0;
    let softwareTimerId = 0;
    let softwareSettleTicks = 0;
    let lastFrameTime = performance.now();

    // Pre-allocated math objects (zero GC allocations inside render loop)
    const _centerPos = new THREE.Vector3();
    const _centerTan = new THREE.Vector3();
    const _centerUp = new THREE.Vector3();
    const _centerNorm = new THREE.Vector3();
    const _centerRight = new THREE.Vector3();
    const _vertPos = new THREE.Vector3();
    const _vertTan = new THREE.Vector3();
    const _vertUp = new THREE.Vector3();
    const _vertNorm = new THREE.Vector3();
    const _delta = new THREE.Vector3();
    const _localRibbon = new THREE.Vector3();
    const _localMixed = new THREE.Vector3();
    const _curCenter = new THREE.Vector3();
    const _basisMatrix = new THREE.Matrix4();
    const _ribbonQuat = new THREE.Quaternion();
    const _mixedQuat = new THREE.Quaternion();
    const _identityQuat = new THREE.Quaternion();

    const updateLayoutMetrics = () => {
      if (!renderer || !camera || !stage) return;
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      const aspect = width / height;

      const maxDpr = caps.isSoftwareGl ? 1 : caps.isMobile ? 1.5 : 2;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height, false);

      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      splineLUT = buildSplineLUT(aspect);
      gridSlots = computeGridSlots(width, height);

      if (caps.isSoftwareGl) {
        softwareSettleTicks = 6;
      }
    };

    const loadAllTextures = () => {
      if (texturesRequested || !renderer || cardRigs.length === 0) return;
      texturesRequested = true;

      const loader = new THREE.TextureLoader();
      const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      DETAILING_RIBBON_IMAGES.forEach((asset, idx) => {
        const applyTexture = (tex: THREE.Texture) => {
          if (isDisposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = maxAniso;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.generateMipmaps = true;
          tex.needsUpdate = true;

          loadedTextures.push(tex);
          const rig = cardRigs[idx];
          if (rig) {
            rig.material.uniforms.uMap.value = tex;
            rig.material.uniforms.uHasTexture.value = 1;
          }
          if (caps.isSoftwareGl) {
            softwareSettleTicks = Math.max(softwareSettleTicks, 4);
            renderFrame(0.016, true);
          }
        };

        loader.load(
          asset.webp,
          applyTexture,
          undefined,
          () => {
            if (isDisposed) return;
            loader.load(asset.png, applyTexture);
          }
        );
      });
    };

    const initWebGL = () => {
      if (initialized || isDisposed) return;
      initialized = true;

      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !caps.isSoftwareGl,
          alpha: false,
          powerPreference: 'high-performance',
          stencil: false,
          depth: true,
        });
      } catch {
        setRuntimeWebGLError(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(0x000000, 1);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      host.appendChild(renderer.domElement);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setRuntimeWebGLError(true);
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x000000);

      camera = new THREE.PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.1, 100);
      camera.position.set(0, 0, CAMERA_Z);
      camera.lookAt(0, 0, 0);

      // Build 9 subdivided ribbon card meshes with pre-cached local vertex coordinates
      cardRigs = DETAILING_RIBBON_IMAGES.map(() => {
        const geometry = new THREE.PlaneGeometry(1, 1, SEGMENTS_X, SEGMENTS_Y);
        const posAttr = geometry.attributes.position as THREE.BufferAttribute;
        const vertexCount = posAttr.count;
        const baseLx = new Float32Array(vertexCount);
        const baseLy = new Float32Array(vertexCount);

        for (let v = 0; v < vertexCount; v++) {
          baseLx[v] = posAttr.getX(v);
          baseLy[v] = posAttr.getY(v);
        }

        const material = new THREE.ShaderMaterial({
          vertexShader: RIBBON_VERTEX_SHADER,
          fragmentShader: RIBBON_FRAGMENT_SHADER,
          uniforms: {
            uMap: { value: null },
            uHasTexture: { value: 0 },
            uAspect: { value: IMAGE_ASPECT },
            uRadius: { value: 0.036 },
            uOpacity: { value: 1 },
            uGridBlend: { value: 0 },
          },
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: true,
          depthTest: true,
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        scene!.add(mesh);

        return { mesh, geometry, material, baseLx, baseLy, vertexCount };
      });

      updateLayoutMetrics();
      loadAllTextures();
      renderFrame(0.016, true);
    };

    const updateRibbonGeometry = (p: number) => {
      if (!splineLUT || gridSlots.length === 0 || cardRigs.length === 0) return;

      const aspect = camera ? camera.aspect : 16 / 9;
      const isPortrait = aspect < 0.85;

      // Responsive ribbon strip card dimensions preserving exact 16:9 ratio
      const cardW = isPortrait ? 1.88 : Math.min(3.45, Math.max(2.65, aspect * 2.15));
      const cardH = cardW / IMAGE_ASPECT;
      const cardGap = isPortrait ? 0.16 : 0.24;

      const cardWidthU = cardW / splineLUT.totalLength;
      const cardStepU = (cardW + cardGap) / splineLUT.totalLength;

      // Stage A..C continuous travel along fixed rail:
      // At p=0, lead card is already gently entering from the lower distant curve (zero blank screen)
      // By p=0.85, card 9 finishes its glorious foreground hero pass before landing in slot 9
      const leadU = THREE.MathUtils.lerp(0.155, 1.075, p);

      // Gentle entrance opacity ramp only for the earliest trail, keeping Stage A immediately visible
      const ribbonCount = cardRigs.length;

      for (let i = 0; i < ribbonCount; i++) {
        const rig = cardRigs[i];
        const slot = gridSlots[i];
        const uCenter = leadU - i * cardStepU;

        // Stage D (70% - 90%): Individual staggered peel-off from ribbon into final 3x3 / 2-col grid
        const detachStart = 0.68 + i * 0.0175;
        const detachEnd = detachStart + 0.088;
        const gridT = smootherstep(detachStart, detachEnd, p);

        // Freeze ribbon center slightly once a card detaches past 0.45 so it glides cleanly into its slot
        const effectiveU = THREE.MathUtils.lerp(
          uCenter,
          Math.min(0.84, Math.max(0.24, uCenter)),
          gridT * 0.65
        );

        sampleSplineLUT(
          splineLUT,
          effectiveU,
          _centerPos,
          _centerTan,
          _centerUp,
          _centerNorm
        );

        // Card's local right vector on the ribbon: -tangent (matches near pass left-to-right orientation)
        _centerRight.copy(_centerTan).negate();

        // Build ribbon center rotation quaternion -> SLERP smoothly to Identity (flat camera-facing grid)
        _basisMatrix.makeBasis(_centerRight, _centerUp, _centerNorm);
        _ribbonQuat.setFromRotationMatrix(_basisMatrix);
        _mixedQuat.copy(_ribbonQuat).slerp(_identityQuat, gridT);

        // Graceful arched 3D center trajectory from spline rail to exact grid slot (z = 0)
        const arcLiftZ = Math.sin(gridT * Math.PI) * (1.25 - (i % 3) * 0.18);
        _curCenter.set(
          THREE.MathUtils.lerp(_centerPos.x, slot.x, gridT),
          THREE.MathUtils.lerp(_centerPos.y, slot.y, gridT),
          THREE.MathUtils.lerp(_centerPos.z, 0, gridT) + arcLiftZ
        );

        const posAttr = rig.geometry.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const { baseLx, baseLy, vertexCount } = rig;

        for (let v = 0; v < vertexCount; v++) {
          const lx = baseLx[v];
          const ly = baseLy[v];

          // When fully settled in the final gallery, fast-path directly to crisp flat plane
          if (gridT >= 0.9995) {
            const idx3 = v * 3;
            arr[idx3] = slot.x + lx * slot.width;
            arr[idx3 + 1] = slot.y + ly * slot.height;
            arr[idx3 + 2] = 0;
            continue;
          }

          // Sample curved ribbon point along the fixed spline for this vertex
          const uVert = effectiveU - lx * cardWidthU;
          sampleSplineLUT(splineLUT, uVert, _vertPos, _vertTan, _vertUp, _vertNorm);

          _vertPos.x += _vertUp.x * (ly * cardH);
          _vertPos.y += _vertUp.y * (ly * cardH);
          _vertPos.z += _vertUp.z * (ly * cardH);

          // Express curved vertex in the card's own local basis so quaternion SLERP unbends & turns cleanly
          _delta.subVectors(_vertPos, _centerPos);
          _localRibbon.set(
            _delta.dot(_centerRight),
            _delta.dot(_centerUp),
            _delta.dot(_centerNorm)
          );

          // Smoothly flatten curvature (z -> 0) and resize from ribbon dimensions to grid cell dimensions
          _localMixed.set(
            THREE.MathUtils.lerp(_localRibbon.x, lx * slot.width, gridT),
            THREE.MathUtils.lerp(_localRibbon.y, ly * slot.height, gridT),
            _localRibbon.z * (1 - gridT)
          );

          _localMixed.applyQuaternion(_mixedQuat);

          const idx3 = v * 3;
          arr[idx3] = _curCenter.x + _localMixed.x;
          arr[idx3 + 1] = _curCenter.y + _localMixed.y;
          arr[idx3 + 2] = _curCenter.z + _localMixed.z;
        }

        posAttr.needsUpdate = true;

        // Subtle visibility envelope for cards not yet entered from far offscreen start
        const enteredAlpha = Math.max(gridT, smootherstep(-0.08, 0.04, effectiveU));
        rig.material.uniforms.uOpacity.value = enteredAlpha;
        rig.material.uniforms.uGridBlend.value = gridT;
        rig.material.uniforms.uRadius.value = THREE.MathUtils.lerp(0.036, 0.024, gridT);
        rig.mesh.renderOrder = gridT > 0.5 ? 10 + i : i;
      }
    };

    const renderFrame = (dt: number, force = false) => {
      if (isDisposed || !renderer || !scene || !camera) return;

      const diff = targetProgress - smoothProgress;
      if (caps.isSoftwareGl) {
        smoothProgress += diff * 0.55;
        if (Math.abs(targetProgress - smoothProgress) < 0.002) {
          smoothProgress = targetProgress;
        }
      } else {
        const lambda = 7.5;
        smoothProgress = THREE.MathUtils.damp(smoothProgress, targetProgress, lambda, dt);
        if (Math.abs(targetProgress - smoothProgress) < 0.00015) {
          smoothProgress = targetProgress;
        }
      }

      if (!force && Math.abs(diff) < 0.0001 && !caps.isSoftwareGl) {
        // Still keep geometry synchronized cleanly without redundant heavy work
        return;
      }

      updateRibbonGeometry(smoothProgress);
      renderer.render(scene, camera);
    };

    const startHardwareLoop = () => {
      if (rafId || isDisposed) return;
      lastFrameTime = performance.now();
      let idleFrames = 0;

      const loop = (now: number) => {
        if (isDisposed || !isSectionActive || isTabHidden) {
          rafId = 0;
          return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;

        const moving = Math.abs(targetProgress - smoothProgress) > 0.00015;
        if (moving || idleFrames < 4) {
          renderFrame(dt, true);
          idleFrames = moving ? 0 : idleFrames + 1;
        }

        rafId = window.requestAnimationFrame(loop);
      };

      rafId = window.requestAnimationFrame(loop);
    };

    const stopHardwareLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const scheduleSoftwareTick = () => {
      if (softwareTimerId || isDisposed) return;
      const tick = () => {
        softwareTimerId = 0;
        if (isDisposed || !isSectionActive || isTabHidden) return;
        const moving = Math.abs(targetProgress - smoothProgress) > 0.002;
        if (moving || softwareSettleTicks > 0) {
          if (softwareSettleTicks > 0) softwareSettleTicks -= 1;
          renderFrame(0.05, true);
          softwareTimerId = window.setTimeout(tick, 120);
        }
      };
      softwareTimerId = window.setTimeout(tick, 60);
    };

    // Preload textures & lazily initialize WebGL as the user approaches the section
    const preloadObserver = new IntersectionObserver(
      ([entry]) => {
        isNearSection = entry.isIntersecting;
        if (isNearSection) {
          initWebGL();
          loadAllTextures();
        }
      },
      { rootMargin: '900px 0px' }
    );
    preloadObserver.observe(section);

    // Activate/pause the WebGL render loop strictly when this section is visible
    const activeObserver = new IntersectionObserver(
      ([entry]) => {
        isSectionActive = entry.isIntersecting;
        if (isSectionActive) {
          initWebGL();
          if (caps.isSoftwareGl) {
            softwareSettleTicks = Math.max(softwareSettleTicks, 4);
            scheduleSoftwareTick();
          } else {
            renderFrame(0.016, true);
            startHardwareLoop();
          }
        } else {
          stopHardwareLoop();
          if (softwareTimerId) {
            window.clearTimeout(softwareTimerId);
            softwareTimerId = 0;
          }
        }
      },
      { rootMargin: '120px 0px' }
    );
    activeObserver.observe(section);

    // Isolated GSAP ScrollTrigger bound strictly to this section's own bounds (0 -> 1)
    const gsapCtx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          targetProgress = clamp01(self.progress);
          if (!initialized && isNearSection) {
            initWebGL();
          }
          if (caps.isSoftwareGl && isSectionActive) {
            softwareSettleTicks = Math.max(softwareSettleTicks, 5);
            scheduleSoftwareTick();
          } else if (isSectionActive && !rafId && !isTabHidden) {
            startHardwareLoop();
          }
        },
      });
    }, sectionRef);

    const onResize = () => {
      updateLayoutMetrics();
      if (initialized) {
        renderFrame(0.016, true);
      }
      ScrollTrigger.refresh();
    };

    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        stopHardwareLoop();
      } else if (isSectionActive && !caps.isSoftwareGl) {
        startHardwareLoop();
      }
    };

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      isDisposed = true;
      stopHardwareLoop();
      if (softwareTimerId) {
        window.clearTimeout(softwareTimerId);
      }
      preloadObserver.disconnect();
      activeObserver.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      gsapCtx.revert();

      cardRigs.forEach((rig) => {
        rig.geometry.dispose();
        rig.material.dispose();
      });
      loadedTextures.forEach((tex) => tex.dispose());
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) {
          host.removeChild(renderer.domElement);
        }
      }
    };
  }, [isClient, useStaticFallback]);

  // Accessible static pure-black gallery fallback for reduced-motion or unsupported WebGL devices
  if (useStaticFallback) {
    return (
      <section
        id="art-of-detailing"
        aria-label="The Art of Detailing"
        className="relative w-full bg-black px-5 pt-24 pb-16 sm:px-8 lg:px-12"
      >
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {DETAILING_RIBBON_IMAGES.map((img) => (
            <div
              key={img.id}
              className="relative aspect-video w-full overflow-hidden rounded-[6px] border border-white/10 bg-black"
            >
              <Image
                src={img.webp}
                alt={img.alt}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      id="art-of-detailing"
      aria-label="The Art of Detailing"
      className="relative w-full bg-black h-[380vh] md:h-[480vh] lg:h-[560vh]"
    >
      {/* Seamless pure-black handoff at the top seam from the obsidian hero studio */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-[#080808] to-transparent"
      />

      {/* Isolated sticky full-screen pure-black cinematic WebGL stage — zero text, zero UI chrome */}
      <div
        ref={stageRef}
        className="sticky top-0 left-0 h-[100dvh] w-full overflow-hidden bg-black"
      >
        <div ref={canvasHostRef} className="h-full w-full bg-black" />
      </div>
    </section>
  );
}
