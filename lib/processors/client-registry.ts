import type { BaseToolProcessor } from './base';
import type { ProcessorMap } from './define';

/**
 * Category modules: each exports `processors`, a map of tool slug -> processor.
 * A tool picks its module with processorConfig.module. Loaded lazily, one module per page.
 */
export const clientModules: Record<string, () => Promise<ProcessorMap>> = {
  encoding: () => import('./modules/encoding').then((m) => m.processors),
  text: () => import('./modules/text').then((m) => m.processors),
  code: () => import('./modules/code').then((m) => m.processors),
  security: () => import('./modules/security').then((m) => m.processors),
  units: () => import('./modules/units').then((m) => m.processors),
  image: () => import('./modules/image').then((m) => m.processors),
  seo: () => import('./modules/seo').then((m) => m.processors),
  fun: () => import('./modules/fun').then((m) => m.processors),
  web: () => import('./modules/web').then((m) => m.processors),
  calc: () => import('./modules/calc').then((m) => m.processors),
  invest: () => import('./modules/invest').then((m) => m.processors),
  finance: () => import('./modules/finance').then((m) => m.processors),
  market: () => import('./modules/market').then((m) => m.processors),
  health: () => import('./modules/health').then((m) => m.processors),
  maths: () => import('./modules/maths').then((m) => m.processors),
  practical: () => import('./modules/practical').then((m) => m.processors),
  tvm: () => import('./modules/tvm').then((m) => m.processors),
  mathplus: () => import('./modules/mathplus').then((m) => m.processors),
  science: () => import('./modules/science').then((m) => m.processors),
  home: () => import('./modules/home').then((m) => m.processors),
  extras: () => import('./modules/extras').then((m) => m.processors),
};

/**
 * Find the browser-side processor for a tool, if it has one.
 */
export async function loadClientProcessor(
  slug: string,
  moduleName?: string
): Promise<BaseToolProcessor<any, any> | undefined> {
  if (moduleName && clientModules[moduleName]) {
    return (await clientModules[moduleName]())[slug];
  }
  return undefined;
}
