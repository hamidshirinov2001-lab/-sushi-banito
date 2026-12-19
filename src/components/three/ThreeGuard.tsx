'use client';
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { markWebGLBroken } from './utils';

/**
 * Wraps one 3D scene so that WebGL problems never break the page:
 * - any error thrown while creating or rendering the scene shows `fallback` instead (error boundary);
 * - if the browser drops the GPU context (memory pressure, tab in background, driver reset) the fallback is shown
 *   at once, and when the context comes back the scene is rebuilt from scratch;
 * - after repeated losses it stays on the fallback, so a weak device is not stuck in a loop.
 */
class Boundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[3d] scene disabled:', error instanceof Error ? error.message : error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function ThreeGuard({ children, fallback, onFallback }: { children: ReactNode; fallback: ReactNode; onFallback?: (on: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [gen, setGen] = useState(0); // remount key: a fresh renderer after a restored context
  const [lost, setLost] = useState(false);
  const [dead, setDead] = useState(false);
  const losses = useRef(0);

  const fail = useCallback(() => {
    markWebGLBroken();
    setDead(true);
  }, []);

  useEffect(() => {
    onFallback?.(lost || dead);
  }, [lost, dead, onFallback]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // context events do not bubble, so listen in the capture phase on the wrapper
    const onLost = (e: Event) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      e.preventDefault(); // tells the browser we want the context back
      losses.current += 1;
      setLost(true);
      if (losses.current >= 3) fail();
    };
    const onRestored = (e: Event) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      setLost(false);
      setGen((g) => g + 1);
    };
    el.addEventListener('webglcontextlost', onLost, true);
    el.addEventListener('webglcontextrestored', onRestored, true);
    return () => {
      el.removeEventListener('webglcontextlost', onLost, true);
      el.removeEventListener('webglcontextrestored', onRestored, true);
    };
  }, [fail]);

  return (
    <div ref={box} className="absolute inset-0">
      {dead ? (
        fallback
      ) : (
        <>
          {/* a lost context leaves a blank (often white) canvas: hide it until the scene is rebuilt */}
          <div className="absolute inset-0" style={{ visibility: lost ? 'hidden' : 'visible' }}>
            <Boundary key={gen} fallback={fallback} onError={fail}>
              {children}
            </Boundary>
          </div>
          {lost && <div className="absolute inset-0">{fallback}</div>}
        </>
      )}
    </div>
  );
}
