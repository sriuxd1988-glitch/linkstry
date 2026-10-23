import { z } from 'zod';

export const ToolInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers and dashes')
    .max(120),
  shortDesc: z.string().trim().min(1, 'Short description is required').max(300),
  longDesc: z.string().trim().max(10000).nullable().optional().transform((v) => v || null),
  categoryId: z.string().min(1, 'Choose a category'),
  type: z.enum(['TEXT', 'IMAGE', 'NETWORK', 'DATA', 'CODE', 'SECURITY', 'UNIT_CONVERTER', 'FUN']),
  mode: z.enum(['CLIENT', 'SERVER', 'HYBRID']),
  status: z.enum(['DRAFT', 'PUBLISHED', 'DISABLED', 'ARCHIVED']),
  featured: z.boolean().optional().default(false),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(0),
});
