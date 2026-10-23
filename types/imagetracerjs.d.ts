/** Minimal types for imagetracerjs (https://github.com/jankovicsandras/imagetracerjs), which ships without them */
declare module 'imagetracerjs' {
  export type TracerOptions = Record<string, number | string | boolean | number[][] | undefined>;
  interface ImageTracer {
    imagedataToSVG(imgd: { width: number; height: number; data: Uint8ClampedArray }, options?: string | TracerOptions): string;
    optionpresets: Record<string, TracerOptions>;
  }
  const tracer: ImageTracer;
  export default tracer;
}
