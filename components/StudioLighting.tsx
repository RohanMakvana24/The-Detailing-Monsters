'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { scrollStore } from '@/lib/scroll-store';
import {
  createAutomotiveStudioEnvMap,
  detectWebGLCapabilities,
} from '@/lib/webgl-utils';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const CYCLORAMA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/**
 * Seamless automotive photography cyclorama backdrop shader.
 * Produces a soft charcoal-to-silver-grey radial studio glow that merges seamlessly
 * with the floor fog color (#111216) so there is zero visible horizon cut line.
 */
const CYCLORAMA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uGlowBoost;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    vec3 deepZenith = vec3(0.032, 0.034, 0.040);     // #08090a
    vec3 upperCharcoal = vec3(0.075, 0.080, 0.092);  // #131417
    vec3 studioMidGlow = vec3(0.145, 0.153, 0.172);  // soft silver-grey cyclorama illumination
    vec3 horizonFog = vec3(0.067, 0.071, 0.086);     // exact match to Fog #111216

    // Soft studio cyclorama illumination band sitting smoothly behind the vehicle
    float glowBand = exp(-pow((h - 0.14) * 3.8, 2.0));
    vec3 upperBlend = mix(upperCharcoal, deepZenith, smoothstep(0.12, 0.72, h));
    vec3 skyColor = mix(upperBlend, studioMidGlow, glowBand * (0.68 + uGlowBoost * 0.25));

    // Seamless blend into exact horizon fog color at and below eye level
    vec3 finalColor = mix(horizonFog, skyColor, smoothstep(-0.04, 0.12, h));

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

