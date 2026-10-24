import { getSiteConfig } from '@/lib/site-config-server';
import { toolCountsByAccess } from '@/lib/tool-counts';
import { planCounts } from '@/lib/user-admin-server';
import { PlansForm } from './PlansForm';

export default async function AdminPlans() {
  const [{ plans }, tools, users] = await Promise.all([getSiteConfig(), toolCountsByAccess(), planCounts()]);
  return <PlansForm initial={plans} tools={tools} users={users} />;
}
