import { getSiteConfig } from '@/lib/site-config-server';
import { AdsForm } from './AdsForm';

export default async function AdminAds() {
  const { ads } = await getSiteConfig();
  return <AdsForm initial={ads} />;
}
