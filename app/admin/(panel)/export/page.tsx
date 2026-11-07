import { Download, FileJson, FileSpreadsheet } from 'lucide-react';
import { PageHeader } from '@/components/admin/ui';

const EXPORTS = [
  { type: 'users', title: 'Accounts', text: 'Email, name, plan, status, sign-in methods and join date. Personal data: keep the file safe.', json: false },
  { type: 'messages', title: 'Contact messages', text: 'Everything sent through the contact form. Personal data: keep the file safe.', json: false },
  { type: 'tools', title: 'Tools', text: 'Every tool with its category, status, access level and description.', json: false },
  { type: 'posts', title: 'Blog posts', text: 'Every guide and article with its status and publish date.', json: false },
  { type: 'settings', title: 'Settings backup', text: 'Branding, design, header, footer, homepage, plans, system, ads and pages, as one JSON file.', json: true },
];

export default function AdminExport() {
  return (
    <div className="max-w-4xl">
      <PageHeader title="Export" description="Download your data as spreadsheets (CSV, opens in Excel or Google Sheets) or a JSON backup. Each download is recorded in the audit log." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {EXPORTS.map((e) => {
          const Icon = e.json ? FileJson : FileSpreadsheet;
          return (
            <li key={e.type} className="flex flex-col rounded-xl border border-border bg-card p-5">
              <Icon className="h-6 w-6 text-primary" aria-hidden />
              <h2 className="mt-3 font-semibold">{e.title}</h2>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{e.text}</p>
              <a href={`/api/admin/export?type=${e.type}`} download className="mt-4 inline-flex w-fit items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium hover:bg-accent">
                <Download className="h-4 w-4" aria-hidden /> Download {e.json ? 'JSON' : 'CSV'}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