export default function StudioLighting() {
  const getThree = useThree((s) => s.get);
  const caps = detectWebGLCapabilities();

  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const frontFillRef = useRef<THREE.DirectionalLight>(null);
  const rearRimRef = useRef<THREE.DirectionalLight>(null);
  const sideAccentRef = useRef<THREE.DirectionalLight>(null);
  const overheadSpotRef = useRef<THREE.SpotLight>(null);
  const spotTargetRef = useRef<THREE.Object3D>(null);
  const fogRef = useRef<THREE.Fog | null>(null);
  const cycloramaMatRef = useRef<THREE.ShaderMaterial>(null);

  const cycloramaUniforms = useMemo(
    () => ({
      uGlowBoost: { value: 0.2 },
    }),
    []
  );

  // Build professional automotive light-tent PMREM environment map and match fog to cyclorama horizon
  useEffect(() => {
    const { gl, scene } = getThree();
    const envTexture = createAutomotiveStudioEnvMap(gl);
    const fog = new THREE.Fog('#111216', 9.5, 22.5);
    fogRef.current = fog;
    scene.environment = envTexture;
    scene.background = new THREE.Color('#111216');
    // Linear fog tuned tightly to dissolve the outer circular floor smoothly into the cyclorama
    scene.fog = fog;

    return () => {
      if (scene.environment === envTexture) {
        scene.environment = null;
      }
      fogRef.current = null;
      envTexture.dispose();
    };
  }, [getThree]);

  useEffect(() => {
    if (overheadSpotRef.current && spotTargetRef.current) {
      overheadSpotRef.current.target = spotTargetRef.current;
    }
  }, []);

  // Scroll-synchronized studio lighting & moving specular highlight sweep
  useFrame((frameState, rawDelta) => {
    if (scrollStore.isPageHidden) return;
    const delta = Math.min(rawDelta, 0.05);
    const p = scrollStore.smoothProgress;

    // Keep the vehicle crisp inside fog.near even when portrait mobile cameras pull farther back
    if (fogRef.current) {
      const camDist = frameState.camera.position.length();
      fogRef.current.near = Math.max(9.5, camDist + 1.8);
      fogRef.current.far = Math.max(22.5, camDist + 14.5);
    }

    const stage1Focus = 1.0 - smoothstep(0.16, 0.28, p);
    const stage2Focus = smoothstep(0.22, 0.36, p) * (1.0 - smoothstep(0.46, 0.58, p));
    const elevatedFocus = smoothstep(0.5, 0.72, p);
    const topDownFocus = smoothstep(0.76, 0.92, p);

    if (keyLightRef.current) {
      const targetIntensity = 1.65 + stage2Focus * 0.35 + topDownFocus * 0.45;
      keyLightRef.current.intensity = THREE.MathUtils.damp(
        keyLightRef.current.intensity,
        targetIntensity,
        5,
        delta
      );
    }

    // Smoothly sweep the front/side fill key light along an arc as user scrolls for living automotive highlights
    if (frontFillRef.current) {
      const sweepAngle = THREE.MathUtils.lerp(0.55, 1.85, p);
      const radius = 7.4;
      frontFillRef.current.position.set(
        THREE.MathUtils.damp(frontFillRef.current.position.x, Math.cos(sweepAngle) * radius, 4.5, delta),
        THREE.MathUtils.damp(frontFillRef.current.position.y, 2.8 + elevatedFocus * 1.4, 4.5, delta),
        THREE.MathUtils.damp(frontFillRef.current.position.z, Math.sin(sweepAngle) * radius, 4.5, delta)
      );
      const targetFill = 1.15 + stage2Focus * 0.55;
      frontFillRef.current.intensity = THREE.MathUtils.damp(
        frontFillRef.current.intensity,
        targetFill,
        5,
        delta
      );
    }

    if (rearRimRef.current) {
      const targetRim = 1.15 + elevatedFocus * 0.45;
      rearRimRef.current.intensity = THREE.MathUtils.damp(
        rearRimRef.current.intensity,
        targetRim,
        5,
        delta
      );
    }

    if (sideAccentRef.current) {
      const targetSide = 0.95 + stage1Focus * 0.35;
      sideAccentRef.current.intensity = THREE.MathUtils.damp(
        sideAccentRef.current.intensity,
        targetSide,
        5,
        delta
      );
    }

    if (overheadSpotRef.current) {
      const targetSpot = 9 + elevatedFocus * 20 + topDownFocus * 24;
      overheadSpotRef.current.intensity = THREE.MathUtils.damp(
        overheadSpotRef.current.intensity,
        targetSpot,
        5,
        delta
      );
    }

    const targetGlow = 0.25 + stage1Focus * 0.35 + stage2Focus * 0.15 - topDownFocus * 0.25;
    if (cycloramaMatRef.current) {
      cycloramaMatRef.current.uniforms.uGlowBoost.value = THREE.MathUtils.damp(
        cycloramaMatRef.current.uniforms.uGlowBoost.value,
        targetGlow,
        4,
        delta
      );
    }
  });

  return (
    <group name="AutomotiveStudioLighting">
      {/* Seamless cyclorama studio dome — eliminates any horizon line */}
      <mesh renderOrder={-10}>
        <sphereGeometry args={[32, 48, 24]} />
        <shaderMaterial
          ref={cycloramaMatRef}
          vertexShader={CYCLORAMA_VERTEX_SHADER}
          fragmentShader={CYCLORAMA_FRAGMENT_SHADER}
          uniforms={cycloramaUniforms}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {/* Balanced cool-silver sky / deep-charcoal floor ambient bounce */}
      <hemisphereLight args={['#d8e0ec', '#1a1c22', 0.62]} />

      {/* Large Overhead Softbox Key Light (soft crisp shadow onto studio floor) */}
      <directionalLight
        ref={keyLightRef}
        position={[3.8, 9.8, 2.4]}
        intensity={1.65}
        color="#f6f8fb"
        castShadow={!caps.isSoftwareGl}
        shadow-mapSize-width={caps.isMobile ? 1024 : 2048}
        shadow-mapSize-height={caps.isMobile ? 1024 : 2048}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-bias={-0.0002}
        shadow-normalBias={0.04}
      />

      {/* Moving Front/Side Soft Fill Key Light (scroll-driven liquid specular sweep) */}
      <directionalLight
        ref={frontFillRef}
        position={[6.2, 2.8, 4.0]}
        intensity={1.15}
        color="#f2eee8"
      />

      {/* Driver-Side Sculpting Contour Fill (reveals door crease, sideblade carbon & wheel arches) */}
      <directionalLight
        ref={sideAccentRef}
        position={[8.5, 1.9, -1.2]}
        intensity={1.25}
        color="#dce2ec"
      />

      {/* Rear-Opposite Rim Light (separates dark metallic haunches & roof cleanly from backdrop) */}
      <directionalLight
        ref={rearRimRef}
        position={[-6.2, 3.8, -5.2]}
        intensity={1.15}
        color="#d6e0f0"
      />

      {/* Controlled Overhead Detailing Bay Spotlight */}
      <object3D ref={spotTargetRef} position={[0, 0.2, 0]} />
      <spotLight
        ref={overheadSpotRef}
        position={[0, 8.2, 0]}
        intensity={22}
        distance={18}
        angle={0.58}
        penumbra={0.92}
        decay={1.7}
        color="#f5f7fa"
      />
    </group>
  );
}
