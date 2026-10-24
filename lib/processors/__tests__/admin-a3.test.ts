import { describe, expect, it } from 'vitest';
import { canUseTool, lockReason } from '@/lib/tool-access';
import { EMPTY_SEO, ToolEditSchema, changedSeededFields, editorGuide, mergeGuide, sameValue, type ToolEdit } from '@/lib/tool-editor';
import { isEmbeddable } from '@/lib/embed';
import { describeEntry } from '@/lib/audit';

describe('tool access', () => {
  it('lets each plan use the right tools', () => {
    expect(canUseTool('PUBLIC', null)).toBe(true);
    expect(canUseTool(undefined, null)).toBe(true);
    expect(canUseTool('FREE', null)).toBe(false);
    expect(canUseTool('FREE', 'free')).toBe(true);
    expect(canUseTool('PAID', 'free')).toBe(false);
    expect(canUseTool('PAID', 'paid')).toBe(true);
    expect(canUseTool('PAID', 'admin')).toBe(true);
  });

  it('says whether to sign in or upgrade', () => {
    expect(lockReason('FREE', null)).toBe('signin');
    expect(lockReason('PAID', null)).toBe('signin');
    expect(lockReason('PAID', 'free')).toBe('upgrade');
    expect(lockReason('FREE', 'free')).toBeNull();
  });

  it('never embeds locked tools', () => {
    const calc = { status: 'PUBLISHED' as const, processorConfig: { layout: 'calculator', module: 'calc' } };
    expect(isEmbeddable({ ...calc, access: 'PUBLIC' })).toBe(true);
    expect(isEmbeddable({ ...calc })).toBe(true);
    expect(isEmbeddable({ ...calc, access: 'FREE' })).toBe(false);
    expect(isEmbeddable({ ...calc, access: 'PAID' })).toBe(false);
  });
});

const stored = {
  howItWorks: ['Step one'],
  requirements: ['A number'],
  tips: ['Tip'],
  examples: [{ label: 'Example', input: { a: 1 } }],
  formula: [{ expression: 'x = y' }],
  definitions: [['EMI', 'Equated monthly instalment']],
};

describe('tool guide editing', () => {
  it('reads only the editable parts', () => {
    const g = editorGuide(stored);
    expect(g.howItWorks).toEqual(['Step one']);
    expect(g.limitations).toEqual([]);
    expect(g.privacy).toBe('');
    expect('examples' in g).toBe(false);
    expect(editorGuide(null).howItWorks).toEqual([]);
  });

  it('keeps formulas and example inputs when saving, and drops emptied optional lists', () => {
    const merged = mergeGuide(stored, { ...editorGuide(stored), tips: [], privacy: 'Runs in your browser.' });
    expect(merged.examples).toEqual(stored.examples);
    expect(merged.formula).toEqual(stored.formula);
    expect('tips' in merged).toBe(false);
    expect(merged.privacy).toBe('Runs in your browser.');
    expect(merged.definitions).toEqual(stored.definitions);
  });
});

const base: ToolEdit = {
  name: 'EMI Calculator',
  shortDesc: 'Monthly EMI',
  longDesc: '',
  categoryId: 'cat1',
  status: 'PUBLISHED',
  featured: false,
  sortOrder: 10,
  access: 'PUBLIC',
  guide: editorGuide(stored),
  faqs: [{ question: 'What is EMI?', answer: 'A fixed monthly payment.', hidden: false }],
  seo: EMPTY_SEO,
};

describe('tool editor', () => {
  it('validates a full edit', () => {
    expect(ToolEditSchema.safeParse(base).success).toBe(true);
    expect(ToolEditSchema.safeParse({ ...base, name: ' ' }).success).toBe(false);
    expect(ToolEditSchema.safeParse({ ...base, faqs: [{ question: 'Q', answer: '', hidden: false }] }).success).toBe(false);
    expect(ToolEditSchema.safeParse({ ...base, guide: { ...base.guide, tips: [''] } }).success).toBe(false);
    expect(ToolEditSchema.safeParse({ ...base, seo: { ...EMPTY_SEO, canonical: 'javascript:alert(1)' } }).success).toBe(false);
    expect(ToolEditSchema.safeParse({ ...base, seo: { ...EMPTY_SEO, canonical: '/tools/other' } }).success).toBe(true);
  });

  it('remembers which catalog fields an admin changed', () => {
    expect(changedSeededFields(base, base)).toEqual([]);
    expect(changedSeededFields(base, { ...base, name: 'Loan EMI', featured: true })).toEqual(['name', 'featured']);
    expect(changedSeededFields(base, { ...base, faqs: [] })).toEqual(['faqs']);
    // Status, access and SEO are never set by the catalog, so they are not tracked
    expect(changedSeededFields(base, { ...base, status: 'DRAFT', access: 'PAID', seo: { ...EMPTY_SEO, title: 'X' } })).toEqual([]);
  });

  it('ignores key order, as the database re-sorts JSON keys', () => {
    const fromDb = { ...base, guide: { ...base.guide, workedExamples: [{ text: 'Body', title: 'Title' }] as never } };
    const fromEditor = { ...base, guide: { ...base.guide, workedExamples: [{ title: 'Title', text: 'Body' }] } };
    expect(changedSeededFields(fromDb, fromEditor)).toEqual([]);
    expect(sameValue({ a: 1, b: [{ x: 1, y: 2 }] }, { b: [{ y: 2, x: 1 }], a: 1 })).toBe(true);
    expect(sameValue([1, 2], [2, 1])).toBe(false);
  });

  it('describes bulk changes in the audit log', () => {
    expect(describeEntry({ action: 'bulk-update', entity: 'tool', entityId: '12 tools' })).toBe('Updated 12 tools');
    expect(describeEntry({ action: 'restore', entity: 'tool', entityId: 'x', after: { name: 'EMI' } })).toBe('Restored the original tool "EMI"');
  });
});
