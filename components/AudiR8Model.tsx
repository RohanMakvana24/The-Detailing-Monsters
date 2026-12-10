'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MODEL_CONFIG } from '@/lib/config';
import { scrollStore, updateAssetLoadState } from '@/lib/scroll-store';
import {
  createWaterBeadingNormalTexture,
  detectWebGLCapabilities,
} from '@/lib/webgl-utils';

interface AudiR8ModelProps {
  onModelReady?: () => void;
  onModelError?: (message: string) => void;
}

const PPF_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position + normal * 0.0024, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PPF_FRAGMENT_SHADER = /* glsl */ `
  uniform float uIntensity;
  uniform float uSweepZ;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  varying vec3 vViewDir;

  void main() {
    if (uIntensity <= 0.001) discard;

    float ndv = max(dot(normalize(vWorldNormal), normalize(vViewDir)), 0.0);
    float fresnel = pow(1.0 - ndv, 3.0);

    // Subtle self-healing optical urethane membrane sweeping smoothly from front (+2.3m) to rear (-2.3m)
    float covered = smoothstep(uSweepZ - 0.65, uSweepZ + 0.1, vWorldPosition.z);
    float leadingEdge = exp(-pow((vWorldPosition.z - uSweepZ) * 3.8, 2.0));

    float filmSheen = covered * (0.035 + fresnel * 0.22);
    float edgeHighlight = leadingEdge * (0.24 + fresnel * 0.34);

    vec3 silverCoat = vec3(0.88, 0.91, 0.96);
    vec3 specularEdge = vec3(0.98, 0.99, 1.0);
    vec3 finalColor = mix(silverCoat, specularEdge, clamp(leadingEdge + fresnel * 0.55, 0.0, 1.0));

    float alpha = (filmSheen + edgeHighlight) * uIntensity;
    gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 0.44));
  }
`;

