'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { QUALITY_SETTINGS } from '@/lib/config';
import { scrollStore } from '@/lib/scroll-store';
import {
  createContactShadowTexture,
  createParticleSpriteTexture,
  createSpotlightRingTexture,
  detectWebGLCapabilities,
} from '@/lib/webgl-utils';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export default function ReflectiveGround() {
  const caps = detectWebGLCapabilities();

  const spotlightMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const haloRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const particlesMatRef = useRef<THREE.PointsMaterial>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const contactShadowTex = useMemo(() => createContactShadowTexture(), []);
  const spotlightTex = useMemo(() => createSpotlightRingTexture(), []);
  const particleTex = useMemo(() => createParticleSpriteTexture(), []);

  // Controlled minimal floating studio particles concentrated around the illuminated floor halo
  const particleCount = caps.isMobile
    ? QUALITY_SETTINGS.particleCountMobile
    : QUALITY_SETTINGS.particleCountDesktop;

  const { particleGeo, basePositions, speeds } = useMemo(() => {
    const positions = new Float32Array(particleCount * 3);
    const initial = new Float32Array(particleCount * 3);
    const vel = new Float32Array(particleCount);

    let seed = 8831;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < particleCount; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 1.85 + rand() * 2.85;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius * 1.18;
      const y = 0.05 + rand() * 1.9;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      initial[i * 3] = x;
      initial[i * 3 + 1] = y;
      initial[i * 3 + 2] = z;

      vel[i] = 0.035 + rand() * 0.075;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { particleGeo: geo, basePositions: initial, speeds: vel };
  }, [particleCount]);

  useEffect(() => {
    return () => {
      contactShadowTex.dispose();
      spotlightTex.dispose();
      particleTex.dispose();
      particleGeo.dispose();
    };
  }, [contactShadowTex, spotlightTex, particleTex, particleGeo]);

  useFrame((state, rawDelta) => {
    if (scrollStore.isPageHidden) return;
    const delta = Math.min(rawDelta, 0.05);
    const p = scrollStore.smoothProgress;

    const stage1Presence = 1.0 - smoothstep(0.18, 0.3, p);
    const elevated = smoothstep(0.46, 0.68, p);
    const topDown = smoothstep(0.76, 0.92, p);

    // Soft circular floor illumination — subtle studio pool in Stage 1, intensifying cleanly in Stages 3 & 4
    if (spotlightMatRef.current) {
      const targetOpacity = 0.22 * stage1Presence + 0.1 + elevated * 0.28 + topDown * 0.34;
      spotlightMatRef.current.opacity = THREE.MathUtils.damp(
        spotlightMatRef.current.opacity,
        Math.min(0.76, targetOpacity),
        5,
        delta
      );
    }

    // Crisp subtle circular architectural floor ring accent primarily for elevated Stage 3 & top-down Stage 4
    if (haloRingMatRef.current) {
      const targetRing = 0.025 * stage1Presence + elevated * 0.1 + topDown * 0.16;
      haloRingMatRef.current.opacity = THREE.MathUtils.damp(
        haloRingMatRef.current.opacity,
        targetRing,
        5,
        delta
      );
    }

    // Controlled ambient dust motes hovering near the illuminated perimeter
    if (particlesMatRef.current) {
      const stage3Lift = smoothstep(0.48, 0.64, p);
      const targetAlpha = 0.14 + stage1Presence * 0.24 + stage3Lift * 0.24;
      particlesMatRef.current.opacity = THREE.MathUtils.damp(
        particlesMatRef.current.opacity,
        targetAlpha,
        4,
        delta
      );
    }

    if (particlesRef.current && !scrollStore.isReducedMotion) {
      const posAttr = particlesRef.current.geometry.attributes
        .position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const elapsed = state.clock.elapsedTime;

      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        const speed = speeds[i];
        const yRaw = (basePositions[i3 + 1] + elapsed * speed) % 2.1;
        arr[i3] = basePositions[i3] + Math.sin(elapsed * 0.32 + i) * 0.08;
        arr[i3 + 1] = 0.04 + yRaw;
        arr[i3 + 2] = basePositions[i3 + 2] + Math.cos(elapsed * 0.28 + i) * 0.08;
      }
      posAttr.needsUpdate = true;
    }
  });

  return (
    <group name="StudioReflectiveGround">
      {/* Seamless circular cyclorama studio floor dissolving invisibly into #111216 distance fog */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow={!caps.isSoftwareGl}
      >
        <circleGeometry args={[28, 72]} />
        {caps.isSoftwareGl ? (
          <meshPhysicalMaterial
            color="#14161b"
            metalness={0.28}
            roughness={0.58}
            clearcoat={0.25}
            clearcoatRoughness={0.42}
            envMapIntensity={0.65}
          />
        ) : (
          <MeshReflectorMaterial
            mirror={0.48}
            blur={[320, 110]}
            resolution={caps.isMobile ? 256 : 512}
            mixBlur={0.92}
            mixStrength={1.65}
            roughness={0.68}
            depthScale={0.55}
            minDepthThreshold={0.35}
            maxDepthThreshold={1.45}
            color="#14161b"
            metalness={0.38}
          />
        )}
      </mesh>

      {/* Soft grounded underbody & four-tire contact shadow directly beneath the Audi R8 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} renderOrder={1}>
        <planeGeometry args={[3.5, 5.5]} />
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          opacity={0.92}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Soft circular studio floor illumination pool */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} renderOrder={2}>
        <planeGeometry args={[7.4, 7.4]} />
        <meshBasicMaterial
          ref={spotlightMatRef}
          map={spotlightTex}
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>

      {/* Delicate architectural circular halo ring around the studio bay */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, 0]} renderOrder={2}>
        <ringGeometry args={[2.92, 2.95, 96]} />
        <meshBasicMaterial
          ref={haloRingMatRef}
          color="#d8dee8"
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Minimal floating studio dust particles */}
      <points ref={particlesRef} geometry={particleGeo} frustumCulled={false}>
        <pointsMaterial
          ref={particlesMatRef}
          map={particleTex}
          color="#dce2ec"
          size={0.052}
          sizeAttenuation
          transparent
          opacity={0.32}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
