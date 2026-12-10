'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CAMERA_KEYFRAMES, QUALITY_SETTINGS } from '@/lib/config';
import { scrollStore } from '@/lib/scroll-store';

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _up = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _lookMatrix = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();

function sampleCameraState(
  progress: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
  outUp: THREE.Vector3,
  posCurve: THREE.CatmullRomCurve3,
  targetCurve: THREE.CatmullRomCurve3
): number {
  const p = Math.max(0, Math.min(1, progress));

  // Piecewise segment lookup for exact keyframe synchronization
  let segIndex = 0;
  for (let i = 0; i < CAMERA_KEYFRAMES.length - 1; i++) {
    if (p >= CAMERA_KEYFRAMES[i].progress && p <= CAMERA_KEYFRAMES[i + 1].progress) {
      segIndex = i;
      break;
    }
  }

  const k0 = CAMERA_KEYFRAMES[segIndex];
  const k1 = CAMERA_KEYFRAMES[Math.min(segIndex + 1, CAMERA_KEYFRAMES.length - 1)];
  const span = Math.max(0.0001, k1.progress - k0.progress);
  const localT = Math.max(0, Math.min(1, (p - k0.progress) / span));

  // Continuous segment mapping across the centripetal Catmull-Rom spline (no stop-and-go dips at keyframes)
  const segCount = CAMERA_KEYFRAMES.length - 1;
  const splineT = Math.max(0, Math.min(1, (segIndex + localT) / segCount));

  posCurve.getPoint(splineT, outPos);
  targetCurve.getPoint(splineT, outTarget);

  outUp
    .set(
      THREE.MathUtils.lerp(k0.up[0], k1.up[0], localT),
      THREE.MathUtils.lerp(k0.up[1], k1.up[1], localT),
      THREE.MathUtils.lerp(k0.up[2], k1.up[2], localT)
    )
    .normalize();

  return THREE.MathUtils.lerp(k0.fov, k1.fov, localT);
}

