import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { asset, MODEL_URL, POSES } from './experience-config.js';

export function clearModelCache() { useLoader.clear(GLTFLoader, MODEL_URL); }

function Lamp({ runtime, onReady, onStats }) {
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  const model = useRef();
  const ready = useRef(false);
  const lastStatsChapter = useRef(-1);
  const target = useMemo(() => new THREE.Vector3(), []);
  const ktx2 = useMemo(() => new KTX2Loader().setTranscoderPath(asset('decoders/basis/')).detectSupport(gl), [gl]);
  const gltf = useLoader(GLTFLoader, MODEL_URL, loader => loader.setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder));
  const parts = useMemo(() => ({
    base: gltf.scene.getObjectByName('AsterBase'), stem: gltf.scene.getObjectByName('AsterStem'), shade: gltf.scene.getObjectByName('AsterShade')
  }), [gltf]);
  const initial = useMemo(() => parts.base ? { base: parts.base.position.y, stem: parts.stem.position.y, shade: parts.shade.position.y } : null, [parts]);
  useEffect(() => {
    runtime.current.invalidate = invalidate;
    if (!initial) throw new Error('GLB is missing named Aster parts');
    return () => { runtime.current.invalidate = () => {}; };
  }, [initial, invalidate, runtime]);
  useEffect(() => () => {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    gltf.scene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.filter(Boolean).forEach(material => {
        materials.add(material);
        Object.values(material).forEach(value => { if (value?.isTexture) textures.add(value); });
      });
    });
    textures.forEach(texture => texture.dispose());
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    ktx2.dispose();
    clearModelCache();
  }, [gltf, ktx2]);
  useFrame((state, delta) => {
    if (!model.current || !initial || !runtime.current.active) return;
    const data = runtime.current;
    data.current = THREE.MathUtils.damp(data.current, data.progress, 9, Math.min(delta, .05));
    if (Math.abs(data.current - data.progress) < .0004) data.current = data.progress;
    const progress = data.current;
    let upper = POSES.findIndex((pose, index) => index > 0 && progress <= pose.at);
    if (upper <= 0) upper = 1;
    const a = POSES[upper - 1], b = POSES[upper];
    const t = THREE.MathUtils.clamp((progress - a.at) / (b.at - a.at), 0, 1);
    state.camera.position.set(
      THREE.MathUtils.lerp(a.position[0], b.position[0], t),
      THREE.MathUtils.lerp(a.position[1], b.position[1], t),
      THREE.MathUtils.lerp(a.position[2], b.position[2], t)
    );
    target.set(
      THREE.MathUtils.lerp(a.target[0], b.target[0], t),
      THREE.MathUtils.lerp(a.target[1], b.target[1], t),
      THREE.MathUtils.lerp(a.target[2], b.target[2], t)
    );
    state.camera.lookAt(target);
    model.current.rotation.y = THREE.MathUtils.lerp(a.rotation, b.rotation, t);
    const separation = Math.sin(progress * Math.PI) * 1.05;
    parts.base.position.y = initial.base - separation * .35;
    parts.stem.position.y = initial.stem;
    parts.shade.position.y = initial.shade + separation;
    if (!ready.current) { ready.current = true; onReady(); }
    if (lastStatsChapter.current !== data.chapter) {
      lastStatsChapter.current = data.chapter;
      onStats({ calls: state.gl.info.render.calls, triangles: state.gl.info.render.triangles });
    }
    if (data.current !== data.progress) invalidate();
  });
  return <primitive ref={model} object={gltf.scene} />;
}

function QualityMonitor({ active, onDecline }) {
  const sample = useRef({ frames: 0, time: 0, changedAt: 0 });
  useFrame((state, delta) => {
    if (!active || delta <= 0) return;
    const data = sample.current;
    data.frames++;
    data.time += Math.min(delta, .1);
    if (data.frames < 45) return;
    const average = data.time / data.frames;
    if (average > .034 && state.clock.elapsedTime - data.changedAt > 3) {
      data.changedAt = state.clock.elapsedTime;
      onDecline(average);
    }
    data.frames = 0;
    data.time = 0;
  });
  return null;
}

function RendererLifecycle({ onLost, onRestored }) {
  const gl = useThree(state => state.gl);
  const camera = useThree(state => state.camera);
  const size = useThree(state => state.size);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.dataset.canvas = '';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [gl, onLost, onRestored]);
  useEffect(() => {
    camera.fov = size.width / size.height < .85 ? 46 : 35;
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

export default function ExperienceCanvas({ runtime, qualityChoice, actualQuality, dpr, visible, hidden, unavailable, generation, onReady, onStats, onLost, onRestored }) {
  return <Canvas key={generation} frameloop={visible && !hidden && !unavailable ? 'demand' : 'never'} dpr={dpr} camera={{ position: POSES[0].position, fov: 35, near: .1, far: 50 }} gl={{ antialias: actualQuality !== 'low', alpha: true, powerPreference: actualQuality === 'low' ? 'low-power' : 'high-performance' }}>
    <color attach="background" args={['#14191c']} />
    <hemisphereLight args={[0xdde6e5, 0x25201c, 1.8]} />
    <directionalLight position={[4, 6, 5]} color="#ffc17a" intensity={3.2} />
    <RendererLifecycle onLost={onLost} onRestored={onRestored} />
    <QualityMonitor active={qualityChoice === 'auto'} onDecline={() => onStats({ decline: true })} />
    <Suspense fallback={null}>
      <Lamp runtime={runtime} onReady={onReady} onStats={onStats} />
    </Suspense>
  </Canvas>;
}
