import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { asset, CHAPTERS, mark } from './experience-config.js';

const ExperienceCanvas = lazy(() => import('./ExperienceCanvas.jsx'));
gsap.registerPlugin(ScrollTrigger);

class SceneBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { this.props.onError(error); }
  render() { return this.state.error ? null : this.props.children; }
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
  const retry = async () => {
    clearTimeout(restoreTimer.current);
    const { clearModelCache } = await import('./ExperienceCanvas.jsx');
    clearModelCache();
    setFailed(false); setLost(false); setManualStatic(false); setQualityChoice('auto'); setModelReady(false);
    setGeneration(value => value + 1);
    setStatus('Retrying the optimized scene.');
  };
  const goTo = index => {
    const chapter = CHAPTERS[Math.max(0, Math.min(3, index))];
    document.getElementById(chapter.id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    history.pushState(null, '', `#${chapter.id}`);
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
              <Suspense fallback={null}>
                <ExperienceCanvas
                  runtime={runtime} qualityChoice={qualityChoice} actualQuality={actualQuality} dpr={dpr}
                  visible={visible} hidden={hidden} unavailable={unavailable} generation={generation}
                  onReady={() => { setModelReady(true); setStatus(`Interactive GLB ready · ${actualQuality} quality`); mark('experience:interactive'); }}
                  onStats={stats => {
                    if (stats.decline) { if (qualityChoice === 'auto') setAutoQuality(current => current === 'high' ? 'medium' : 'low'); }
                    else if (root.current) { root.current.dataset.drawCalls = String(stats.calls); root.current.dataset.triangles = String(stats.triangles); }
                  }}
                  onLost={onLost} onRestored={onRestored}
                />
              </Suspense>
            </SceneBoundary>}
          </div>
          <img className="poster" data-poster src={asset(`posters/aster-${active}.webp`)} width="1200" height="900" alt={`Aster chapter ${active + 1} composition`} />
          <nav className="chapter-nav" aria-label="Lamp chapters">
            {CHAPTERS.map((chapter, index) => <a key={chapter.id} href={`#${chapter.id}`} data-chapter-link aria-current={active === index ? 'step' : undefined}>{String(index + 1).padStart(2, '0')} {chapter.label}</a>)}
          </nav>
          <p className="scene-status" data-scene-status role="status">{simpleMode ? 'Static chapter posters and complete HTML story.' : status}</p>
        </div>
        <div className="chapters">
          {CHAPTERS.map((chapter, index) => <article className="chapter" id={chapter.id} data-story-chapter key={chapter.id}>
            <img className="chapter-still" src={asset(`posters/aster-${index}.webp`)} width="1200" height="900" alt={`${chapter.label}: ${chapter.title}`} loading="lazy" />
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
