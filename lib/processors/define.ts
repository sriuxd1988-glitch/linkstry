import { z } from 'zod';
import { BaseToolProcessor, ToolExecutionResult, ToolOutput } from './base';

/**
 * Lightweight way to declare a processor: an input schema plus a run function.
 * Throw a ToolError (or any Error) from run() to report a user-facing failure.
 */

export class ToolError extends Error {
  constructor(message: string, public code = 'TOOL_ERROR') {
    super(message);
  }
}

class SimpleProcessor<S extends z.ZodTypeAny> extends BaseToolProcessor<z.infer<S>, ToolOutput> {
  protected inputSchema: S;
  protected outputSchema = z.record(z.any());

  constructor(schema: S, private run: (input: z.infer<S>) => ToolOutput | Promise<ToolOutput>) {
    super();
    this.inputSchema = schema;
  }

  async process(input: z.infer<S>): Promise<ToolExecutionResult<ToolOutput>> {
    try {
      return this.createSuccessResult(await this.run(input));
    } catch (error) {
      if (error instanceof ToolError) return this.createErrorResult(error.message, error.code);
      throw error;
    }
  }
}

export function defineProcessor<S extends z.ZodTypeAny>(
  schema: S,
  run: (input: z.infer<S>) => ToolOutput | Promise<ToolOutput>
): BaseToolProcessor<z.infer<S>, ToolOutput> {
  return new SimpleProcessor(schema, run);
}

export type ProcessorMap = Record<string, BaseToolProcessor<any, any>>;

// Common field helpers
export const MAX_TEXT = 5 * 1024 * 1024;

/** Required text input */
export const text = (message = 'Enter some text') => z.string().min(1, message).max(MAX_TEXT, 'Input too large (max 5MB)');

/** Optional text input that defaults to '' */
export const optionalText = () => z.string().max(MAX_TEXT).optional().default('');

/** Boolean that also accepts "true"/"false" strings */
export const bool = (fallback: boolean) =>
  z.preprocess((v) => (typeof v === 'string' ? v === 'true' : v), z.boolean()).optional().default(fallback);

/** Number that also accepts numeric strings; blank counts as missing */
export const num = (fallback?: number) => {
  const toNumber = (v: unknown) => (v === '' || v === null || v === undefined ? undefined : Number(v));
  const number = z.number({ required_error: 'Enter a number', invalid_type_error: 'Enter a valid number' }).finite('Enter a valid number');
  return fallback === undefined
    ? z.preprocess(toNumber, number)
    : z.preprocess(toNumber, number.optional().default(fallback));
};

/** Build a { headers, rows } table for the UI */
export function table(headers: string[], rows: (string | number)[][]) {
  return { headers, rows };
}
