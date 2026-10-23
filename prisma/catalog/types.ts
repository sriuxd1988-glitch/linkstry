/**
 * Tool catalog entries, one file per category. The seed upserts these into the database.
 * processorConfig.module names the processor module (lib/processors/modules/<module>.ts)
 * and processorConfig.widget names an interactive widget (components/tools/widgets).
 */

import type { ToolGuide } from '../../types/tool';

export type CatalogToolType = 'TEXT' | 'IMAGE' | 'NETWORK' | 'DATA' | 'CODE' | 'SECURITY' | 'UNIT_CONVERTER' | 'FUN';

export interface CatalogTool {
  name: string;
  slug: string;
  shortDesc: string;
  longDesc?: string;
  type: CatalogToolType;
  mode?: 'CLIENT' | 'SERVER';
  featured?: boolean;
  processorConfig: Record<string, any> & ({ module: string } | { widget: string });
  /** Shown on the tool page: how it works, requirements, tips, examples */
  guide?: ToolGuide;
  /** Frequently asked questions (replace the tool's FAQs when seeded) */
  faqs?: { q: string; a: string }[];
}

export interface CatalogCategory {
  /** Slug of an existing category */
  category: string;
  tools: CatalogTool[];
}

// Option builders for processorConfig.options
export const select = (key: string, label: string, options: [string, string][], defaultValue?: string) => ({
  key,
  type: 'select',
  label,
  options: options.map(([value, text]) => ({ value, label: text })),
  default: defaultValue ?? options[0][0],
});

export const checkbox = (key: string, label: string, defaultValue = false) => ({
  key,
  type: 'checkbox',
  label,
  default: defaultValue,
});

export const field = (
  key: string,
  label: string,
  type: 'text' | 'number' | 'textarea' | 'date' | 'datetime-local' | 'time' | 'color' = 'text',
  extra: Record<string, any> = {}
) => ({ key, type, label, ...extra });

/** Show a field only while another field has one of the given values */
export const when = <T extends object>(option: T, key: string, ...values: (string | number | boolean)[]) => ({
  ...option,
  showWhen: { key, values },
});
