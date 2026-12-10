import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const asset = path => new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;
const MODEL_URL = asset('models/aster-lamp.optimized.glb');
const CHAPTERS = [
  { id: 'lamp-base', label: 'Base', title: 'A weighted starting point.', copy: 'The base remains the visual anchor while the camera establishes the complete object. React state changes only for discrete chapter and lifecycle events.' },
  { id: 'lamp-stem', label: 'Stem', title: 'The support separates from the base.', copy: 'ScrollTrigger writes normalized progress into a ref. useFrame reads that ref and invalidates demand rendering without a React render per scroll tick.' },
  { id: 'lamp-shade', label: 'Shade', title: 'Light and material become the focus.', copy: 'The same GLB and KTX2 material are reframed for portrait. Performance pressure can lower DPR while every word and action stays intact.' },
  { id: 'lamp-complete', label: 'Assembly', title: 'The parts return to one composition.', copy: 'The camera settles and rendering stops. Mount, unmount, retry, and preference changes all have explicit resource cleanup.' }
];
const POSES = [
  { at: 0, position: [4.4, 2.2, 7.6], target: [0, .15, 0], rotation: -.42 },
  { at: .42, position: [3.2, 1.1, 6.1], target: [0, .15, 0], rotation: .15 },
  { at: .7, position: [2.3, 3.2, 5.4], target: [0, 1.1, 0], rotation: .62 },
  { at: 1, position: [4.4, 2.2, 7.6], target: [0, .15, 0], rotation: .18 }
];
const mark = name => { try { performance.mark(name); } catch { /* optional instrumentation */ } };

class SceneBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { this.props.onError(error); }
  render() { return this.state.error ? null : this.props.children; }
}

function Lamp({ runtime, onReady, onStats }) {
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  const model = useRef();
  const ready = useRef(false);
  const lastStatsChapter = useRef(-1);
  const target = useMemo(() => new THREE.Vector3(), []);
  const ktx2 = useMemo(() => new KTX2Loader().setTranscoderPath(asset('decoders/basis/')).detectSupport(gl), [gl]);
  const gltf = useLoader(GLTFLoader, MODEL_URL, loader => {
    loader.setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  });
  const parts = useMemo(() => ({
    base: gltf.scene.getObjectByName('AsterBase'),
    stem: gltf.scene.getObjectByName('AsterStem'),
    shade: gltf.scene.getObjectByName('AsterShade')
  }), [gltf]);
  const initial = useMemo(() => parts.base ? {
    base: parts.base.position.y, stem: parts.stem.position.y, shade: parts.shade.position.y
  } : null, [parts]);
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
    useLoader.clear(GLTFLoader, MODEL_URL);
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
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
    if (lastStatsChapter.current !== data.chapter) {
      lastStatsChapter.current = data.chapter;
      onStats({ calls: state.gl.info.render.calls, triangles: state.gl.info.render.triangles });
    }
    if (data.current !== data.progress) invalidate();
  });
  return <primitive ref={model} object={gltf.scene} />;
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

