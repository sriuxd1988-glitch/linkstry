import { describe, expect, it } from 'vitest';
import { ContactSchema, topicLabel } from '@/lib/contact';

const valid = { name: ' Ada ', email: 'ada@example.com', topic: 'bug', message: 'The DNS lookup timed out twice.' };

describe('contact form validation', () => {
  it('accepts a valid message and trims fields', () => {
    const parsed = ContactSchema.parse({ ...valid, toolSlug: 'dns-lookup' });
    expect(parsed.name).toBe('Ada');
    expect(parsed.toolSlug).toBe('dns-lookup');
  });

  it('drops an empty tool and rejects bad input', () => {
    expect(ContactSchema.parse({ ...valid, toolSlug: '' }).toolSlug).toBeUndefined();
    expect(ContactSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false);
    expect(ContactSchema.safeParse({ ...valid, topic: 'sales' }).success).toBe(false);
    expect(ContactSchema.safeParse({ ...valid, message: 'too short' }).success).toBe(false);
    expect(ContactSchema.safeParse({ ...valid, message: 'x'.repeat(5001) }).success).toBe(false);
    expect(ContactSchema.safeParse({ ...valid, toolSlug: '../admin' }).success).toBe(false);
  });

  it('labels topics for the admin inbox', () => {
    expect(topicLabel('tool-request')).toBe('Suggest a new tool');
    expect(topicLabel('unknown')).toBe('unknown');
  });
});
