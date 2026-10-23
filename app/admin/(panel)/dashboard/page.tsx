import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Plus, Box, Tag, BarChart3, Activity, AlertCircle, CheckCircle, Settings } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { format, startOfToday } from 'date-fns';

export default async function AdminDashboard() {
  const [toolCount, categoryCount, totalCount, todayUsage, recentActivity, recentLogs] = await Promise.all([
    prisma.tool.count({ where: { status: 'PUBLISHED' } }),
    prisma.toolCategory.count({ where: { status: 'ACTIVE' } }),
    prisma.tool.count(),
    getTodayUsage(),
    getRecentActivity(),
    getRecentLogs(),
  ]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Welcome to your admin dashboard</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Tools"
          value={totalCount}
          change={`${totalCount - toolCount} not published`}
          icon={Box}
          color="blue"
          href="/admin/tools"
        />
        <StatCard
          title="Published Tools"
          value={toolCount}
          change="Live on the site"
          icon={CheckCircle}
          color="green"
          href="/admin/tools"
        />
        <StatCard
          title="Categories"
          value={categoryCount}
          change="Active"
          icon={Tag}
          color="purple"
          href="/admin/categories"
        />
        <StatCard
          title="Today's Runs"
          value={todayUsage}
          change="Server-side runs today"
          icon={Activity}
          color="orange"
          href="/admin/analytics"
        />
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-input rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Recent Tool Usage</h2>
          <RecentUsageList recentActivity={recentActivity} />
        </div>

        <div className="border border-input rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Recent Admin Activity</h2>
          <RecentLogsList logs={recentLogs} />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="border border-input rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            href="/admin/tools?new=1"
            className="flex flex-col items-center justify-center p-4 border border-input rounded-lg hover:border-primary/50 hover:bg-accent/50 transition-all"
          >
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-2">
              <Plus className="h-6 w-6" />
            </div>
            <span className="font-medium">Add Tool</span>
          </Link>
          <Link
            href="/admin/categories"
            className="flex flex-col items-center justify-center p-4 border border-input rounded-lg hover:border-primary/50 hover:bg-accent/50 transition-all"
          >
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-2">
              <Tag className="h-6 w-6" />
            </div>
            <span className="font-medium">Manage Categories</span>
          </Link>
          <Link
            href="/admin/analytics"
            className="flex flex-col items-center justify-center p-4 border border-input rounded-lg hover:border-primary/50 hover:bg-accent/50 transition-all"
          >
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-2">
              <BarChart3 className="h-6 w-6" />
            </div>
            <span className="font-medium">View Analytics</span>
          </Link>
          <Link
            href="/admin/settings"
            className="flex flex-col items-center justify-center p-4 border border-input rounded-lg hover:border-primary/50 hover:bg-accent/50 transition-all"
          >
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-2">
              <Settings className="h-6 w-6" />
            </div>
            <span className="font-medium">Site Settings</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

async function getTodayUsage() {
  const today = startOfToday();
  const usage = await prisma.toolUsage.aggregate({
    where: { date: today },
    _sum: { runs: true },
  });

  return usage._sum.runs ?? 0;
}

async function getRecentActivity() {
  return await prisma.toolUsage.findMany({
    take: 10,
    orderBy: {
      updatedAt: 'desc',
    },
    include: {
      tool: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
  });
}

async function getRecentLogs() {
  return await prisma.auditLog.findMany({
    take: 10,
    orderBy: {
      createdAt: 'desc',
    },
  });
}

function StatCard({ title, value, change, icon: Icon, color, href }: any) {
  const colorClasses = {
    blue: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 border-blue-200 dark:border-blue-900',
    green: 'bg-green-50 dark:bg-green-950/40 text-green-600 border-green-200 dark:border-green-900',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
    orange: 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 border-orange-200 dark:border-orange-900',
    red: 'bg-red-50 dark:bg-red-950/40 text-red-600 border-red-200 dark:border-red-900',
  };

  return (
    <Link href={href}>
      <div className="border border-input rounded-lg p-6 hover:border-primary/50 hover:shadow-md transition-all">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold mt-2">{value}</p>
            <p className="text-sm text-muted-foreground mt-2">{change}</p>
          </div>
          <div className={cn("w-12 h-12 rounded-lg flex items-center justify-center", colorClasses[color as keyof typeof colorClasses])}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </div>
    </Link>
  );
}

function RecentUsageList({ recentActivity }: { recentActivity: any[] }) {
  if (!recentActivity.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p>No recent activity</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {recentActivity.map((activity) => (
        <div key={activity.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
          <div className="flex-1 min-w-0">
            <Link
              href={`/tools/${activity.tool.slug}`}
              className="font-medium hover:text-primary transition-colors"
            >
              {activity.tool.name}
            </Link>
            <p className="text-sm text-muted-foreground">
              {format(new Date(activity.updatedAt), 'MMM d, h:mm a')}
            </p>
          </div>
          <div className="text-right">
            <p className="font-medium text-primary">{activity.runs}</p>
            <p className="text-sm text-muted-foreground">runs that day</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function RecentLogsList({ logs }: { logs: any[] }) {
  if (!logs.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <AlertCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p>No recent logs</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {logs.slice(0, 10).map((log) => (
        <div key={log.id} className="flex items-start justify-between p-3 bg-muted/50 rounded-lg text-sm">
          <div className="flex-1">
            <p className="font-medium">
              <span className="text-muted-foreground">[{log.action}]</span> {log.entity}
            </p>
            {log.entityId && (
              <p className="text-muted-foreground truncate" title={log.entityId}>
                {log.entityId.length > 20 ? log.entityId.slice(0, 20) + '...' : log.entityId}
              </p>
            )}
          </div>
          <p className="text-muted-foreground whitespace-nowrap">
            {format(new Date(log.createdAt), 'MMM d')}
          </p>
        </div>
      ))}
    </div>
  );
}