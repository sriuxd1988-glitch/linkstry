import { z } from 'zod';
import type { ToolType, ToolMode, ToolStatus } from '@prisma/client';

export type { ToolType, ToolMode, ToolStatus };

// ============================================
// CORE TYPES
// ============================================

export interface ToolDefinition {
  id: string;
  slug: string;
  name: string;
  shortDesc: string;
  longDesc?: string;
  category: string;
  categorySlug: string;
  type: ToolType;
  mode: ToolMode;
  status: ToolStatus;
  /** Who may use it: everyone, signed-in accounts, or paid plans (lib/tool-access.ts) */
  access?: 'PUBLIC' | 'FREE' | 'PAID';
  featured: boolean;
  sortOrder: number;

  // Input/Output validation
  inputSchema?: z.ZodSchema<any>;
  outputSchema?: z.ZodSchema<any>;

  // Processor configuration
  processorConfig?: Record<string, any>;

  // SEO
  seo?: ToolSeoData;

  // User guide: how it works, requirements, tips, examples
  guide?: ToolGuide;

  // FAQs
  faqs?: ToolFaq[];

  // Analytics event names
  analyticsEvents?: {
    run: string;
    success: string;
    error: string;
  };
}

export interface ToolSeoData {
  title?: string;
  description?: string;
  canonical?: string;
  robots?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  structuredData?: Record<string, any>;
}

export interface ToolExample {
  /** Short chip label, e.g. "google.com MX records" */
  label: string;
  /** Input values to fill in (same keys the tool's processor expects; widgets may take lists and option groups) */
  input: Record<string, string | number | boolean | string[] | Record<string, string | number | boolean>>;
}

export interface ToolGuide {
  /** Step-by-step explanation of what happens when the tool runs */
  howItWorks: string[];
  /** What the user needs to provide or have for the tool to work */
  requirements: string[];
  /** Practical tips and things worth knowing */
  tips?: string[];
  /** Honest limits of the tool */
  limitations?: string[];
  /** Where the tool runs and what data leaves the browser */
  privacy?: string;
  /** Ready-made inputs users can try */
  examples?: ToolExample[];
  /** Calculators: the formulas used, with what each symbol means */
  formula?: { expression: string; where?: [string, string][]; note?: string }[];
  /** Calculators: examples worked through in words */
  workedExamples?: { title: string; text: string }[];
  /** Calculators: terms explained */
  definitions?: [string, string][];
}

export interface ToolFaq {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  status: 'ACTIVE' | 'HIDDEN';
}

// ============================================
// EXECUTION TYPES
// ============================================

export type ToolInput = Record<string, any>;
export type ToolOutput = Record<string, any>;

export interface ToolExecutionResult<T = ToolOutput> {
  success: boolean;
  data?: T;
  error?: string;
  errorCode?: string;
  durationMs: number;
  metadata?: Record<string, any>;
}

export interface ToolProcessor<TInput = ToolInput, TOutput = ToolOutput> {
  validate: (input: unknown) => Promise<z.SafeParseReturnType<unknown, TInput>>;
  process: (input: TInput) => Promise<ToolExecutionResult<TOutput>>;
  getInputSchema: () => z.ZodType<TInput, z.ZodTypeDef, unknown>;
  getOutputSchema: () => z.ZodType<TOutput, z.ZodTypeDef, unknown>;
}

// ============================================
// TOOL FAMILY TYPES
// ============================================

export type ToolFamily = 'text' | 'image' | 'network' | 'data' | 'code' | 'security' | 'converter' | 'fun';

export interface ToolFamilyConfig {
  family: ToolFamily;
  label: string;
  description: string;
  icon: string;
  defaultMode: ToolMode;
  commonComponents: string[];
}

