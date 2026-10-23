import { z } from 'zod';
import { ToolProcessor, ToolExecutionResult, ToolInput, ToolOutput } from '@/types/tool';

export type { ToolExecutionResult, ToolInput, ToolOutput };

/**
 * Base Tool Processor
 * Abstract class that all tool processors should extend
 */

// Schemas may use .default()/.optional(), so their input type differs from the parsed output type
type Schema<T> = z.ZodType<T, z.ZodTypeDef, any>;

export abstract class BaseToolProcessor<TInput extends ToolInput = ToolInput, TOutput extends ToolOutput = ToolOutput>
  implements ToolProcessor<TInput, TOutput>
{
  protected abstract inputSchema: Schema<TInput>;
  protected abstract outputSchema: Schema<TOutput>;

  abstract process(input: TInput): Promise<ToolExecutionResult<TOutput>>;

  async validate(input: unknown): Promise<z.SafeParseReturnType<unknown, TInput>> {
    return this.inputSchema.safeParseAsync(input);
  }

  getInputSchema(): Schema<TInput> {
    return this.inputSchema;
  }

  getOutputSchema(): Schema<TOutput> {
    return this.outputSchema;
  }

  /**
   * Execute with validation and error handling
   */
  async execute(input: unknown): Promise<ToolExecutionResult<TOutput>> {
    const startTime = Date.now();

    try {
      // Validate input
      const validation = await this.validate(input);
      if (!validation.success) {
        const issue = validation.error.issues[0];
        return {
          success: false,
          error: issue ? `${issue.path.join('.') || 'input'}: ${issue.message}` : 'Invalid input',
          errorCode: 'VALIDATION_ERROR',
          durationMs: Date.now() - startTime,
          metadata: { errors: validation.error.flatten() },
        };
      }

      // Process
      const result = await this.process(validation.data);

      return {
        ...result,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorCode: 'PROCESSING_ERROR',
        durationMs: Date.now() - startTime,
      };
    }
  }

  /**
   * Create a successful result
   */
  protected createSuccessResult(data: TOutput, metadata?: Record<string, any>): ToolExecutionResult<TOutput> {
    return {
      success: true,
      data,
      durationMs: 0, // Will be set by execute()
      metadata,
    };
  }

  /**
   * Create an error result
   */
  protected createErrorResult(error: string, errorCode: string, metadata?: Record<string, any>): ToolExecutionResult<TOutput> {
    return {
      success: false,
      error,
      errorCode,
      durationMs: 0,
      metadata,
    };
  }
}

/**
 * Client-side only processor (runs in browser)
 */
export abstract class ClientToolProcessor<TInput extends ToolInput = ToolInput, TOutput extends ToolOutput = ToolOutput>
  extends BaseToolProcessor<TInput, TOutput> {
  // Client processors don't need server-side execution
  // They're imported and run directly in the browser
}

/**
 * Server-side processor (runs on server via API)
 */
export abstract class ServerToolProcessor<TInput extends ToolInput = ToolInput, TOutput extends ToolOutput = ToolOutput>
  extends BaseToolProcessor<TInput, TOutput> {
  // Server processors can access Node.js APIs, database, etc.
}

/**
 * Hybrid processor (client UI with server processing)
 */
export abstract class HybridToolProcessor<TInput extends ToolInput = ToolInput, TOutput extends ToolOutput = ToolOutput>
  extends BaseToolProcessor<TInput, TOutput> {
  // Hybrid: client handles UI, server handles heavy processing
}
