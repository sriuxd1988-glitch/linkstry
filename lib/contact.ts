import { z } from 'zod';

export const CONTACT_TOPICS = [
  { value: 'general', label: 'General question' },
  { value: 'bug', label: 'Report a bug' },
  { value: 'tool-request', label: 'Suggest a new tool' },
  { value: 'feedback', label: 'Feedback on a tool' },
  { value: 'report-link', label: 'Report a harmful short link' },
  { value: 'other', label: 'Something else' },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]['value'];

export const CONTACT_MESSAGE_MAX = 5000;

export const ContactSchema = z.object({
  name: z.string().trim().min(1, 'Please enter your name').max(100, 'Name is too long'),
  email: z.string().trim().max(200).email('Please enter a valid email address'),
  topic: z.enum(CONTACT_TOPICS.map((t) => t.value) as [ContactTopic, ...ContactTopic[]]),
  toolSlug: z
    .string()
    .trim()
    .max(100)
    .regex(/^[a-z0-9-]*$/, 'Unknown tool')
    .optional()
    .transform((v) => v || undefined),
  message: z
    .string()
    .trim()
    .min(10, 'Please write at least 10 characters')
    .max(CONTACT_MESSAGE_MAX, `Messages can be at most ${CONTACT_MESSAGE_MAX} characters`),
  // Honeypot: hidden from people, so only bots fill it in
  website: z.string().optional(),
});

export type ContactInput = z.input<typeof ContactSchema>;

export function topicLabel(value: string) {
  return CONTACT_TOPICS.find((t) => t.value === value)?.label ?? value;
}