export const TOOL_FAMILIES: Record<ToolFamily, ToolFamilyConfig> = {
  text: {
    family: 'text',
    label: 'Text & Encoding',
    description: 'Text manipulation, encoding, decoding, and transformation tools',
    icon: 'Type',
    defaultMode: 'CLIENT',
    commonComponents: ['TextArea', 'Select', 'Button', 'CopyButton', 'DownloadButton'],
  },
  image: {
    family: 'image',
    label: 'Image Tools',
    description: 'Image processing, conversion, compression, and analysis',
    icon: 'Image',
    defaultMode: 'CLIENT',
    commonComponents: ['FileUpload', 'CanvasPreview', 'Slider', 'Select', 'DownloadButton'],
  },
  network: {
    family: 'network',
    label: 'Network & DNS',
    description: 'Network diagnostics, DNS lookups, and connectivity tools',
    icon: 'Globe',
    defaultMode: 'SERVER',
    commonComponents: ['UrlInput', 'IpInput', 'Select', 'ResultsTable', 'StatusBadge'],
  },
  data: {
    family: 'data',
    label: 'Code & Data',
    description: 'Format conversion, validation, and formatting for code and data',
    icon: 'Code',
    defaultMode: 'CLIENT',
    commonComponents: ['CodeEditor', 'Select', 'Button', 'CopyButton', 'DownloadButton'],
  },
  code: {
    family: 'code',
    label: 'Developer Tools',
    description: 'Minification, formatting, obfuscation, and code analysis',
    icon: 'Terminal',
    defaultMode: 'CLIENT',
    commonComponents: ['CodeEditor', 'Select', 'Button', 'CopyButton', 'DownloadButton'],
  },
  security: {
    family: 'security',
    label: 'Security & Hashing',
    description: 'Password generation, hash computation, and security utilities',
    icon: 'Shield',
    defaultMode: 'CLIENT',
    commonComponents: ['TextArea', 'Select', 'Slider', 'Button', 'CopyButton', 'StrengthMeter'],
  },
  converter: {
    family: 'converter',
    label: 'Unit Converters',
    description: 'Unit conversion across various measurement systems',
    icon: 'Scale',
    defaultMode: 'CLIENT',
    commonComponents: ['NumberInput', 'UnitSelect', 'ResultsGrid', 'SwapButton'],
  },
  fun: {
    family: 'fun',
    label: 'Fun & Utilities',
    description: 'Calculators, games, generators, and entertainment tools',
    icon: 'Gamepad2',
    defaultMode: 'CLIENT',
    commonComponents: ['NumberInput', 'Select', 'Button', 'Canvas', 'Timer'],
  },
};

// ============================================
// CLIENT-SIDE TOOL INTERFACES
// ============================================

export interface ClientToolProps {
  tool: ToolDefinition;
  onExecute?: (input: ToolInput) => Promise<ToolExecutionResult>;
  onResult?: (result: ToolExecutionResult) => void;
}

export interface ServerToolProps {
  tool: ToolDefinition;
  onExecute?: (input: ToolInput) => Promise<ToolExecutionResult>;
}

// ============================================
// SECURITY TYPES
// ============================================

export interface SecurityConfig {
  maxInputSize: number;        // bytes
  maxOutputSize: number;       // bytes
  maxExecutionTime: number;    // ms
  allowedDomains?: string[];   // for network tools
  blockedIps?: string[];       // CIDR notation
  requireAuth?: boolean;
  rateLimit?: {
    windowMs: number;
    maxRequests: number;
  };
}

export const DEFAULT_SECURITY_CONFIG: SecurityConfig = {
  maxInputSize: 10 * 1024 * 1024,      // 10 MB
  maxOutputSize: 50 * 1024 * 1024,     // 50 MB
  maxExecutionTime: 30000,              // 30 seconds
  blockedIps: [
    '127.0.0.0/8',      // Loopback
    '10.0.0.0/8',       // Private Class A
    '172.16.0.0/12',    // Private Class B
    '192.168.0.0/16',   // Private Class C
    '169.254.0.0/16',   // Link-local
    '::1/128',          // IPv6 loopback
    'fc00::/7',         // IPv6 private
    'fe80::/10',        // IPv6 link-local
  ],
  rateLimit: {
    windowMs: 60000,    // 1 minute
    maxRequests: 30,    // 30 requests per minute
  },
};

// ============================================
// ANALYTICS TYPES
// ============================================

export interface ToolAnalyticsEvent {
  event: string;
  toolId: string;
  toolSlug: string;
  sessionId?: string;
  userId?: string;
  inputSize?: number;
  outputSize?: number;
  durationMs: number;
  success: boolean;
  errorCode?: string;
  metadata?: Record<string, any>;
  timestamp: Date;
}