export default function CinematicCamera() {
  const getThree = useThree((s) => s.get);

  const { posCurve, targetCurve } = useMemo(() => {
    const posPoints = CAMERA_KEYFRAMES.map(
      (k) => new THREE.Vector3(k.position[0], k.position[1], k.position[2])
    );
    const targetPoints = CAMERA_KEYFRAMES.map(
      (k) => new THREE.Vector3(k.target[0], k.target[1], k.target[2])
    );
    return {
      posCurve: new THREE.CatmullRomCurve3(posPoints, false, 'centripetal', 0.5),
      targetCurve: new THREE.CatmullRomCurve3(targetPoints, false, 'centripetal', 0.5),
    };
  }, []);

  // Initialize exact starting pose immediately on mount so frame 0 is perfectly framed
  useEffect(() => {
    const { camera: activeCamera, size: viewportSize } = getThree();
    const aspect = viewportSize.width / Math.max(1, viewportSize.height);
    const isPortrait = aspect < 0.85;
    const isTablet = aspect >= 0.85 && aspect < 1.25;
    const portraitScale = Math.min(2.15, Math.max(1.48, 0.9 / Math.max(0.38, aspect)));
    const distanceScale = isPortrait ? portraitScale : isTablet ? 1.18 : 1.0;

    const fov = sampleCameraState(
      scrollStore.smoothProgress,
      _pos,
      _target,
      _up,
      posCurve,
      targetCurve
    );

    const stage4Blend = Math.max(0, Math.min(1, (scrollStore.smoothProgress - 0.72) / 0.2));
    if (isPortrait) {
      _target.x *= 0.25;
      _target.y += 0.08;
      _target.z -= stage4Blend * 1.25;
    }

    const effectiveDistanceScale = isPortrait
      ? THREE.MathUtils.lerp(distanceScale, 1.18, stage4Blend)
      : distanceScale;

    _offset.subVectors(_pos, _target).multiplyScalar(effectiveDistanceScale);
    activeCamera.position.copy(_target).add(_offset);
    _lookMatrix.lookAt(activeCamera.position, _target, _up);
    activeCamera.quaternion.setFromRotationMatrix(_lookMatrix);

    if (activeCamera instanceof THREE.PerspectiveCamera) {
      const portraitFovBoost = THREE.MathUtils.lerp(11, 6, stage4Blend);
      activeCamera.fov = isPortrait ? fov + portraitFovBoost : isTablet ? fov + 2.5 : fov;
      activeCamera.updateProjectionMatrix();
    }
  }, [getThree, posCurve, targetCurve]);

  useFrame((frameState, rawDelta) => {
    if (scrollStore.isPageHidden) return;
    const delta = Math.min(rawDelta, 0.12);
    const activeCamera = frameState.camera;
    const viewportSize = frameState.size;

    // Frame-rate-independent exponential smoothing of scroll progress
    if (scrollStore.isReducedMotion) {
      scrollStore.smoothProgress = scrollStore.targetProgress;
    } else {
      const prev = scrollStore.smoothProgress;
      scrollStore.smoothProgress = THREE.MathUtils.damp(
        scrollStore.smoothProgress,
        scrollStore.targetProgress,
        QUALITY_SETTINGS.cameraDamping,
        delta
      );
      scrollStore.velocity = (scrollStore.smoothProgress - prev) / Math.max(delta, 0.001);
    }

    const aspect = viewportSize.width / Math.max(1, viewportSize.height);
    const isPortrait = aspect < 0.85;
    const isTablet = aspect >= 0.85 && aspect < 1.25;

    // Responsive distance & vertical framing adjustments so car is never clipped on mobile/tablet
    const portraitScale = Math.min(2.15, Math.max(1.48, 0.9 / Math.max(0.38, aspect)));
    const distanceScale = isPortrait ? portraitScale : isTablet ? 1.18 : 1.0;

    const baseFov = sampleCameraState(
      scrollStore.smoothProgress,
      _pos,
      _target,
      _up,
      posCurve,
      targetCurve
    );

    const stage4Blend = Math.max(0, Math.min(1, (scrollStore.smoothProgress - 0.72) / 0.2));

    // On portrait mobile, keep car cleanly framed above bottom typography and Stage 4 service grid
    if (isPortrait) {
      _target.x *= 0.25;
      _target.y += 0.08;
      // Shift look target toward -Z (bottom of overhead frame) so the car moves cleanly into upper-center space
      _target.z -= stage4Blend * 1.25;
    }

    const effectiveDistanceScale = isPortrait
      ? THREE.MathUtils.lerp(distanceScale, 1.18, stage4Blend)
      : distanceScale;

    _offset.subVectors(_pos, _target).multiplyScalar(effectiveDistanceScale);
    const desiredX = _target.x + _offset.x;
    const desiredY = _target.y + _offset.y;
    const desiredZ = _target.z + _offset.z;

    const camLambda = scrollStore.isReducedMotion ? 100 : 6.8;
    activeCamera.position.set(
      THREE.MathUtils.damp(activeCamera.position.x, desiredX, camLambda, delta),
      THREE.MathUtils.damp(activeCamera.position.y, desiredY, camLambda, delta),
      THREE.MathUtils.damp(activeCamera.position.z, desiredZ, camLambda, delta)
    );

    // Quaternion-based smooth orientation (zero gimbal flips across top-down transition)
    _lookMatrix.lookAt(activeCamera.position, _target, _up);
    _targetQuat.setFromRotationMatrix(_lookMatrix);
    const slerpAlpha = scrollStore.isReducedMotion
      ? 1
      : 1 - Math.exp(-camLambda * delta);
    activeCamera.quaternion.slerp(_targetQuat, slerpAlpha);

    if (activeCamera instanceof THREE.PerspectiveCamera) {
      const portraitFovBoost = THREE.MathUtils.lerp(11, 6, stage4Blend);
      const targetFov = isPortrait ? baseFov + portraitFovBoost : isTablet ? baseFov + 2.5 : baseFov;
      if (Math.abs(activeCamera.fov - targetFov) > 0.02) {
        activeCamera.fov = THREE.MathUtils.damp(activeCamera.fov, targetFov, 6, delta);
        activeCamera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
