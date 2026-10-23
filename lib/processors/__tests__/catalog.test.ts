import { describe, expect, it } from 'vitest';
import { catalog } from '@/prisma/catalog';
import { clientModules } from '@/lib/processors/client-registry';
import { serverModules } from '@/lib/processors/server-registry';
import { widgetNames } from '@/components/tools/widgets/names';

const allTools = catalog.flatMap((group) => group.tools.map((tool) => ({ ...tool, category: group.category })));

describe('tool catalog', () => {
  it('has unique slugs', () => {
    const slugs = allTools.map((t) => t.slug);
    expect(slugs.length).toBe(new Set(slugs).size);
  });

  it.each(allTools.map((t) => [t.slug, t] as const))('%s has a processor or widget', async (_slug, tool) => {
    const config = tool.processorConfig as Record<string, any>;
    if (config.widget) {
      expect(widgetNames).toContain(config.widget);
      return;
    }
    const registry = tool.mode === 'SERVER' ? serverModules : clientModules;
    expect(registry[config.module], `module "${config.module}" is not registered`).toBeDefined();
    const processors = await registry[config.module]();
    expect(processors[tool.slug], `no processor for ${tool.slug} in ${config.module}`).toBeDefined();
  });

  it.each(allTools.filter((t) => (t.processorConfig as any).defaults).map((t) => [t.slug, t] as const))(
    '%s defaults pass validation together with option defaults',
    async (_slug, tool) => {
      const config = tool.processorConfig as Record<string, any>;
      const registry = tool.mode === 'SERVER' ? serverModules : clientModules;
      const processor = (await registry[config.module]())[tool.slug];
      expect(processor).toBeDefined();
    }
  );
});
