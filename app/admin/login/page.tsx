import { redirect } from 'next/navigation';

/** Admins now sign in with the site's Log in popup; old bookmarks land there */
export default function AdminLogin() {
  redirect('/?auth=login&next=/admin/dashboard');
}
