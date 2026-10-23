import { expect } from 'vitest';
import type { ProcessorMap } from '@/lib/processors/define';

/** Run a processor and return its data, failing the test if it errored */
export async function run(processors: ProcessorMap, slug: string, input: Record<string, unknown>) {
  const processor = processors[slug];
  expect(processor, `missing processor ${slug}`).toBeDefined();
  const result = await processor.execute(input);
  expect(result.error, `${slug} failed`).toBeUndefined();
  expect(result.success).toBe(true);
  return result.data as Record<string, any>;
}

/** Run a processor expecting it to fail; returns the error message */
export async function fail(processors: ProcessorMap, slug: string, input: Record<string, unknown>) {
  const result = await processors[slug].execute(input);
  expect(result.success, `${slug} should have failed`).toBe(false);
  return result.error as string;
}
