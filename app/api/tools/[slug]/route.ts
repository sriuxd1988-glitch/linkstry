import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { validateOutboundUrl, safeFetch, resolveAndValidateHostname, DEFAULT_SECURITY_CONFIG } from '@/lib/security';
import { ToolExecutionResult } from '@/types/tool';
import { serverModules } from '@/lib/processors/server-registry';
import { rateLimit } from '@/lib/rate-limit';
import { canUseTool, lockReason } from '@/lib/tool-access';
import { getCurrentUser } from '@/lib/user-auth';
import { getSiteConfig } from '@/lib/site-config-server';
import { loadToolBySlug } from '@/lib/tool-registry';

/**
 * Tool Definition GET API Route
 * Returns the tool definition for embedded dashboard execution
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  try {
    const tool = await loadToolBySlug(slug);
    if (!tool || tool.status !== 'PUBLISHED') {
      return NextResponse.json({ error: 'Tool not found' }, { status: 404 });
    }
    return NextResponse.json(tool);
  } catch (error) {
    console.error('Error fetching tool by slug:', error);
    return NextResponse.json({ error: 'Failed to fetch tool' }, { status: 500 });
  }
}

/**
 * Tool Execution API Route
 * Handles server-side tool execution with security protections
 */

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const startTime = Date.now();

  try {
    // Parse input
    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return NextResponse.json<ToolExecutionResult>({
        success: false,
        error: 'Request body must be valid JSON',
        errorCode: 'INVALID_JSON',
        durationMs: Date.now() - startTime,
      }, { status: 400 });
    }

    // Load tool from database
    const tool = await prisma.tool.findUnique({
      where: { slug },
      include: { category: true },
    });

    if (!tool) {
      return NextResponse.json<ToolExecutionResult>({
        success: false,
        error: 'Tool not found',
        errorCode: 'TOOL_NOT_FOUND',
        durationMs: Date.now() - startTime,
      }, { status: 404 });
    }

    if (tool.status !== 'PUBLISHED') {
      return NextResponse.json<ToolExecutionResult>({
        success: false,
        error: 'Tool is not available',
        errorCode: 'TOOL_UNAVAILABLE',
        durationMs: Date.now() - startTime,
      }, { status: 403 });
    }

    // Maintenance mode (System settings): only admins can run server tools
    if ((await getSiteConfig()).system.maintenance && (await getCurrentUser())?.plan !== 'admin') {
      return NextResponse.json<ToolExecutionResult>({
        success: false,
        error: 'The site is down for maintenance. Please try again soon.',
        errorCode: 'MAINTENANCE',
        durationMs: Date.now() - startTime,
      }, { status: 503, headers: { 'Retry-After': '600' } });
    }

    // Tools limited to accounts or paid plans check the caller's plan here, so the API can't be used to get around the lock
    if (tool.access !== 'PUBLIC') {
      const user = await getCurrentUser();
      if (!canUseTool(tool.access, user?.plan ?? null)) {
        const signin = lockReason(tool.access, user?.plan ?? null) === 'signin';
        return NextResponse.json<ToolExecutionResult>({
          success: false,
          error: signin ? 'Log in or sign up (free) to use this tool.' : 'This tool is part of the paid plan.',
          errorCode: signin ? 'LOGIN_REQUIRED' : 'PAID_PLAN_REQUIRED',
          durationMs: Date.now() - startTime,
        }, { status: signin ? 401 : 403 });
      }
    }

    // Server-side tools live in category modules (lib/processors/server-registry)
    const moduleName = (tool.processorConfig as Record<string, any> | null)?.module;
    const processor = moduleName && serverModules[moduleName] ? (await serverModules[moduleName]())[tool.slug] : undefined;

    if (processor) {
      const config = (tool.processorConfig ?? {}) as Record<string, any>;
      const clientIp =
        request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || '::1';

      // Server tools make outbound connections, so limit how often one visitor can run them
      const { windowMs, maxRequests } = DEFAULT_SECURITY_CONFIG.rateLimit!;
      const limit = rateLimit(`tool:${clientIp}`, maxRequests, windowMs);
      if (!limit.ok) {
        return NextResponse.json<ToolExecutionResult>({
          success: false,
          error: `Too many requests. Please wait ${limit.retryAfterSec} seconds and try again.`,
          errorCode: 'RATE_LIMITED',
          durationMs: Date.now() - startTime,
        }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
      }

      // Tools like "What's My IP" get the caller's details from the server, never from the body
      const processorInput = config.injectClientInfo
        ? {
            ...(input as object),
            clientIp,
            clientUserAgent: request.headers.get('user-agent') ?? '',
            clientLanguage: request.headers.get('accept-language') ?? '',
          }
        : input;

      // Execute server-side processor
      const result = await processor.execute(processorInput);

      // Log analytics
      await logToolUsage(tool.id, result);

      return NextResponse.json(result);
    }

    // Handle network tools that need special processing
    if (tool.type === 'NETWORK') {
      const result = await executeNetworkTool(tool, (input ?? {}) as Record<string, any>);
      await logToolUsage(tool.id, result);
      return NextResponse.json(result);
    }

    // Tool not implemented for server-side
    return NextResponse.json<ToolExecutionResult>({
      success: false,
      error: 'Server-side execution not implemented for this tool',
      errorCode: 'NOT_IMPLEMENTED',
      durationMs: Date.now() - startTime,
    }, { status: 501 });

  } catch (error) {
    console.error(`Tool execution error for ${slug}:`, error);
    return NextResponse.json<ToolExecutionResult>({
      success: false,
      error: 'Internal server error',
      errorCode: 'SERVER_ERROR',
      durationMs: Date.now() - startTime,
    }, { status: 500 });
  }
}

