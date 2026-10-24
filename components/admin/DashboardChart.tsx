'use client';

import { Chart } from '@/components/tools/Chart';
import type { SeriesChart } from '@/lib/chart-spec';

/** A bar chart for the admin dashboard, drawn with the same chart component as the calculators */
export function DashboardChart({ chart }: { chart: SeriesChart }) {
  return <Chart chart={chart} currency="INR" />;
}
