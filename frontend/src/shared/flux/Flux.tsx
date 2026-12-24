import { useEffect, useRef } from 'react';
import type { FluxIntensity } from './particles.ts';
import { runFlux, type FluxControls } from './run-flux.ts';
import './flux.css';

/** Le fond Flux : des particules reliées, derrière tout le site. Purement décoratif. */
export function Flux({ intensity }: { readonly intensity: FluxIntensity }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fluxRef = useRef<FluxControls>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const flux = runFlux(canvasRef.current);
    fluxRef.current = flux;
    return flux.stop;
  }, []);

  // Un effet à part : changer d'intensité garde les particules où elles sont.
  useEffect(() => {
    fluxRef.current?.setIntensity(intensity);
  }, [intensity]);

  return <canvas ref={canvasRef} className={`flux flux--${intensity}`} aria-hidden="true" />;
}
