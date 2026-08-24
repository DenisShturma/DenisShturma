import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client";
import { DashboardSummary } from "../types";
import StatCard from "../components/StatCard";
import Badge from "../components/Badge";
import Avatar from "../components/Avatar";
import { formatCurrency, formatDate, labelize } from "../utils/format";

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    api.get<DashboardSummary>("/dashboard/summary").then((res) => setSummary(res.data));
  }, []);

  if (!summary) {
    return <p className="text-slate-400">Loading dashboard…</p>;
  }

  const chartData = summary.dealsByStage.map((row) => ({
    stage: labelize(row.stage),
    count: row._count._all,
    value: row._sum.value ?? 0,
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-800">Dashboard</h1>
        <p className="text-sm text-slate-400">Overview of your agency's pipeline and activity</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Clients" value={String(summary.totalClients)} icon="👥" />
        <StatCard label="Active Listings" value={String(summary.activeListings)} icon="🏠" />
        <StatCard label="Open Tasks" value={String(summary.openTasks)} icon="✅" />
        <StatCard label="Pipeline Value" value={formatCurrency(summary.pipelineValue)} icon="💰" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Closed Won Deals"
          value={String(summary.closedWonCount)}
          hint={formatCurrency(summary.closedWonValue)}
          icon="🏆"
        />
        <StatCard label="Total Commission Earned" value={formatCurrency(summary.totalCommission)} icon="💵" />
        <StatCard
          label="Avg. Deal Size"
          value={formatCurrency(summary.closedWonCount ? summary.closedWonValue / summary.closedWonCount : 0)}
          icon="📈"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">Deals by Stage</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="stage" tick={{ fontSize: 12 }} interval={0} angle={-15} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(val: number, name: string) => (name === "value" ? formatCurrency(val) : val)}
              />
              <Bar dataKey="count" name="Deals" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">Upcoming Tasks</h2>
          <div className="space-y-3">
            {summary.upcomingTasks.length === 0 && <p className="text-sm text-slate-400">No upcoming tasks.</p>}
            {summary.upcomingTasks.map((task) => (
              <div key={task.id} className="flex items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-700">{task.title}</p>
                  <p className="truncate text-xs text-slate-400">
                    {task.client?.name || task.deal?.title || "General"}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{formatDate(task.dueDate)}</span>
              </div>
            ))}
          </div>
          <Link to="/tasks" className="mt-4 block text-center text-sm font-medium text-brand-600 hover:underline">
            View all tasks →
          </Link>
        </div>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">Recent Activity</h2>
        <div className="space-y-4">
          {summary.recentActivities.length === 0 && <p className="text-sm text-slate-400">No activity yet.</p>}
          {summary.recentActivities.map((activity) => (
            <div key={activity.id} className="flex items-start gap-3">
              <Avatar name={activity.agent?.name || "?"} color={activity.agent?.avatarColor} size={28} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-700">
                  <span className="font-medium">{activity.agent?.name}</span> logged a{" "}
                  <Badge value={activity.type} /> {activity.client?.name && <>with {activity.client.name}</>}
                </p>
                <p className="truncate text-sm text-slate-500">{activity.content}</p>
                <p className="text-xs text-slate-400">{formatDate(activity.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
