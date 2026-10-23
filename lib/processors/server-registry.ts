import type { ProcessorMap } from './define';

/**
 * Category modules that must run on the server (network access, secrets).
 * Tools using them have mode SERVER and are executed through /api/tools/[slug].
 */
export const serverModules: Record<string, () => Promise<ProcessorMap>> = {
  network: () => import('./modules/network').then((m) => m.processors),
  audit: () => import('./modules/audit').then((m) => m.processors),
};