const BRAKE_DISC_NAMES = new Set<string>(MODEL_CONFIG.specificMeshes.brakeDiscs);
const BRAKE_CALIPER_NAMES = new Set<string>(MODEL_CONFIG.specificMeshes.brakeCalipers);
const _normalScaleTarget = new THREE.Vector2(0, 0);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export default function AudiR8Model({
  onModelReady,
  onModelError,
}: AudiR8ModelProps) {
  const getThree = useThree((s) => s.get);
  const [modelGroup, setModelGroup] = useState<THREE.Group | null>(null);

  const bodyPaintMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const headlightLedMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const ppfMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const ppfGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    let isCancelled = false;
    const { gl, invalidate } = getThree();
    const caps = detectWebGLCapabilities();
    const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), caps.maxAnisotropy);

    THREE.Cache.enabled = true;

    const disposableTextures: THREE.Texture[] = [];
    const disposableMaterials: THREE.Material[] = [];
    const disposableGeometries: THREE.BufferGeometry[] = [];

    const textureLoader = new THREE.TextureLoader();

    // Calibrated repeat factors for SketchUp world-scale UVs (spanning roughly -80..+80)
    const loadColorTexture = (url: string, repeatScale: number): THREE.Texture => {
      const tex = textureLoader.load(url, (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.repeat.set(repeatScale, repeatScale);
        loaded.anisotropy = maxAniso;
        loaded.needsUpdate = true;
        invalidate();
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatScale, repeatScale);
      tex.anisotropy = maxAniso;
      disposableTextures.push(tex);
      return tex;
    };

    const aluminum2Tex = loadColorTexture(MODEL_CONFIG.textures.aluminum2, 0.04);
    const grilleTex = loadColorTexture(MODEL_CONFIG.textures.grille, 0.08);
    const carbonTrimTex = loadColorTexture(MODEL_CONFIG.textures.trim, 0.038);
    const waterBeadingNormalTex = createWaterBeadingNormalTexture();
    waterBeadingNormalTex.anisotropy = maxAniso;
    disposableTextures.push(waterBeadingNormalTex);

    // 01. Dark Metallic Graphite Grey Automotive Body Paint (Gunmetal Metallic + Deep Clearcoat)
    const bodyPaintMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_DarkMetallicGraphite_Paint',
      color: new THREE.Color('#45494E'),
      metalness: 0.82,
      roughness: 0.25,
      clearcoat: 0.96,
      clearcoatRoughness: 0.12,
      clearcoatNormalMap: waterBeadingNormalTex,
      clearcoatNormalScale: new THREE.Vector2(0, 0),
      reflectivity: 0.92,
      ior: 1.54,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide,
      shadowSide: THREE.FrontSide,
    });
    bodyPaintMatRef.current = bodyPaintMat;

    // 02. Gloss Clearcoated Carbon Fiber Sideblades & Rear Wing (original trim.jpg weave)
    const carbonFiberMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_CarbonFiber_Sideblade',
      color: new THREE.Color('#c2c7cf'),
      map: carbonTrimTex,
      metalness: 0.28,
      roughness: 0.3,
      clearcoat: 0.95,
      clearcoatRoughness: 0.11,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
      shadowSide: THREE.FrontSide,
    });

    // 03. Piano Gloss Black Exterior Trim (mirror housings, window surrounds, rear louvers)
    const glossBlackTrimMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_PianoBlack_Trim',
      color: new THREE.Color('#1a1c20'),
      metalness: 0.52,
      roughness: 0.15,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
      shadowSide: THREE.FrontSide,
    });

    // 04. Satin Matte Architectural Trim (diffuser, front splitter, intake ducts, weather seals)
    const matteBlackTrimMat = new THREE.MeshStandardMaterial({
      name: 'TDM_Matte_Trim',
      color: new THREE.Color('#1f2126'),
      metalness: 0.15,
      roughness: 0.74,
      envMapIntensity: 0.72,
      side: THREE.DoubleSide,
      shadowSide: THREE.FrontSide,
    });

    // 05. Forged Machined Metallic Alloy Wheels
    const alloyWheelMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_Machined_Alloy_Wheel',
      color: new THREE.Color('#cfd4dc'),
      metalness: 0.9,
      roughness: 0.2,
      clearcoat: 0.45,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.75,
    });

    // 06. Realistic Vulcanized Rubber Tires (natural charcoal sidewall, never crushed black)
    const tireRubberMat = new THREE.MeshStandardMaterial({
      name: 'TDM_Vulcanized_Rubber_Tire',
      color: new THREE.Color('#1f2126'),
      metalness: 0.03,
      roughness: 0.84,
      envMapIntensity: 0.45,
    });

    // 07. Ventilated Steel Brake Discs (individually mapped to rotor meshes)
    const brakeDiscMat = new THREE.MeshStandardMaterial({
      name: 'TDM_Steel_Brake_Disc',
      color: new THREE.Color('#9ea4ae'),
      metalness: 0.92,
      roughness: 0.27,
      envMapIntensity: 1.55,
    });

    // 08. Performance Anodized Brake Calipers (individually mapped to caliper meshes)
    const brakeCaliperMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_Titanium_Brake_Caliper',
      color: new THREE.Color('#5a5f68'),
      metalness: 0.76,
      roughness: 0.28,
      clearcoat: 0.7,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.4,
    });

    // 09. Mirror Chrome Badges, Rings & Exhaust Accents
    const chromeMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_Mirror_Chrome',
      color: new THREE.Color('#eef1f5'),
      metalness: 0.96,
      roughness: 0.08,
      clearcoat: 0.4,
      envMapIntensity: 2.0,
    });

    // 10. Brushed Aluminum Structural & Exhaust Hardware
    const aluminum1Mat = new THREE.MeshStandardMaterial({
      name: 'TDM_Brushed_Aluminum_1',
      color: new THREE.Color('#c2c7d0'),
      metalness: 0.88,
      roughness: 0.25,
      envMapIntensity: 1.65,
    });

    const aluminum2Mat = new THREE.MeshStandardMaterial({
      name: 'TDM_Brushed_Aluminum_2',
      color: new THREE.Color('#c6cbd4'),
      map: aluminum2Tex,
      metalness: 0.85,
      roughness: 0.3,
      envMapIntensity: 1.5,
    });

    // 11. Mechanical Chassis & Suspension Metal
    const metal1Mat = new THREE.MeshStandardMaterial({
      name: 'TDM_Mechanical_Steel',
      color: new THREE.Color('#848a94'),
      metalness: 0.86,
      roughness: 0.3,
      envMapIntensity: 1.4,
    });

    const metal2Mat = new THREE.MeshStandardMaterial({
      name: 'TDM_Dark_Mechanical_Hardware',
      color: new THREE.Color('#3b3f47'),
      metalness: 0.78,
      roughness: 0.38,
      envMapIntensity: 1.15,
    });

    // 12. Hexagonal Front & Side Air-Intake Grille (original grille.jpg preserved)
    const grilleMat = new THREE.MeshStandardMaterial({
      name: 'TDM_Hex_Grille',
      color: new THREE.Color('#747982'),
      map: grilleTex,
      metalness: 0.46,
      roughness: 0.42,
      envMapIntensity: 1.05,
      side: THREE.DoubleSide,
    });

    // 13. Realistic Lightly Tinted Window Glass & Windshield (reveals cabin interior cleanly)
    const windowGlassMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_Smoked_Automotive_Glass',
      color: new THREE.Color('#1d242b'),
      metalness: 0.1,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.48,
      envMapIntensity: 1.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 14. Clear Polycarbonate Headlamp & Taillamp Lenses
    const lampGlassMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_Headlamp_Polycarbonate',
      color: new THREE.Color('#e2e8f0'),
      metalness: 0.05,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.22,
      envMapIntensity: 1.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 15. Optical Headlight Projectors & Crisp White LED DRLs
    const projectorGlassMat = new THREE.MeshStandardMaterial({
      name: 'TDM_Projector_Optic',
      color: new THREE.Color('#e8eef8'),
      emissive: new THREE.Color('#dce8ff'),
      emissiveIntensity: 0.95,
      metalness: 0.22,
      roughness: 0.08,
      envMapIntensity: 1.8,
    });

    const headlightLedMat = new THREE.MeshStandardMaterial({
      name: 'TDM_White_LED_DRL',
      color: new THREE.Color('#ffffff'),
      emissive: new THREE.Color('#f5f9ff'),
      emissiveIntensity: 2.3,
      metalness: 0.1,
      roughness: 0.1,
      toneMapped: false,
    });
    headlightLedMatRef.current = headlightLedMat;

    // 16. Deep Ruby Rear Taillights & Audi Sport Badge
    const taillightRedMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_Ruby_Taillight',
      color: new THREE.Color('#961018'),
      emissive: new THREE.Color('#c81e28'),
      emissiveIntensity: 0.82,
      metalness: 0.22,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.65,
    });

    const redBadgeMat = new THREE.MeshPhysicalMaterial({
      name: 'TDM_AudiSport_Red',
      color: new THREE.Color('#c81424'),
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 0.9,
      envMapIntensity: 1.4,
    });

    // 17. Detailed Cabin Interior (Nappa Leather Seats, Dashboard, Headliner)
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      name: 'TDM_Cabin_Leather_Dark',
      color: new THREE.Color('#23252a'),
      metalness: 0.05,
      roughness: 0.76,
      envMapIntensity: 0.55,
      side: THREE.DoubleSide,
    });

    const interiorLightMat = new THREE.MeshStandardMaterial({
      name: 'TDM_Cabin_Contrast_Seats',
      color: new THREE.Color('#8a8884'),
      metalness: 0.06,
      roughness: 0.68,
      envMapIntensity: 0.55,
      side: THREE.DoubleSide,
    });

    const accentWhiteMat = new THREE.MeshStandardMaterial({
      name: 'TDM_EngineBay_Accent',
      color: new THREE.Color('#d4d8e0'),
      metalness: 0.35,
      roughness: 0.34,
      envMapIntensity: 1.2,
    });

    const ppfShaderMat = new THREE.ShaderMaterial({
      vertexShader: PPF_VERTEX_SHADER,
      fragmentShader: PPF_FRAGMENT_SHADER,
      uniforms: {
        uIntensity: { value: 0 },
        uSweepZ: { value: 2.5 },
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.FrontSide,
    });
    ppfMatRef.current = ppfShaderMat;

    disposableMaterials.push(
      bodyPaintMat,
      carbonFiberMat,
      glossBlackTrimMat,
      matteBlackTrimMat,
      alloyWheelMat,
      tireRubberMat,
      brakeDiscMat,
      brakeCaliperMat,
      chromeMat,
      aluminum1Mat,
      aluminum2Mat,
      metal1Mat,
      metal2Mat,
      grilleMat,
      windowGlassMat,
      lampGlassMat,
      projectorGlassMat,
      headlightLedMat,
      taillightRedMat,
      redBadgeMat,
      interiorDarkMat,
      interiorLightMat,
      accentWhiteMat,
      ppfShaderMat
    );

    const resolveMaterial = (
      meshName: string,
      originalMatName: string
    ): { mat: THREE.Material; isBodyPaint: boolean; isGlass: boolean; isOuterShell: boolean } => {
      if (BRAKE_DISC_NAMES.has(meshName)) {
        return { mat: brakeDiscMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      }
      if (BRAKE_CALIPER_NAMES.has(meshName)) {
        return { mat: brakeCaliperMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      }

      const name = originalMatName.trim();
      if (name === 'body_color') return { mat: bodyPaintMat, isBodyPaint: true, isGlass: false, isOuterShell: true };
      if (name === 'trim') return { mat: carbonFiberMat, isBodyPaint: false, isGlass: false, isOuterShell: true };
      if (name === 'black_gloss') return { mat: glossBlackTrimMat, isBodyPaint: false, isGlass: false, isOuterShell: true };
      if (name === 'black_matt') return { mat: matteBlackTrimMat, isBodyPaint: false, isGlass: false, isOuterShell: true };
      if (name === 'rims_1') return { mat: alloyWheelMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'tyre') return { mat: tireRubberMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'chrome') return { mat: chromeMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'Aluminium_1') return { mat: aluminum1Mat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'Aluminum_2') return { mat: aluminum2Mat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'metal_1') return { mat: metal1Mat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'metal_2') return { mat: metal2Mat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'grille') return { mat: grilleMat, isBodyPaint: false, isGlass: false, isOuterShell: true };
      if (name === 'glass_window') return { mat: windowGlassMat, isBodyPaint: false, isGlass: true, isOuterShell: true };
      if (name === 'glass_lamp') return { mat: lampGlassMat, isBodyPaint: false, isGlass: true, isOuterShell: true };
      if (name === 'glass_projector') return { mat: projectorGlassMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'light') return { mat: headlightLedMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name.startsWith('tail_light_red')) return { mat: taillightRedMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'logo_red') return { mat: redBadgeMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'interior_1' || name === 'interior_roof') return { mat: interiorDarkMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'interior_2') return { mat: interiorLightMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      if (name === 'FrontColor') return { mat: accentWhiteMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
      return { mat: matteBlackTrimMat, isBodyPaint: false, isGlass: false, isOuterShell: false };
    };

    updateAssetLoadState({
      status: 'loading',
      progress: 0,
      bytesLoaded: 0,
      bytesTotal: 0,
      errorMessage: null,
    });

    const loader = new GLTFLoader();
    loader.load(
      MODEL_CONFIG.glbPath,
      (gltf) => {
        if (isCancelled) return;

        const root = new THREE.Group();
        root.name = 'AudiR8_StudioVehicle';

        const sceneObj = gltf.scene;
        sceneObj.updateMatrixWorld(true);

        // Verify grounding & centering directly from original geometry bounds
        const bounds = new THREE.Box3().setFromObject(sceneObj);
        const center = bounds.getCenter(new THREE.Vector3());
        sceneObj.position.x -= center.x;
        sceneObj.position.z -= center.z;
        sceneObj.position.y -= bounds.min.y;
        sceneObj.updateMatrixWorld(true);

        const ppfOverlayGroup = new THREE.Group();
        ppfOverlayGroup.name = 'AudiR8_PPF_Overlay';
        ppfOverlayGroup.visible = false;
        ppfGroupRef.current = ppfOverlayGroup;

        const bodyMeshesForPpf: THREE.Mesh[] = [];

        sceneObj.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          disposableGeometries.push(child.geometry);

          const originalMats = Array.isArray(child.material)
            ? child.material
            : [child.material];

          let hasBodyPaint = false;
          let hasGlass = false;
          let isOuterShell = false;

          const mapped = originalMats.map((orig) => {
            const matName = orig?.name ?? '';
            const resolved = resolveMaterial(child.name, matName);
            if (resolved.isBodyPaint) hasBodyPaint = true;
            if (resolved.isGlass) hasGlass = true;
            if (resolved.isOuterShell) isOuterShell = true;
            if (orig) orig.dispose();
            return resolved.mat;
          });

          child.material = Array.isArray(child.material) ? mapped : mapped[0];
          // Cast crisp shadows onto the studio floor while avoiding sawtooth self-shadow acne across thin sideblade/door gaps
          child.castShadow = !caps.isSoftwareGl && !hasGlass;
          child.receiveShadow = !caps.isSoftwareGl && !isOuterShell;

          if (hasGlass) {
            child.renderOrder = 3;
          }

          if (hasBodyPaint) {
            bodyMeshesForPpf.push(child);
          }
        });

        // Build selective PPF protective film overlay ONLY on exterior body_color panels
        for (const bodyMesh of bodyMeshesForPpf) {
          const ppfMesh = new THREE.Mesh(bodyMesh.geometry, ppfShaderMat);
          ppfMesh.applyMatrix4(bodyMesh.matrixWorld);
          ppfMesh.renderOrder = 4;
          ppfMesh.castShadow = false;
          ppfMesh.receiveShadow = false;
          ppfOverlayGroup.add(ppfMesh);
        }

        root.add(sceneObj);
        root.add(ppfOverlayGroup);

        setModelGroup(root);
        updateAssetLoadState({
          status: 'ready',
          progress: 100,
          errorMessage: null,
        });
        invalidate();
        onModelReady?.();
      },
      (progressEvent) => {
        if (isCancelled) return;
        const total = progressEvent.total || 0;
        const loaded = progressEvent.loaded || 0;
        const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0;
        updateAssetLoadState({
          status: 'loading',
          progress: pct,
          bytesLoaded: loaded,
          bytesTotal: total,
        });
      },
      (error) => {
        if (isCancelled) return;
        const msg =
          error instanceof Error
            ? error.message
            : `Unable to load ${MODEL_CONFIG.glbPath}`;
        updateAssetLoadState({
          status: 'error',
          errorMessage: msg,
        });
        onModelError?.(msg);
      }
    );

    return () => {
      isCancelled = true;
      disposableTextures.forEach((t) => t.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableGeometries.forEach((g) => g.dispose());
    };
  }, [getThree, onModelReady, onModelError]);

  // Synchronize material responses with continuous scroll progress (zero React state updates)
  useFrame((state, rawDelta) => {
    if (scrollStore.isPageHidden) return;
    const delta = Math.min(rawDelta, 0.05);
    const p = scrollStore.smoothProgress;

    // Stage 02 (25% - 50%): Subtle hydrophobic ceramic water-beading clearcoat response & LED boost
    if (bodyPaintMatRef.current) {
      const beadIn = smoothstep(0.24, 0.34, p);
      const beadOut = 1.0 - smoothstep(0.45, 0.54, p);
      const beadStrength = beadIn * beadOut;

      const targetNormal = beadStrength * 0.16;
      _normalScaleTarget.set(targetNormal, targetNormal);
      bodyPaintMatRef.current.clearcoatNormalScale.lerp(
        _normalScaleTarget,
        1 - Math.exp(-8 * delta)
      );

      // Subtle ceramic gloss richness boost in Stage 02 while preserving realistic graphite contours
      const targetClearcoatRoughness = 0.12 - beadStrength * 0.04;
      bodyPaintMatRef.current.clearcoatRoughness = THREE.MathUtils.damp(
        bodyPaintMatRef.current.clearcoatRoughness,
        targetClearcoatRoughness,
        6,
        delta
      );

      const targetEnv = 1.55 + beadStrength * 0.25;
      bodyPaintMatRef.current.envMapIntensity = THREE.MathUtils.damp(
        bodyPaintMatRef.current.envMapIntensity,
        targetEnv,
        6,
        delta
      );
    }

    // Headlight LED intensity rises crisply as we orbit to the front three-quarter view
    if (headlightLedMatRef.current) {
      const frontViewFocus =
        smoothstep(0.18, 0.34, p) * (1.0 - smoothstep(0.48, 0.62, p));
      const targetEmissive = 2.1 + frontViewFocus * 1.3;
      headlightLedMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        headlightLedMatRef.current.emissiveIntensity,
        targetEmissive,
        6,
        delta
      );
    }

    // Stage 03 (50% - 75%): Translucent optical Paint Protection Film (PPF) protective sheet reveal
    if (ppfMatRef.current && ppfGroupRef.current) {
      const ppfIn = smoothstep(0.49, 0.57, p);
      const ppfOut = 1.0 - smoothstep(0.71, 0.79, p);
      const ppfIntensity = ppfIn * ppfOut;

      ppfGroupRef.current.visible = ppfIntensity > 0.005;

      if (ppfGroupRef.current.visible) {
        const stage3Local = Math.max(0, Math.min(1, (p - 0.5) / 0.24));
        const subtleBreath = Math.sin(state.clock.elapsedTime * 0.9) * 0.08;
        const sweepZ = THREE.MathUtils.lerp(2.45, -2.45, stage3Local) + subtleBreath;

        ppfMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.damp(
          ppfMatRef.current.uniforms.uIntensity.value,
          ppfIntensity * 0.88,
          7,
          delta
        );
        ppfMatRef.current.uniforms.uSweepZ.value = THREE.MathUtils.damp(
          ppfMatRef.current.uniforms.uSweepZ.value,
          sweepZ,
          7,
          delta
        );
      } else {
        ppfMatRef.current.uniforms.uIntensity.value = 0;
      }
    }
  });

  if (!modelGroup) return null;

  return <primitive object={modelGroup} />;
}
