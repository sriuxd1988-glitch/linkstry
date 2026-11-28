'use client';
import Link from 'next/link';
import dynamic from 'next/dynamic';

import { useState, useCallback, useRef, useEffect } from 'react';
import { ToolDefinition, ToolInput, ToolExecutionResult, ToolFamily } from '@/types/tool';
import { Loader2, Copy, Download, Check, AlertCircle, Play, ArrowLeftRight, FileUp, FileText, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { loadClientProcessor } from '@/lib/processors/client-registry';
import { recordRecent } from '@/lib/user-tools';
import { FavouriteButton } from './FavouriteButton';
import { ShareBar } from './ShareBar';
import { ToolAccessGate } from './ToolAccessGate';
import { isEmbeddable } from '@/lib/embed';
import { decodeInputs } from '@/lib/calc-url';
import type { CalcOption } from './CalculatorToolUI';

const BatchImages = dynamic(() => import('./BatchImages').then((m) => m.BatchImages));
const CalculatorToolUI = dynamic(() => import('./CalculatorToolUI').then((m) => m.CalculatorToolUI));
export const MAX_BATCH = 20;

// Interactive tools (timers, calculators, editors) that don't follow the input -> output pattern
const ToolWidget = dynamic(() => import('./widgets').then((m) => m.ToolWidget), {
  loading: () => (
    <div className="min-h-[200px] flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  ),
});

interface ToolEngineProps {
  tool: ToolDefinition;
  initialInput?: ToolInput;
  onResult?: (result: ToolExecutionResult) => void;
  /** Shown inside another website (/embed/...): compact header, no sharing or favourites */
  embedded?: boolean;
}

interface ToolUIProps {
  tool: ToolDefinition;
  input: ToolInput;
  setInput: React.Dispatch<React.SetStateAction<ToolInput>>;
  result: ToolExecutionResult | null;
  isLoading: boolean;
  /** quiet: no spinner and keep the old result until the new one is ready (live converters) */
  execute: (opts?: { quiet?: boolean }) => Promise<void>;
  copyResult: () => void;
  downloadResult: () => void;
}

interface ToolOption {
  key: string;
  type: 'select' | 'range' | 'number' | 'checkbox' | 'text' | 'textarea' | 'date' | 'datetime-local' | 'time' | 'color';
  placeholder?: string;
  wide?: boolean;
  /** Only show this field while another field has one of these values */
  showWhen?: { key: string; values: (string | number | boolean)[] };
  label: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  default?: any;
}

// processorConfig.options may be an array of options or an object keyed by option key
function getToolOptions(tool: ToolDefinition): ToolOption[] {
  const raw = tool.processorConfig?.options;
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  return Object.entries(raw).map(([key, option]: [string, any]) => ({ key, ...option }));
}

function getDefaultInput(tool: ToolDefinition): ToolInput {
  // Fixed values a tool always sends (e.g. the target format of a converter)
  const input: ToolInput = { ...(tool.processorConfig?.defaults || {}) };
  const operations = tool.processorConfig?.operations;
  if (Array.isArray(operations) && operations.length) {
    input.operation = operations[0];
  }
  for (const option of getToolOptions(tool)) {
    if (option.default !== undefined) input[option.key] = option.default;
  }
  const units = tool.processorConfig?.units;
  // processorConfig.defaults may pick the starting units; otherwise the first two are used
  if (Array.isArray(units) && units.length > 1) {
    input.fromUnit ??= units[0].value;
    input.toUnit ??= units[1].value;
  }
  return input;
}

function formatOptionValue(option: ToolOption, value: any): string {
  if (option.unit === '%' && typeof value === 'number' && value <= 1) {
    return `${Math.round(value * 100)}%`;
  }
  return `${value}${option.unit || ''}`;
}

const inputClass =
  'w-full px-3 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent';

const OptionFields: React.FC<Pick<ToolUIProps, 'tool' | 'input' | 'setInput' | 'isLoading'>> = ({
  tool,
  input,
  setInput,
  isLoading,
}) => {
  const options = getToolOptions(tool).filter(
    (option) => !option.showWhen || option.showWhen.values.includes(input[option.showWhen.key])
  );
  if (!options.length) return null;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {options.map((option) => {
        const value = input[option.key] ?? option.default;
        const id = `option-${option.key}`;
        return (
          <div
            key={option.key}
            className={cn(
              option.type === 'checkbox' && 'flex items-center gap-2',
              (option.wide || option.type === 'textarea') && 'sm:col-span-2'
            )}
          >
            {option.type === 'checkbox' ? (
              <>
                <input
                  id={id}
                  type="checkbox"
                  checked={Boolean(value)}
                  onChange={(e) => setInput((prev) => ({ ...prev, [option.key]: e.target.checked }))}
                  className="h-4 w-4 rounded border-input"
                  disabled={isLoading}
                />
                <label htmlFor={id} className="text-sm text-muted-foreground">{option.label}</label>
              </>
            ) : (
              <>
                <label htmlFor={id} className="block text-sm font-medium text-muted-foreground mb-1">
                  {option.label}
                </label>
                {option.type === 'select' ? (
                  <select
                    id={id}
                    value={value ?? ''}
                    onChange={(e) => setInput((prev) => ({ ...prev, [option.key]: e.target.value }))}
                    className={inputClass}
                    disabled={isLoading}
                  >
                    {option.options?.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                ) : option.type === 'range' ? (
                  <div className="flex items-center gap-3">
                    <input
                      id={id}
                      type="range"
                      min={option.min}
                      max={option.max}
                      step={option.step || 1}
                      value={value ?? option.min ?? 0}
                      onChange={(e) => setInput((prev) => ({ ...prev, [option.key]: parseFloat(e.target.value) }))}
                      className="flex-1"
                      disabled={isLoading}
                    />
                    <span className="text-sm text-muted-foreground w-12 text-right">
                      {formatOptionValue(option, value)}
                    </span>
                  </div>
                ) : option.type === 'textarea' ? (
                  <textarea
                    id={id}
                    rows={4}
                    value={value ?? ''}
                    placeholder={option.placeholder}
                    onChange={(e) => setInput((prev) => ({ ...prev, [option.key]: e.target.value }))}
                    className={cn(inputClass, 'font-mono text-sm')}
                    disabled={isLoading}
                  />
                ) : (
                  <input
                    id={id}
                    type={option.type || 'text'}
                    min={option.min}
                    max={option.max}
                    step={option.step ?? (option.type === 'number' ? 'any' : undefined)}
                    value={value ?? ''}
                    placeholder={option.placeholder}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        [option.key]:
                          option.type === 'number' && e.target.value !== '' ? e.target.valueAsNumber : e.target.value,
                      }))
                    }
                    className={cn(
                      inputClass,
                      option.type === 'color' && 'h-10 p-1',
                      (option.type === 'date' || tool.slug === 'age-calculator') && 'max-w-xs sm:max-w-sm'
                    )}
                    disabled={isLoading}
                  />
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

const RunButton: React.FC<{ onClick: () => void; isLoading: boolean; disabled?: boolean; label?: string }> = ({
  onClick,
  isLoading,
  disabled,
  label = 'Run',
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={isLoading || disabled}
    className="w-full py-3 px-4 bg-primary text-primary-foreground rounded-full font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
  >
    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
    {label}
  </button>
);

const ErrorPanel: React.FC<{ result: ToolExecutionResult; className?: string }> = ({ result, className }) => (
  <div className={cn('p-4 border border-destructive/50 bg-destructive/10 rounded-lg text-destructive', className)}>
    <div className="flex items-center gap-2 mb-2">
      <AlertCircle className="h-5 w-5" />
      <span className="font-medium">Error</span>
    </div>
    <p>{result.error}</p>
  </div>
);

/** An output image; hidden if it loads smaller than minWidth (e.g. a "not available" placeholder) */
const ResultImage: React.FC<{ url: string; label: string; minWidth?: number }> = ({ url, label, minWidth = 0 }) => {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <figure className="border border-input rounded-lg overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- remote thumbnails of arbitrary size */}
      <img
        src={url}
        alt={label}
        className="max-w-full h-auto mx-auto [image-rendering:pixelated]"
        style={{ minWidth: 64 }}
        loading="lazy"
        onLoad={(e) => e.currentTarget.naturalWidth < minWidth && setHidden(true)}
        onError={() => setHidden(true)}
      />
      <figcaption className="p-2 text-sm flex items-center justify-between gap-2">
        <span>{label}</span>
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
          Open full size
        </a>
      </figcaption>
    </figure>
  );
};

/**
 * Renders a successful text-family result: a table, images, colour swatch,
 * HTML preview and/or the plain text result.
 */
const ResultView: React.FC<{ tool: ToolDefinition; data: Record<string, any> }> = ({ tool, data }) => {
  // hideText: the tool's stats/table already show everything; the text result is only for copy/download
  const showText = data.result !== undefined && !tool.processorConfig?.hideText;
  const textClass =
    'w-full max-h-[600px] p-4 border border-input bg-muted/50 rounded-lg font-mono text-sm overflow-auto whitespace-pre-wrap break-words';
  const hasExtras = data.table || data.images || data.color || data.html || data.stats;

  const textBlock = showText && (
    <pre className={cn(textClass, !hasExtras && 'min-h-[300px]')}>{String(data.result) || 'No output'}</pre>
  );
  const textFirst = Boolean(tool.processorConfig?.textFirst);

  return (
    <div className="space-y-4">
      {data.note && !data.dataUrl && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">{data.note}</p>
      )}
      {textFirst && textBlock}
      {data.color && (
        <div className="flex items-center gap-3">
          <div className="h-16 w-16 rounded-lg border border-input" style={{ background: data.color }} />
          <span className="font-mono text-sm">{data.color}</span>
        </div>
      )}
      {data.stats && (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {Object.entries(data.stats as Record<string, string | number>).map(([label, value]) => {
            // Long values (URLs, sentences) get a full row and smaller text instead of a cramped tile
            const long = String(value).length > 18;
            return (
              <div key={label} className={cn('p-3 rounded-lg bg-muted/50 border border-input', long && 'col-span-2 sm:col-span-3')}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className={cn(long ? 'text-sm font-medium wrap-anywhere' : 'text-lg font-semibold tabular-nums break-words')}>{value}</dd>
              </div>
            );
          })}
        </dl>
      )}
      {data.table && (
        <div className="overflow-x-auto border border-input rounded-lg max-h-[600px]">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 sticky top-0">
              <tr>
                {data.table.headers.map((h: string, idx: number) => (
                  <th
                    key={h}
                    className={cn(
                      'px-3 py-2 text-left font-medium',
                      idx === 0 ? 'whitespace-nowrap min-w-[130px]' : idx === 1 ? 'whitespace-nowrap min-w-[100px]' : ''
                    )}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.table.rows.map((row: any[], i: number) => (
                <tr key={i} className="border-t border-input">
                  {row.map((cell, j) => (
                    <td
                      key={j}
                      className={cn(
                        'px-3 py-2 font-mono whitespace-pre-line',
                        j === 0
                          ? 'whitespace-nowrap font-medium min-w-[130px]'
                          : j === 1
                          ? 'whitespace-nowrap'
                          : 'break-words'
                      )}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.images && (
        <div className={cn('grid grid-cols-1 gap-4', data.images.length > 1 && 'sm:grid-cols-2')}>
          {data.images.map((img: { url: string; label: string; minWidth?: number }) => (
            <ResultImage key={img.url} {...img} />
          ))}
        </div>
      )}
      {data.html && tool.processorConfig?.previewHtml && (
        <iframe
          title="Preview"
          sandbox=""
          srcDoc={data.html}
          className="w-full min-h-[300px] border border-input rounded-lg bg-white"
          style={tool.processorConfig?.previewHeight ? { height: tool.processorConfig.previewHeight } : undefined}
        />
      )}
      {!textFirst && textBlock}
    </div>
  );
};

// Family-specific UI components
const TextToolUI: React.FC<ToolUIProps> = ({
  tool,
  input,
  setInput,
  result,
  isLoading,
  execute,
  copyResult,
  downloadResult,
}) => {
  const [copied, setCopied] = useState(false);
  // Generators (e.g. password) have no text input
  const hasTextInput = !tool.processorConfig?.noTextInput;
  // Tools such as hash generators can take a file instead of text; it is read locally as a data URL
  const acceptsFile = hasTextInput && Boolean(tool.processorConfig?.acceptFile);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState('');
  const openFile = (file: File) => {
    if (file.size > MAX_TEXT_FILE_BYTES) {
      setFileError(`That file is ${formatKb(file.size)}; the limit is ${formatKb(MAX_TEXT_FILE_BYTES)}.`);
      return;
    }
    setFileError('');
    const reader = new FileReader();
    reader.onload = () => setInput((prev) => ({ ...prev, fileData: reader.result as string, fileName: file.name, fileSize: file.size }));
    reader.onerror = () => setFileError('Could not read that file.');
    reader.readAsDataURL(file);
  };

  const handleCopy = () => {
    copyResult();
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {/* Input Panel */}
      <div className="space-y-4">
        {hasTextInput && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="tool-input" className="block text-sm font-medium text-muted-foreground">
                {tool.processorConfig?.inputLabel || 'Input'}
              </label>
              {acceptsFile && !input.fileData && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={isLoading}
                  className="px-2.5 py-1 text-xs border border-input rounded-lg hover:bg-accent flex items-center gap-1.5"
                >
                  <FileUp className="h-3.5 w-3.5" /> {tool.processorConfig?.fileLabel || 'Open a file'}
                </button>
              )}
            </div>
            {acceptsFile && (
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) openFile(file);
                  e.target.value = '';
                }}
              />
            )}
            {fileError && <p className="mb-2 text-sm text-destructive">{fileError}</p>}
            {input.fileData ? (
              <div className="flex items-center gap-3 p-4 border border-input bg-muted/40 rounded-lg">
                <FileText className="h-8 w-8 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{String(input.fileName)}</p>
                  <p className="text-xs text-muted-foreground">{formatKb(Number(input.fileSize) || 0)} - read in your browser, never uploaded</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInput((prev) => ({ ...prev, fileData: undefined, fileName: undefined, fileSize: undefined }))}
                  className="px-2.5 py-1 text-xs border border-input rounded-lg hover:bg-accent flex items-center gap-1"
                  disabled={isLoading}
                >
                  <X className="h-3.5 w-3.5" /> Use text instead
                </button>
              </div>
            ) : (
            <textarea
              id="tool-input"
              value={input.text || ''}
              onChange={(e) => setInput((prev) => ({ ...prev, text: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) execute();
              }}
              className={cn(
                'w-full p-4 border border-input bg-background rounded-lg font-mono text-sm resize-y focus:ring-2 focus:ring-ring focus:border-transparent',
                tool.processorConfig?.compactInput ? 'min-h-[100px]' : 'min-h-[300px]'
              )}
              placeholder={tool.processorConfig?.placeholder || 'Enter text to process...'}
              disabled={isLoading}
            />
            )}
          </div>
        )}

        {/* Tool-specific controls */}
        {tool.processorConfig?.operations?.length > 1 && (
          <div>
            <label htmlFor="tool-operation" className="block text-sm font-medium text-muted-foreground mb-2">
              Operation
            </label>
            <select
              id="tool-operation"
              value={input.operation || tool.processorConfig?.operations[0]}
              onChange={(e) => setInput((prev) => ({ ...prev, operation: e.target.value }))}
              className={inputClass}
              disabled={isLoading}
            >
              {tool.processorConfig?.operations.map((op: string) => (
                <option key={op} value={op}>
                  {op.length <= 6 && /^(md5|sha\d+)$/.test(op) ? op.toUpperCase() : op.charAt(0).toUpperCase() + op.slice(1)}
                </option>
              ))}
            </select>
          </div>
        )}

        <OptionFields tool={tool} input={input} setInput={setInput} isLoading={isLoading} />

        <RunButton
          onClick={() => execute()}
          isLoading={isLoading}
          disabled={hasTextInput && !input.text && !input.fileData && !tool.processorConfig?.allowEmptyInput}
          label={tool.processorConfig?.runLabel || (hasTextInput ? 'Run' : 'Generate')}
        />
      </div>

      {/* Output Panel */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="block text-sm font-medium text-muted-foreground">
            {tool.processorConfig?.outputLabel || 'Output'}
          </label>
          <div className="flex items-center gap-2">
            {result?.success && (
              <>
                <button
                  onClick={handleCopy}
                  disabled={!result?.data?.result}
                  className="px-3 py-1.5 text-sm border border-input bg-background rounded-lg hover:bg-accent transition-colors flex items-center gap-1.5"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                {/* Only offered when the text output is visible, so users know what they are copying back */}
                {hasTextInput && !tool.processorConfig?.hideText && typeof result?.data?.result === 'string' && (
                  <button
                    onClick={() => setInput((prev) => ({ ...prev, text: result.data!.result }))}
                    title="Replace the input with this output"
                    className="px-3 py-1.5 text-sm border border-input bg-background rounded-lg hover:bg-accent transition-colors flex items-center gap-1.5"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    Use as input
                  </button>
                )}
                <button
                  onClick={downloadResult}
                  disabled={!result?.data?.result && !result?.data?.download}
                  className="px-3 py-1.5 text-sm border border-input bg-background rounded-lg hover:bg-accent transition-colors flex items-center gap-1.5"
                >
                  <Download className="h-4 w-4" />
                  Download
                </button>
              </>
            )}
          </div>
        </div>

        <div className="relative">
          {isLoading ? (
            <div className="w-full min-h-[300px] flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : result?.success && result.data ? (
            <ResultView tool={tool} data={result.data} />
          ) : result ? (
            <div className="w-full min-h-[300px] p-4 border border-destructive/50 bg-destructive/10 rounded-lg text-destructive">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-5 w-5" />
                <span className="font-medium">Error</span>
              </div>
              <p>{result.error}</p>
              {result.metadata?.errors && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-muted-foreground">Details</summary>
                  <pre className="mt-2 p-2 bg-background rounded">{JSON.stringify(result.metadata.errors, null, 2)}</pre>
                </details>
              )}
            </div>
          ) : (
            <div className="w-full min-h-[300px] flex items-center justify-center text-muted-foreground">
              <p>Output will appear here...</p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_FILE_BYTES = 100 * 1024 * 1024;

/** Reads an image file into the tool input: data URL plus name, size and pixel dimensions */
export function readImageFile(file: File): Promise<ToolInput> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error(`"${file.name}" is not an image file`));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error(`"${file.name}" is ${(file.size / 1048576).toFixed(1)} MB - the limit is 25 MB`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () =>
        resolve({ dataUrl, fileName: file.name, fileSize: file.size, fileType: file.type, imageWidth: img.naturalWidth, imageHeight: img.naturalHeight });
      img.onerror = () => reject(new Error('This image could not be opened - it may be damaged or in an unsupported format'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/** A block of code to paste somewhere else (e.g. favicon HTML tags), with its own Copy button */
const CodeSnippet: React.FC<{ label: string; code: string }> = ({ label, code }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="px-3 py-1.5 text-sm border border-input bg-background rounded-lg hover:bg-accent flex items-center gap-1.5"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="max-h-64 overflow-auto rounded-lg border border-input bg-muted/50 p-3 font-mono text-xs whitespace-pre-wrap break-all">{code}</pre>
    </div>
  );
};

const formatKb = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`);

const ImageToolUI: React.FC<ToolUIProps> = ({
  tool,
  input,
  setInput,
  result,
  isLoading,
  execute,
  copyResult,
  downloadResult,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Tools with processorConfig.batch accept several images at once and process them together
  const canBatch = Boolean(tool.processorConfig?.batch);
  const [batch, setBatch] = useState<File[]>([]);
  const takeFiles = (list: FileList | File[] | null | undefined) => {
    const files = Array.from(list ?? []);
    if (!canBatch || (files.length < 2 && !batch.length)) return loadFile(files[0]);
    setUploadError(null);
    const images = files.filter((f) => f.type.startsWith('image/'));
    const next = [...batch, ...images];
    if (images.length < files.length) setUploadError(`${files.length - images.length} file(s) skipped - not images`);
    else if (next.length > MAX_BATCH) setUploadError(`Only the first ${MAX_BATCH} images are kept - process the rest in another batch`);
    setBatch(next.slice(0, MAX_BATCH));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const loadFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setUploadError(null);
      try {
        const info = await readImageFile(file);
        setInput((prev) => ({ ...prev, ...info }));
      } catch (e) {
        setUploadError((e as Error).message);
      }
    },
    [setInput]
  );

  // Paste an image from the clipboard anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
      if (file && !isLoading) {
        e.preventDefault();
        loadFile(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFile, isLoading]);

  const clearImage = () => {
    setInput((prev) => {
      const next = { ...prev };
      for (const key of ['dataUrl', 'fileName', 'fileSize', 'fileType', 'imageWidth', 'imageHeight']) delete next[key];
      return next;
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const data = result?.success ? result.data : undefined;

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept={tool.processorConfig?.accept || 'image/*'}
      multiple={canBatch}
      onChange={(e) => takeFiles(e.target.files)}
      className="hidden"
      disabled={isLoading}
      aria-label={canBatch ? 'Choose image files' : 'Choose an image file'}
    />
  );

  if (batch.length) {
    return (
      <>
        {fileInput}
        <BatchImages
          tool={tool}
          files={batch}
          input={input}
          options={<OptionFields tool={tool} input={input} setInput={setInput} isLoading={isLoading} />}
          onAdd={() => fileInputRef.current?.click()}
          onRemove={(i) => setBatch((list) => list.filter((_, k) => k !== i))}
          onClear={() => {
            setBatch([]);
            setUploadError(null);
          }}
        />
        {uploadError && <p className="mt-2 text-sm text-destructive">{uploadError}</p>}
      </>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {/* Input Panel */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2">{canBatch ? 'Upload Images' : 'Upload Image'}</label>
          {fileInput}
          {!input.dataUrl ? (
            <div
              className={cn(
                'border-2 border-dashed border-input rounded-lg p-8 text-center hover:border-primary/50 transition-colors cursor-pointer',
                dragging && 'border-primary bg-primary/5'
              )}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (!isLoading) takeFiles(e.dataTransfer.files);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
            >
              <div className="space-y-2">
                <svg className="mx-auto h-12 w-12 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-sm text-muted-foreground">Click, drag & drop, or paste (Ctrl/⌘+V) {canBatch ? 'images' : 'an image'}</p>
                <p className="text-xs text-muted-foreground">
                  {tool.processorConfig?.acceptLabel || 'PNG, JPG, WEBP, GIF'} · up to 25 MB{canBatch ? ` each · up to ${MAX_BATCH} at once` : ''}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-input p-3 space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview, not optimizable */}
              <img src={input.dataUrl} alt="Original" className="max-h-64 mx-auto rounded" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="break-all">
                  <span className="font-medium text-foreground">{input.fileName ?? 'Image'}</span>
                  {input.imageWidth ? ` · ${input.imageWidth}×${input.imageHeight}` : ''}
                  {input.fileSize ? ` · ${formatKb(input.fileSize)}` : ''}
                  {input.fileType ? ` · ${String(input.fileType).replace('image/', '').toUpperCase()}` : ''}
                </span>
                <span className="flex gap-2">
                  {canBatch && input.fileName && (
                    <button
                      type="button"
                      onClick={async () => {
                        // Turn the current image into the first item of a batch
                        const blob = await (await fetch(input.dataUrl)).blob();
                        setBatch([new File([blob], String(input.fileName), { type: blob.type })]);
                        fileInputRef.current?.click();
                      }}
                      className="px-2 py-1 rounded border border-input hover:bg-accent"
                      disabled={isLoading}
                    >
                      Add more
                    </button>
                  )}
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="px-2 py-1 rounded border border-input hover:bg-accent" disabled={isLoading}>
                    Change
                  </button>
                  <button type="button" onClick={clearImage} className="px-2 py-1 rounded border border-input hover:bg-accent" disabled={isLoading}>
                    Remove
                  </button>
                </span>
              </div>
            </div>
          )}
          {uploadError && <p className="mt-2 text-sm text-destructive">{uploadError}</p>}
        </div>

        <OptionFields tool={tool} input={input} setInput={setInput} isLoading={isLoading} />

        <RunButton
          onClick={() => execute()}
          isLoading={isLoading}
          disabled={!input.dataUrl}
          label={tool.processorConfig?.runLabel || 'Process Image'}
        />
      </div>

      {/* Output Panel */}
      <div className="space-y-4">
        <label className="block text-sm font-medium text-muted-foreground">Output</label>

        <div className="relative min-h-[300px]">
          {isLoading ? (
            <div className="w-full min-h-[300px] flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              {tool.processorConfig?.loadingNote}
            </div>
          ) : data?.dataUrl ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-input p-3 bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob URL output, not optimizable */}
                <img src={data.dataUrl} alt="Processed" className="max-h-[500px] mx-auto" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={downloadResult}
                  className="flex-1 px-4 py-2 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover flex items-center justify-center gap-2 font-medium"
                >
                  <Download className="h-4 w-4" /> Download{' '}
                  {data.download?.label ?? String(data.extension ?? String(data.format ?? '').replace('image/', '')).toUpperCase().replace('JPEG', 'JPG').replace('SVG+XML', 'SVG')}
                </button>
                {!data.download && (
                  <button
                    onClick={copyResult}
                    className="px-4 py-2 rounded-lg border border-input bg-background hover:bg-accent flex items-center gap-2"
                    title="Copy image to clipboard"
                  >
                    <Copy className="h-4 w-4" /> Copy
                  </button>
                )}
              </div>
              {(typeof data.originalSize === 'number' || data.stats) && (
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    ...(typeof data.originalSize === 'number'
                      ? [
                          ['Size', `${formatKb(data.originalSize)} → ${formatKb(data.compressedSize)}`],
                          [
                            'Change',
                            Math.round(data.compressionRatio * 100) > 0
                              ? `${Math.round(data.compressionRatio * 100)}% smaller`
                              : Math.round(data.compressionRatio * 100) < 0
                                ? `${Math.abs(Math.round(data.compressionRatio * 100))}% larger`
                                : 'Same size',
                          ],
                        ]
                      : []),
                    ['Dimensions', `${data.width}×${data.height}`],
                    ...Object.entries((data.stats ?? {}) as Record<string, string | number>),
                  ].map(([label, value]) => (
                    <div key={String(label)} className="p-3 rounded-lg bg-muted/50 border border-input">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="text-sm font-semibold break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {data.note && <p className="text-sm text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-lg p-3">{data.note}</p>}
              {typeof data.result === 'string' && <CodeSnippet label={tool.processorConfig?.snippetLabel ?? 'Code'} code={data.result} />}
            </div>
          ) : data?.result ? (
            <div className="space-y-2">
              <div className="flex justify-end">
                <button
                  onClick={copyResult}
                  className="px-3 py-1.5 text-sm border border-input bg-background rounded-lg hover:bg-accent transition-colors flex items-center gap-1.5"
                >
                  <Copy className="h-4 w-4" /> Copy
                </button>
              </div>
              <ResultView tool={tool} data={data} />
            </div>
          ) : result ? (
            <ErrorPanel result={result} />
          ) : (
            <div className="w-full min-h-[300px] flex items-center justify-center text-muted-foreground border border-dashed border-input rounded-lg">
              <p>Processed image will appear here...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const NetworkToolUI: React.FC<ToolUIProps> = ({
  tool,
  input,
  setInput,
  result,
  isLoading,
  execute,
  copyResult,
  downloadResult,
}) => {
  const hasInput = !tool.processorConfig?.noTextInput;
  const label = tool.processorConfig?.inputLabel || 'Target';
  const canRun = !isLoading && (!hasInput || Boolean(input.target));

  return (
    <div className="space-y-4">
      {/* Input */}
      <div>
        {hasInput && (
          <label htmlFor="network-target" className="block text-sm font-medium text-muted-foreground mb-2">
            {label}
          </label>
        )}
        <div className="flex gap-2">
          {hasInput && (
            <input
              id="network-target"
              type="text"
              value={input.target || ''}
              onChange={(e) => setInput((prev) => ({ ...prev, target: e.target.value, url: e.target.value, hostname: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canRun) execute();
              }}
              placeholder={tool.processorConfig?.placeholder || 'Enter URL, hostname, or IP...'}
              className="flex-1 min-w-0 px-3 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
              disabled={isLoading}
            />
          )}
          <button
            onClick={() => execute()}
            disabled={!canRun}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-full font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {tool.processorConfig?.runLabel || 'Check'}
          </button>
        </div>
      </div>

      <OptionFields tool={tool} input={input} setInput={setInput} isLoading={isLoading} />

      {isLoading && tool.processorConfig?.loadingNote && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> {tool.processorConfig.loadingNote}
        </p>
      )}

      {/* Results */}
      {result &&
        (result.success && result.data ? (
          <div className="space-y-2">
            {result.data.result !== undefined && (
              <div className="flex justify-end">
                <button
                  onClick={copyResult}
                  className="px-3 py-1.5 text-sm border border-input bg-background rounded-lg hover:bg-accent transition-colors flex items-center gap-1.5"
                >
                  <Copy className="h-4 w-4" /> Copy
                </button>
                {(tool.processorConfig?.downloadExtension || result.data.fileName) && (
                  <button
                    onClick={downloadResult}
                    className="px-3 py-1.5 text-sm border border-input bg-background rounded-lg hover:bg-accent transition-colors flex items-center gap-1.5"
                  >
                    <Download className="h-4 w-4" /> Download
                  </button>
                )}
              </div>
            )}
            <ResultView tool={tool} data={result.data} />
          </div>
        ) : (
          <ErrorPanel result={result} />
        ))}
    </div>
  );
};

const ConverterToolUI: React.FC<ToolUIProps> = ({ tool, input, setInput, result, isLoading, execute }) => {
  const units: { value: string; label: string; group?: string }[] = tool.processorConfig?.units || [];
  const [decimals, setDecimals] = useState('auto');
  const [copiedUnit, setCopiedUnit] = useState<string | null>(null);
  const groups = [...new Set(units.map((u) => u.group).filter(Boolean))] as string[];
  const labelOf = (unit: string) => units.find((u) => u.value === unit)?.label || unit;
  // List results in the catalog's (grouped) unit order
  const orderedResults = (results: Record<string, number>) => {
    const listed = units.filter((u) => u.value in results).map((u) => [u.value, results[u.value]] as [string, number]);
    return [...listed, ...Object.entries(results).filter(([k]) => !units.some((u) => u.value === k))];
  };

  // Convert as you type: unit maths is instant, so there is no need to press a button
  useEffect(() => {
    if (input.value === undefined || Number.isNaN(input.value)) return;
    const id = setTimeout(() => execute({ quiet: true }), 200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.value, input.fromUnit, input.toUnit, input.mode]);

  const format = (n: number) => {
    if (!Number.isFinite(n)) return '∞';
    if (decimals !== 'auto') return n.toLocaleString(undefined, { minimumFractionDigits: Number(decimals), maximumFractionDigits: Number(decimals) });
    const abs = Math.abs(n);
    if (n !== 0 && (abs >= 1e15 || abs < 1e-6)) return n.toExponential(6).replace(/\.?0+e/, 'e');
    return n.toLocaleString(undefined, { maximumSignificantDigits: 10 });
  };

  const unitOptions = (
    <>
      {groups.length
        ? groups.map((g) => (
            <optgroup key={g} label={g}>
              {units.filter((u) => u.group === g).map((u) => (
                <option key={u.value} value={u.value}>{u.label}</option>
              ))}
            </optgroup>
          ))
        : units.map((u) => (
            <option key={u.value} value={u.value}>{u.label}</option>
          ))}
    </>
  );
  const selectClass = 'w-full px-3 py-2 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent';
  const data = result?.success ? result.data : undefined;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {/* Input */}
      <div className="space-y-4">
        <div>
          <label htmlFor="conv-value" className="block text-sm font-medium text-muted-foreground mb-2">
            Value
          </label>
          <input
            id="conv-value"
            type="number"
            value={input.value ?? ''}
            onChange={(e) => setInput((prev) => ({ ...prev, value: e.target.value === '' ? undefined : e.target.valueAsNumber }))}
            onKeyDown={(e) => e.key === 'Enter' && execute()}
            className={cn(selectClass, 'text-lg')}
            step="any"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="conv-from" className="block text-sm font-medium text-muted-foreground mb-2">From</label>
          <select id="conv-from" value={input.fromUnit || units[0]?.value} onChange={(e) => setInput((prev) => ({ ...prev, fromUnit: e.target.value }))} className={selectClass}>
            {unitOptions}
          </select>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="conv-to" className="block text-sm font-medium text-muted-foreground">To</label>
            <button
              type="button"
              onClick={() => setInput((prev) => ({ ...prev, fromUnit: prev.toUnit, toUnit: prev.fromUnit }))}
              className="px-2 py-0.5 text-xs border border-input rounded-lg hover:bg-accent flex items-center gap-1"
              title="Swap From and To"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 rotate-90" /> Swap
            </button>
          </div>
          <select id="conv-to" value={input.toUnit || units[1]?.value} onChange={(e) => setInput((prev) => ({ ...prev, toUnit: e.target.value }))} className={selectClass}>
            {unitOptions}
          </select>
        </div>

        <OptionFields tool={tool} input={input} setInput={setInput} isLoading={isLoading} />

        {data && typeof data.value === 'number' && (
          <div className="p-4 rounded-lg bg-primary/10 border border-primary/40">
            <p className="text-sm text-muted-foreground">
              {input.mode === 'difference' ? 'A change of ' : ''}
              {String(input.value)} {labelOf(String(input.fromUnit))} =
            </p>
            <p className="text-2xl font-semibold break-all">
              {format(data.value)} <span className="text-base font-normal">{labelOf(String(input.toUnit))}</span>
            </p>
          </div>
        )}

        {data?.stats && (
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {Object.entries(data.stats as Record<string, string>).map(([label, value]) => (
              <div key={label} className="p-2.5 rounded-lg bg-muted/50 border border-input">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        <RunButton onClick={() => execute()} isLoading={isLoading} disabled={input.value === undefined} label="Convert" />
      </div>

      {/* Output - every unit at once */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="block text-sm font-medium text-muted-foreground">All units</label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Decimals
            <select value={decimals} onChange={(e) => setDecimals(e.target.value)} className="px-2 py-1 border border-input bg-background rounded">
              <option value="auto">Auto</option>
              <option value="0">0</option>
              <option value="2">2</option>
              <option value="4">4</option>
              <option value="6">6</option>
            </select>
          </label>
        </div>
        <div className="border border-input rounded-lg p-3 min-h-[300px]">
          {isLoading ? (
            <div className="flex items-center justify-center h-full min-h-[260px]">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : data?.results ? (
            <ul className="space-y-1.5 max-h-[460px] overflow-auto">
              {orderedResults(data.results as Record<string, number>).map(([unit, value]) => (
                <li
                  key={unit}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-lg font-mono text-sm transition-colors',
                    unit === input.toUnit ? 'bg-primary/10 border border-primary' : 'bg-muted/50 hover:bg-muted border border-transparent'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, toUnit: unit }))}
                    className="flex-1 flex items-center justify-between gap-3 p-2.5 text-left"
                    title="Show this unit as the result"
                  >
                    <span className="text-muted-foreground font-sans">{labelOf(unit)}</span>
                    <span className="font-medium break-all text-right">{format(value)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(String(value));
                      setCopiedUnit(unit);
                      setTimeout(() => setCopiedUnit(null), 1200);
                    }}
                    className="p-2 mr-1 rounded hover:bg-primary/20"
                    aria-label={`Copy ${labelOf(unit)}`}
                  >
                    {copiedUnit === unit ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : result ? (
            <ErrorPanel result={result} />
          ) : (
            <div className="flex items-center justify-center min-h-[260px] text-muted-foreground">
              <p>Type a value - results appear as you type.</p>
            </div>
          )}
        </div>
        {data?.table && (
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-2">Quick reference</p>
            <div className="overflow-x-auto border border-input rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    {(data.table.headers as string[]).map((h, idx) => (
                      <th
                        key={h}
                        className={cn(
                          'px-3 py-1.5 text-left font-medium',
                          idx === 0 && 'whitespace-nowrap min-w-[120px]'
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data.table.rows as string[][]).map((row, i) => (
                    <tr key={i} className="border-t border-input">
                      {row.map((cell, j) => (
                        <td
                          key={j}
                          className={cn(
                            'px-3 py-1.5 font-mono',
                            j === 0 ? 'whitespace-nowrap font-medium' : 'break-words'
                          )}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Main ToolEngine component
export function ToolEngine({ tool, initialInput, onResult, embedded = false }: ToolEngineProps) {
  const [input, setInput] = useState<ToolInput>(() => ({ ...getDefaultInput(tool), ...initialInput }));
  const [result, setResult] = useState<ToolExecutionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const execute = useCallback(async (opts?: { quiet?: boolean }) => {
    // Buttons pass their click event here, so only an explicit { quiet: true } counts
    const quiet = opts?.quiet === true;
    if (isLoading && !quiet) return;

    if (!quiet) {
      setIsLoading(true);
      setResult(null);
    }

    try {
      const processor =
        tool.mode === 'CLIENT' ? await loadClientProcessor(tool.slug, tool.processorConfig?.module) : undefined;
      let executionResult: ToolExecutionResult;

      if (processor) {
        // Run client-side
        executionResult = await processor.execute(input);
      } else {
        // Run server-side via API
        const response = await fetch(`/api/tools/${tool.slug}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        executionResult = await response.json();
      }

      setResult(executionResult);
      onResult?.(executionResult);
    } catch (error) {
      const errorResult: ToolExecutionResult = {
        success: false,
        error: error instanceof Error ? error.message : 'Execution failed',
        errorCode: 'EXECUTION_ERROR',
        durationMs: 0,
      };
      setResult(errorResult);
      onResult?.(errorResult);
    } finally {
      if (!quiet) setIsLoading(false);
    }
  }, [tool.mode, tool.slug, tool.processorConfig?.module, input, isLoading, onResult]);

  const copyResult = useCallback(() => {
    if (result?.data?.value !== undefined) {
      navigator.clipboard.writeText(String(result.data.value));
    } else if (result?.data?.result) {
      navigator.clipboard.writeText(String(result.data.result));
    } else if (result?.data?.dataUrl) {
      // Clipboards generally only accept PNG images, so convert other formats first
      const url = result.data.dataUrl as string;
      const toPng = new Promise<Blob>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          canvas.getContext('2d')!.drawImage(img, 0, 0);
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('copy failed'))), 'image/png');
        };
        img.onerror = reject;
        img.src = url;
      });
      navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng })]).catch(() => undefined);
    }
  }, [result]);

  const downloadResult = useCallback(() => {
    // A result can offer its own file (e.g. a decoded image) instead of the text
    if (result?.data?.download?.url) {
      const a = document.createElement('a');
      a.href = result.data.download.url;
      a.download = result.data.download.fileName ?? `${tool.slug}-download`;
      a.click();
      return;
    }
    if (result?.data?.result) {
      const blob = new Blob([String(result.data.result)], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      // A result may name its own file (robots.txt, .htaccess) or extension (format options)
      a.download =
        (result.data.fileName as string | undefined) ??
        `${tool.slug}-output.${(result.data.extension as string | undefined) || tool.processorConfig?.downloadExtension || 'txt'}`;
      a.click();
      URL.revokeObjectURL(url);
    } else if (result?.data?.dataUrl) {
      const extension = (result.data.extension as string | undefined) ?? ((result.data.format as string | undefined)?.split('/')[1] || 'png');
      // photo.png -> photo-compressed.jpg
      const base = typeof input.fileName === 'string' ? input.fileName.replace(/\.[^.]+$/, '') : tool.slug;
      const suffix = tool.processorConfig?.downloadSuffix ?? 'edited';
      const a = document.createElement('a');
      a.href = result.data.dataUrl;
      a.download = `${base}-${suffix}.${extension === 'jpeg' ? 'jpg' : extension}`;
      a.click();
    }
  }, [result, tool.slug, tool.processorConfig?.downloadExtension, tool.processorConfig?.downloadSuffix, input.fileName]);

  // Remember this tool in the visitor's "recently used" list, and count the view for "Trending"
  useEffect(() => {
    if (!embedded) recordRecent(tool.slug);
    try {
      navigator.sendBeacon?.('/api/track', new Blob([JSON.stringify({ slug: tool.slug })], { type: 'application/json' }));
    } catch {
      // beacons blocked: the view is simply not counted
    }
  }, [tool.slug, embedded]);

  const isCalculator = tool.processorConfig?.layout === 'calculator';
  // Calculators can be shared with their inputs in the address (?principal=500000&rate=9)
  useEffect(() => {
    if (!isCalculator) return;
    const options = getToolOptions(tool);
    const shared = decodeInputs(
      window.location.search,
      [...options.map((o) => o.key), ...(tool.processorConfig?.currency ? ['currency'] : [])],
      options.filter((o) => o.type === 'checkbox').map((o) => o.key)
    );
    if (Object.keys(shared).length) setInput((prev) => ({ ...prev, ...shared }));
    // Only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const examples = tool.guide?.examples ?? [];
  const isWidget = Boolean(tool.processorConfig?.widget);
  // Interactive widgets keep their own state, so examples are handed to them instead of the form
  const [widgetExample, setWidgetExample] = useState<{ input: Record<string, unknown>; id: number }>();

  // Fill the form with an example; network tools read the same value as target/url/hostname
  const applyExample = async (values: Record<string, unknown>) => {
    if (isWidget) {
      setWidgetExample({ input: values, id: Date.now() });
      return;
    }
    // Image tools: "sampleImage" is a URL under /public/samples, loaded like an uploaded file
    if (typeof values.sampleImage === 'string') {
      const { sampleImage, ...rest } = values;
      const blob = await (await fetch(sampleImage)).blob();
      const file = new File([blob], sampleImage.split('/').pop()!, { type: blob.type });
      const info = await readImageFile(file);
      setInput({ ...getDefaultInput(tool), ...rest, ...info });
      setResult(null);
      return;
    }
    // Text tools that accept files: "sampleFile" is loaded like an opened file
    if (typeof values.sampleFile === 'string') {
      const { sampleFile, ...rest } = values;
      const blob = await (await fetch(sampleFile)).blob();
      const fileData = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
      setInput({ ...getDefaultInput(tool), ...rest, fileData, fileName: sampleFile.split('/').pop(), fileSize: blob.size });
      setResult(null);
      return;
    }
    const next: ToolInput = { ...getDefaultInput(tool), ...values };
    if (typeof values.target === 'string') {
      next.url = values.target;
      next.hostname = values.target;
    }
    setInput(next);
    setResult(null);
  };

  // Deep links from the guides: /tools/<slug>?example=2 fills in that example and runs it
  const [runAfterExample, setRunAfterExample] = useState(false);
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('example');
    // Number(null) is 0, so a page opened without ?example= must not load the first example
    if (raw === null || raw === '') return;
    const index = Number(raw);
    const example = Number.isInteger(index) && index >= 0 ? examples[index] : undefined;
    if (!example) return;
    applyExample(example.input).then(() => !isWidget && setRunAfterExample(true));
    // Only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Runs on the render after the example's input has been applied
    if (!runAfterExample) return;
    setRunAfterExample(false);
    execute();
  }, [runAfterExample, execute]);

  // Render appropriate UI based on tool family
  const renderToolUI = () => {
    if (tool.processorConfig?.widget) {
      return <ToolWidget name={tool.processorConfig.widget} tool={tool} example={widgetExample} />;
    }
    if (isCalculator) {
      return <CalculatorToolUI tool={tool} options={getToolOptions(tool) as CalcOption[]} input={input} setInput={setInput} result={result} execute={execute} />;
    }

    const family = getToolFamily(tool.type);

    switch (family) {
      case 'text':
      case 'code':
      case 'security':
      case 'data':
        return <TextToolUI tool={tool} input={input} setInput={setInput} result={result} isLoading={isLoading} execute={execute} copyResult={copyResult} downloadResult={downloadResult} />;
      case 'image':
        return <ImageToolUI tool={tool} input={input} setInput={setInput} result={result} isLoading={isLoading} execute={execute} copyResult={copyResult} downloadResult={downloadResult} />;
      case 'network':
        return <NetworkToolUI tool={tool} input={input} setInput={setInput} result={result} isLoading={isLoading} execute={execute} copyResult={copyResult} downloadResult={downloadResult} />;
      case 'converter':
        return <ConverterToolUI tool={tool} input={input} setInput={setInput} result={result} isLoading={isLoading} execute={execute} copyResult={copyResult} downloadResult={downloadResult} />;
      case 'fun':
        // Fun tools can use TextToolUI or custom UI
        return <TextToolUI tool={tool} input={input} setInput={setInput} result={result} isLoading={isLoading} execute={execute} copyResult={copyResult} downloadResult={downloadResult} />;
      default:
        return <TextToolUI tool={tool} input={input} setInput={setInput} result={result} isLoading={isLoading} execute={execute} copyResult={copyResult} downloadResult={downloadResult} />;
    }
  };

  // SEO metadata would be handled by the page component
  return (
    <article className="max-w-none">
      {embedded ? (
        <header className="mb-4">
          <h1 className="text-xl font-bold tracking-tight">{tool.name}</h1>
          <p className="text-sm text-muted-foreground">{tool.shortDesc}</p>
        </header>
      ) : (
      <header className="mb-8">
        <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-4" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <span>/</span>
          <Link href={`/categories/${tool.categorySlug}`} className="hover:text-foreground">{tool.category}</Link>
          <span>/</span>
          <span className="text-foreground font-medium">{tool.name}</span>
        </nav>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{tool.name}</h1>
          <FavouriteButton slug={tool.slug} name={tool.name} />
        </div>
        <p className="mt-2 text-lg text-muted-foreground">{tool.shortDesc}</p>
        {tool.longDesc && <div className="mt-4 text-muted-foreground">{tool.longDesc}</div>}
        {isCalculator && (
          <div className="mt-4">
            <ShareBar slug={tool.slug} title={tool.name} embeddable={isEmbeddable(tool)} />
          </div>
        )}
      </header>
      )}

      {/* Embeds only exist for tools open to everyone; on the site, locked tools show a sign-in or upgrade card */}
      <ToolAccessGate access={embedded ? 'PUBLIC' : tool.access} toolName={tool.name}>
      <div className={embedded ? 'space-y-4' : 'border-t border-border pt-8 space-y-4'}>
        {examples.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Try an example:</span>
            {examples.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => applyExample(example.input)}
                className="px-3 py-1 rounded-full border border-input bg-background hover:border-primary hover:text-primary transition-colors"
              >
                {example.label}
              </button>
            ))}
          </div>
        )}
        {renderToolUI()}
      </div>
      </ToolAccessGate>

    </article>
  );
}

// Helper to map ToolType to ToolFamily
function getToolFamily(type: string): ToolFamily {
  const typeToFamily: Record<string, ToolFamily> = {
    TEXT: 'text',
    IMAGE: 'image',
    NETWORK: 'network',
    DATA: 'data',
    CODE: 'code',
    SECURITY: 'security',
    UNIT_CONVERTER: 'converter',
    FUN: 'fun',
  };
  return typeToFamily[type] || 'text';
}