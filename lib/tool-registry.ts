import { prisma } from '@/lib/prisma';
import { ToolDefinition, ToolType, ToolMode, ToolStatus } from '@/types/tool';

/**
 * Tool Registry - Central tool management
 * Handles loading tools from database and converting to ToolDefinition
 */

// Cache for tool definitions
let toolCache: Map<string, ToolDefinition> = new Map();
let categoryCache: Map<string, any> = new Map();
let cacheTimestamp: number = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Load all published tools from database
 */
export async function loadToolsFromDb(): Promise<ToolDefinition[]> {
  try {
    const tools = await prisma.tool.findMany({
      where: {
        status: 'PUBLISHED',
      },
      include: {
        category: true,
        faqs: {
          where: { status: 'ACTIVE' },
          orderBy: { sortOrder: 'asc' },
        },
        seo: true,
      },
      orderBy: [
        { category: { sortOrder: 'asc' } },
        { sortOrder: 'asc' },
        { name: 'asc' },
      ],
    });

    return tools.map(convertDbToolToDefinition);
  } catch (err) {
    console.warn('Database unavailable in loadToolsFromDb, returning empty list:', err instanceof Error ? err.message : err);
    return [];
  }
}

/**
 * Load a single tool by slug
 */
export async function loadToolBySlug(slug: string): Promise<ToolDefinition | null> {
  try {
    const tool = await prisma.tool.findUnique({
      where: { slug },
      include: {
        category: true,
        faqs: {
          where: { status: 'ACTIVE' },
          orderBy: { sortOrder: 'asc' },
        },
        seo: true,
      },
    });

    if (!tool) return null;

    return convertDbToolToDefinition(tool);
  } catch (err) {
    console.warn(`Database unavailable in loadToolBySlug(${slug}):`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Load tool by ID (for admin)
 */
export async function loadToolById(id: string): Promise<ToolDefinition | null> {
  try {
    const tool = await prisma.tool.findUnique({
      where: { id },
      include: {
        category: true,
        faqs: { orderBy: { sortOrder: 'asc' } },
        seo: true,
      },
    });

    if (!tool) return null;

    return convertDbToolToDefinition(tool);
  } catch (err) {
    console.warn(`Database unavailable in loadToolById(${id}):`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Load all active categories
 */
export async function loadCategories() {
  try {
    const categories = await prisma.toolCategory.findMany({
      where: { status: 'ACTIVE' },
      include: {
        _count: {
          select: {
            tools: {
              where: { status: 'PUBLISHED' },
            },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return categories.map(c => ({
      ...c,
      toolCount: c._count.tools,
    }));
  } catch (err) {
    console.warn('Database unavailable in loadCategories, returning empty list:', err instanceof Error ? err.message : err);
    return [];
  }
}

/**
 * Load category by slug with its tools
 */
export async function loadCategoryWithTools(slug: string) {
  try {
    const category = await prisma.toolCategory.findUnique({
      where: { slug },
      include: {
        tools: {
          where: { status: 'PUBLISHED' },
          orderBy: { sortOrder: 'asc' },
          include: {
            seo: true,
          },
        },
      },
    });

    if (!category || category.status !== 'ACTIVE') return null;

    const { tools, ...rest } = category;
    return {
      ...rest,
      toolCount: tools.length,
      tools: tools.map((tool) => convertDbToolToDefinition({ ...tool, category: rest })),
    };
  } catch (err) {
    console.warn(`Database unavailable in loadCategoryWithTools(${slug}):`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Convert Prisma Tool to ToolDefinition
 */
function convertDbToolToDefinition(tool: any): ToolDefinition {
  // Parse JSON schemas if present
  let inputSchema: any = undefined;
  let outputSchema: any = undefined;

  if (tool.inputSchema) {
    try {
      // In a real implementation, you'd use a schema registry
      // For now, we store the schema definition as JSON
      inputSchema = tool.inputSchema;
    } catch {
      console.warn(`Failed to parse input schema for tool ${tool.slug}`);
    }
  }

  if (tool.outputSchema) {
    try {
      outputSchema = tool.outputSchema;
    } catch {
      console.warn(`Failed to parse output schema for tool ${tool.slug}`);
    }
  }

  return {
    id: tool.id,
    slug: tool.slug,
    name: tool.name,
    shortDesc: tool.shortDesc,
    longDesc: tool.longDesc || undefined,
    category: tool.category.name,
    categorySlug: tool.category.slug,
    type: tool.type as ToolType,
    mode: tool.mode as ToolMode,
    status: tool.status as ToolStatus,
    access: tool.access ?? 'PUBLIC',
    featured: tool.featured,
    sortOrder: tool.sortOrder,
    inputSchema,
    outputSchema,
    processorConfig: tool.processorConfig || {},
    guide: tool.guide || undefined,
    seo: tool.seo ? {
      title: tool.seo.title || undefined,
      description: tool.seo.description || undefined,
      canonical: tool.seo.canonical || undefined,
      robots: tool.seo.robots || undefined,
      ogTitle: tool.seo.ogTitle || undefined,
      ogDescription: tool.seo.ogDescription || undefined,
      ogImage: tool.seo.ogImage || undefined,
      twitterCard: tool.seo.twitterCard || undefined,
      twitterTitle: tool.seo.twitterTitle || undefined,
      twitterDescription: tool.seo.twitterDesc || undefined,
      twitterImage: tool.seo.twitterImage || undefined,
      structuredData: tool.seo.structuredData || undefined,
    } : undefined,
    faqs: tool.faqs?.map((f: any) => ({
      id: f.id,
      question: f.question,
      answer: f.answer,
      sortOrder: f.sortOrder,
      status: f.status,
    })),
    analyticsEvents: {
      run: `tool_run_${tool.slug}`,
      success: `tool_success_${tool.slug}`,
      error: `tool_error_${tool.slug}`,
    },
  };
}

/**
 * Get tool with cache
 */
export async function getTool(slug: string): Promise<ToolDefinition | null> {
  // Check cache
  if (toolCache.has(slug) && Date.now() - cacheTimestamp < CACHE_TTL) {
    return toolCache.get(slug)!;
  }

  // Reload cache if expired
  if (Date.now() - cacheTimestamp >= CACHE_TTL) {
    await refreshCache();
  }

  return toolCache.get(slug) || null;
}

/**
 * Refresh the tool cache
 */
export async function refreshCache(): Promise<void> {
  const tools = await loadToolsFromDb();
  toolCache.clear();
  for (const tool of tools) {
    toolCache.set(tool.slug, tool);
  }
  cacheTimestamp = Date.now();
}

/**
 * Invalidate cache (call after tool updates)
 */
export function invalidateCache(): void {
  toolCache.clear();
  categoryCache.clear();
  cacheTimestamp = 0;
}

/**
 * Get all tools grouped by category
 */
export async function getToolsByCategory(): Promise<Record<string, ToolDefinition[]>> {
  const tools = await loadToolsFromDb();
  const grouped: Record<string, ToolDefinition[]> = {};

  for (const tool of tools) {
    if (!grouped[tool.categorySlug]) {
      grouped[tool.categorySlug] = [];
    }
    grouped[tool.categorySlug].push(tool);
  }

  return grouped;
}

/**
 * Get published tools grouped by category, in category order
 */
export async function loadToolsByCategory(query?: string) {
  const tools = query ? await searchTools(query) : await loadToolsFromDb();
  const categories = await loadCategories();

  return categories
    .map((category) => ({
      slug: category.slug,
      name: category.name,
      description: category.description,
      tools: tools.filter((tool) => tool.categorySlug === category.slug),
    }))
    .filter((group) => group.tools.length > 0);
}

/**
 * Get featured tools
 */
export async function getFeaturedTools(limit = 6): Promise<ToolDefinition[]> {
  try {
    const tools = await prisma.tool.findMany({
      where: {
        status: 'PUBLISHED',
        featured: true,
      },
      include: {
        category: true,
        seo: true,
      },
      orderBy: { sortOrder: 'asc' },
      take: limit,
    });

    return tools.map(convertDbToolToDefinition);
  } catch (err) {
    console.warn('Database unavailable in getFeaturedTools:', err instanceof Error ? err.message : err);
    return [];
  }
}

/**
 * Search tools
 */
export async function searchTools(query: string): Promise<ToolDefinition[]> {
  try {
    const tools = await prisma.tool.findMany({
      where: {
        status: 'PUBLISHED',
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { shortDesc: { contains: query, mode: 'insensitive' } },
          { slug: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: {
        category: true,
        seo: true,
      },
      orderBy: { sortOrder: 'asc' },
    });

    return tools.map(convertDbToolToDefinition);
  } catch (err) {
    console.warn(`Database unavailable in searchTools(${query}):`, err instanceof Error ? err.message : err);
    return [];
  }
}