export default function App() {
  const root = useRef(null);
  const runtime = useRef({ progress: 0, current: 0, chapter: 0, active: true, invalidate: () => {} });
  const restoreTimer = useRef(0);
  const restoreAttempts = useRef(0);
  const [active, setActive] = useState(0);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(true);
  const [hidden, setHidden] = useState(document.hidden);
  const [reduced, setReduced] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [manualStatic, setManualStatic] = useState(false);
  const [qualityChoice, setQualityChoice] = useState('auto');
  const [autoQuality, setAutoQuality] = useState((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ? 'low' : 'medium');
  const [failed, setFailed] = useState(false);
  const [lost, setLost] = useState(false);
  const [status, setStatus] = useState('Static opening frame; 3D loads near the story.');
  const [modelReady, setModelReady] = useState(false);
  const [generation, setGeneration] = useState(0);
  const simpleMode = reduced || manualStatic || qualityChoice === 'static';
  const unavailable = failed || lost;
  const actualQuality = qualityChoice === 'auto' ? autoQuality : qualityChoice;
  const dpr = actualQuality === 'high' ? [1, 1.75] : actualQuality === 'medium' ? [1, 1.5] : 1;
  const shouldMount = near && !simpleMode && !failed;

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      const intersecting = entries[0]?.isIntersecting ?? false;
      setVisible(intersecting);
      if (intersecting) setNear(true);
    }, { rootMargin: '300px' });
    observer.observe(root.current);
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);
  useEffect(() => { runtime.current.active = visible && !hidden && !simpleMode && !unavailable; }, [visible, hidden, simpleMode, unavailable]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const change = event => setReduced(event.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    const element = root.current;
    const trigger = ScrollTrigger.create({
      trigger: element, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onUpdate(self) {
        runtime.current.progress = self.progress;
        const chapter = Math.min(3, Math.floor(self.progress * 4));
        if (chapter !== runtime.current.chapter) {
          runtime.current.chapter = chapter;
          setActive(chapter);
          root.current?.dispatchEvent(new CustomEvent('experience:chapter', { detail: { index: chapter } }));
        }
        runtime.current.invalidate();
      },
      onRefresh(self) {
        runtime.current.progress = self.progress;
        runtime.current.current = self.progress;
        runtime.current.invalidate();
      }
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => trigger.kill();
  }, []);
  useEffect(() => {
    if (location.hash) {
      const index = CHAPTERS.findIndex(chapter => chapter.id === location.hash.slice(1));
      if (index >= 0) { setActive(index); runtime.current.chapter = index; setNear(true); }
    }
  }, []);
  useEffect(() => () => clearTimeout(restoreTimer.current), []);

  const onLost = useCallback(event => {
    event.preventDefault();
    setLost(true);
    setModelReady(false);
    setStatus('3D context lost. One restoration attempt is available; the chapter poster remains.');
    clearTimeout(restoreTimer.current);
    restoreTimer.current = setTimeout(() => setFailed(true), 4000);
  }, []);
  const onRestored = useCallback(() => {
    if (restoreAttempts.current >= 1) { setFailed(true); return; }
    restoreAttempts.current++;
    clearTimeout(restoreTimer.current);
    setLost(false);
    setGeneration(value => value + 1);
    setStatus('Context restored. Rebuilding the scene once.');
  }, []);
  const onError = useCallback(error => {
    console.warn('R3F static fallback:', error);
    setFailed(true);
    setModelReady(false);
    setStatus('3D or an asset is unavailable. The static chapter story remains.');
  }, []);
  const retry = () => {
    clearTimeout(restoreTimer.current);
    useLoader.clear(GLTFLoader, MODEL_URL);
    setFailed(false); setLost(false); setManualStatic(false); setQualityChoice('auto'); setModelReady(false);
    setGeneration(value => value + 1);
    setStatus('Retrying the optimized scene.');
  };
  const goTo = index => {
    const chapter = CHAPTERS[Math.max(0, Math.min(3, index))];
    document.getElementById(chapter.id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', `#${chapter.id}`);
  };

  return <>
    <a className="skip" href="#details">Skip the 3D story</a>
    <main>
      <header className="hero">
        <small>Fictional product · React Three Fiber reference</small>
        <h1>Aster, with one React lifecycle.</h1>
        <p>The same optimized GLB, camera story, and chapter posters as the Three.js reference—implemented with refs, demand rendering, and explicit mount cleanup.</p>
        <div className="actions">
          <a href="#lamp-base">Start the story</a>
          <button type="button" data-static aria-pressed={manualStatic} onClick={() => setManualStatic(value => !value)}>{manualStatic ? 'Enable interactive scene' : 'Use static version'}</button>
          {(failed || lost) && <button type="button" data-retry onClick={retry}>Retry 3D scene</button>}
        </div>
        <div className="quality-controls">
          <label htmlFor="quality">Visual quality</label>
          <select id="quality" data-quality value={qualityChoice} onChange={event => { setQualityChoice(event.target.value); setModelReady(false); }}>
            <option value="auto">Automatic</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option><option value="static">Static</option>
          </select>
          <button type="button" data-remount onClick={retry}>Restart scene</button>
        </div>
      </header>
      <section className={`story${simpleMode ? ' is-static' : ''}`} id="story" ref={root} data-experience="r3f-product" data-quality={simpleMode ? 'static' : actualQuality} data-chapter={CHAPTERS[active].id} data-renderer-state={failed ? 'failed' : lost ? 'lost' : modelReady ? 'ready' : shouldMount ? 'loading' : 'idle'} aria-label="Modular lamp construction">
        <div className="visual">
          <div className={`canvas-layer${modelReady && !unavailable && !simpleMode ? ' ready' : ''}`} data-ready={modelReady}>
            {shouldMount && <SceneBoundary key={generation} onError={onError}>
              <Canvas key={generation} frameloop={visible && !hidden && !unavailable ? 'demand' : 'never'} dpr={dpr} camera={{ position: POSES[0].position, fov: 35, near: .1, far: 50 }} gl={{ antialias: actualQuality !== 'low', alpha: true, powerPreference: actualQuality === 'low' ? 'low-power' : 'high-performance' }}>
                <color attach="background" args={['#14191c']} />
                <hemisphereLight args={[0xdde6e5, 0x25201c, 1.8]} />
                <directionalLight position={[4, 6, 5]} color="#ffc17a" intensity={3.2} />
                <RendererLifecycle onLost={onLost} onRestored={onRestored} />
                <PerformanceMonitor onDecline={() => { if (qualityChoice === 'auto') setAutoQuality(current => current === 'high' ? 'medium' : 'low'); }} />
                <Suspense fallback={null}>
                  <Lamp runtime={runtime} onReady={() => { setModelReady(true); setStatus(`Interactive GLB ready · ${actualQuality} quality`); mark('experience:interactive'); }} onStats={({ calls, triangles }) => { if (root.current) { root.current.dataset.drawCalls = String(calls); root.current.dataset.triangles = String(triangles); } }} />
                </Suspense>
              </Canvas>
            </SceneBoundary>}
          </div>
          <img className="poster" data-poster src={asset(`posters/aster-${active}.webp`)} width="1200" height="900" alt={`Aster chapter ${active + 1} composition`}>
          <nav className="chapter-nav" aria-label="Lamp chapters">
            {CHAPTERS.map((chapter, index) => <a key={chapter.id} href={`#${chapter.id}`} data-chapter-link aria-current={active === index ? 'step' : undefined}>{String(index + 1).padStart(2, '0')} {chapter.label}</a>)}
          </nav>
          <p className="scene-status" data-scene-status role="status">{simpleMode ? 'Static chapter posters and complete HTML story.' : status}</p>
        </div>
        <div className="chapters">
          {CHAPTERS.map((chapter, index) => <article className="chapter" id={chapter.id} data-story-chapter key={chapter.id}>
            <img className="chapter-still" src={asset(`posters/aster-${index}.webp`)} width="1200" height="900" alt={`${chapter.label}: ${chapter.title}`} loading="lazy">
            <div className="chapter-content"><small>{String(index + 1).padStart(2, '0')} · {chapter.label}</small><h2>{chapter.title}</h2><p>{chapter.copy}</p>
              <div className="chapter-controls"><button type="button" data-previous onClick={() => goTo(active - 1)}>Previous</button><button type="button" data-next onClick={() => goTo(active + 1)}>Next chapter</button></div>
            </div>
          </article>)}
        </div>
      </section>
      <section className="after" id="details" tabIndex="-1"><h2>Ordinary product details follow.</h2><p>A client build would place verified dimensions, materials, pricing, and availability here. This fictional reference makes no product claims.</p><a href="#story">Review the construction</a></section>
    </main>
  </>;
}
