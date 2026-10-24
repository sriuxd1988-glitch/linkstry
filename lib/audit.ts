/**
 * Turns audit log entries into readable summaries for the admin Audit log page.
 */

import { sameValue } from '@/lib/tool-editor';

export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** The fields whose values differ between two snapshots (top level only; key order inside values is ignored) */
export function changedFields(before: unknown, after: unknown): FieldChange[] {
  if (!isObject(before) || !isObject(after)) return [];
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return keys.filter((k) => !sameValue(before[k], after[k])).map((field) => ({ field, before: before[field], after: after[field] }));
}

/** "logoIcon" -> "Logo icon" */
export const fieldLabel = (field: string) => {
  const words = field.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export function formatValue(v: unknown): string {
  if (v === null || v === undefined || v === '') return '(empty)';
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  if (typeof v === 'string') return v.length > 80 ? `${v.slice(0, 77)}…` : v;
  const json = JSON.stringify(v);
  return json.length > 80 ? `${json.slice(0, 77)}…` : json;
}

const ENTITY_LABEL: Record<string, string> = { site: 'Site settings', user: 'Account', blog: 'Blog post', page: 'Page', data: 'Data export', tool: 'Tool', category: 'Category', media: 'Upload', contact_message: 'Message', short_link: 'Short link', settings: 'Settings' };
const SECTION_LABEL: Record<string, string> = { branding: 'Branding', design: 'Design system', header: 'Header', announcement: 'Announcement bar', footer: 'Footer', home: 'Homepage', plans: 'Plans', system: 'System settings', ads: 'Ads' };
const ACTION_LABEL: Record<string, string> = { create: 'Created', update: 'Updated', delete: 'Deleted', upload: 'Uploaded', 'bulk-update': 'Updated', restore: 'Restored the original', 'sign-out': 'Signed out', export: 'Downloaded' };

/** "Updated Branding", "Created tool", "Uploaded logo" */
export function describeEntry(e: { action: string; entity: string; entityId: string; after?: unknown }): string {
  const action = ACTION_LABEL[e.action] ?? fieldLabel(e.action);
  if (e.entity === 'data') return `${action} the ${e.entityId} export`;
  if (e.entity === 'site') return `${action} ${SECTION_LABEL[e.entityId] ?? fieldLabel(e.entityId)}`;
  // Changes to several records at once log a count instead of an id: "Updated 12 tools"
  if (/^\d+ /.test(e.entityId)) return `${action} ${e.entityId}`;
  if (e.entity === 'media' && isObject(e.after) && typeof e.after.purpose === 'string') return `${action} ${e.after.purpose.replace('og-image', 'share image')}`;
  const name = isObject(e.after) && typeof e.after.name === 'string' ? ` "${e.after.name}"` : '';
  return `${action} ${(ENTITY_LABEL[e.entity] ?? e.entity).toLowerCase()}${name}`;
}

export const AUDIT_ENTITIES = Object.keys(ENTITY_LABEL);
export const entityLabel = (e: string) => ENTITY_LABEL[e] ?? fieldLabel(e);
