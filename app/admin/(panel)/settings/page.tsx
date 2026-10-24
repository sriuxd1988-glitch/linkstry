import { redirect } from 'next/navigation';

/** Site name, tagline and contact email moved to Branding */
export default function AdminSettings() {
  redirect('/admin/branding');
}