/**
 * Execute network tools with SSRF protection
 */
async function executeNetworkTool(
  tool: any,
  input: Record<string, any>
): Promise<ToolExecutionResult> {
  const config = DEFAULT_SECURITY_CONFIG;

  const target = input.target || input.url || input.hostname;
  if (!target) {
    return {
      success: false,
      error: 'Target URL/hostname/IP is required',
      errorCode: 'MISSING_TARGET',
      durationMs: 0,
    };
  }

  // Validate URL
  const validation = validateOutboundUrl(target, config);
  if (!validation.valid) {
    return {
      success: false,
      error: validation.error || 'Invalid target',
      errorCode: 'INVALID_TARGET',
      durationMs: 0,
    };
  }

  // For tools that need hostname resolution
  if (tool.slug === 'hostname-to-ip' || tool.slug === 'ip-to-hostname' || tool.slug === 'dns-lookup') {
    const hostname = validation.url?.hostname || target;
    const resolved = await resolveAndValidateHostname(hostname, config);
    if (!resolved.allowed) {
      return {
        success: false,
        error: resolved.error || 'Hostname resolves to blocked IP',
        errorCode: 'BLOCKED_IP',
        durationMs: 0,
      };
    }

    // Perform the actual DNS lookup
    // This would use a proper DNS library in production
    return {
      success: true,
      data: {
        hostname,
        ips: resolved.ips,
        result: `Resolved ${hostname} to: ${resolved.ips.join(', ')}`,
      },
      durationMs: 0,
    };
  }

  // For HTTP-based tools (status checker, redirect checker, etc.)
  if (validation.url) {
    try {
      const response = await safeFetch(validation.url.toString(), {
        method: 'HEAD', // Use HEAD for status checks
      }, config);

      return {
        success: true,
        data: {
          status: response.status,
          statusText: response.statusText,
          headers: Object.fromEntries(response.headers.entries()),
          result: `HTTP ${response.status} ${response.statusText}`,
        },
        durationMs: 0,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network request failed',
        errorCode: 'NETWORK_ERROR',
        durationMs: 0,
      };
    }
  }

  return {
    success: false,
    error: 'Network tool execution not implemented',
    errorCode: 'NOT_IMPLEMENTED',
    durationMs: 0,
  };
}

/**
 * Log tool usage for analytics
 */
async function logToolUsage(toolId: string, result: ToolExecutionResult): Promise<void> {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    await prisma.toolUsage.upsert({
      where: {
        toolId_date: {
          toolId,
          date: today,
        },
      },
      update: {
        runs: { increment: 1 },
        successCount: { increment: result.success ? 1 : 0 },
        errorCount: { increment: result.success ? 0 : 1 },
        avgDurationMs: result.durationMs, // Simplified - would need proper averaging
      },
      create: {
        toolId,
        date: today,
        runs: 1,
        successCount: result.success ? 1 : 0,
        errorCount: result.success ? 0 : 1,
        avgDurationMs: result.durationMs,
      },
    });

    // Log detailed event
    await prisma.analyticsEvent.create({
      data: {
        event: result.success ? 'tool_success' : 'tool_error',
        toolId,
        data: {
          errorCode: result.errorCode,
          durationMs: result.durationMs,
        },
      },
    });
  } catch (error) {
    // Don't fail the request if analytics logging fails
    console.error('Analytics logging failed:', error);
  }
}