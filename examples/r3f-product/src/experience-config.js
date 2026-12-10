export const asset = path => new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;
export const MODEL_URL = asset('models/aster-lamp.optimized.glb');
export const CHAPTERS = [
  { id: 'lamp-base', label: 'Base', title: 'A weighted starting point.', copy: 'The base remains the visual anchor while the camera establishes the complete object. React state changes only for discrete chapter and lifecycle events.' },
  { id: 'lamp-stem', label: 'Stem', title: 'The support separates from the base.', copy: 'ScrollTrigger writes normalized progress into a ref. useFrame reads that ref and invalidates demand rendering without a React render per scroll tick.' },
  { id: 'lamp-shade', label: 'Shade', title: 'Light and material become the focus.', copy: 'The same GLB and KTX2 material are reframed for portrait. Performance pressure can lower DPR while every word and action stays intact.' },
  { id: 'lamp-complete', label: 'Assembly', title: 'The parts return to one composition.', copy: 'The camera settles and rendering stops. Mount, unmount, retry, and preference changes all have explicit resource cleanup.' }
];
export const POSES = [
  { at: 0, position: [4.4, 2.2, 7.6], target: [0, .15, 0], rotation: -.42 },
  { at: .42, position: [3.2, 1.1, 6.1], target: [0, .15, 0], rotation: .15 },
  { at: .7, position: [2.3, 3.2, 5.4], target: [0, 1.1, 0], rotation: .62 },
  { at: 1, position: [4.4, 2.2, 7.6], target: [0, .15, 0], rotation: .18 }
];
export const mark = name => { try { performance.mark(name); } catch { /* optional instrumentation */ } };
