'use client';

import { useEffect, useState, useCallback } from 'react';
import type { Conversation, Report, ReportStatus, BreedingType } from '@/lib/types';
import { BREEDING_TYPE_LABELS } from '@/lib/types';
import ConversationList from '@/components/ConversationList';
import ReportDetail from '@/components/ReportDetail';

// ─── Types ────────────────────────────────────────────────────────────────────

interface DashboardData {
  conversations: Conversation[];
  reports: Report[];
}

type FilterStatus = 'all' | ReportStatus;
type FilterType = 'all' | BreedingType;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData>({ conversations: [], reports: [] });
  const [selectedConvId, setSelectedConvId] = useState<string>();
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    // Poll every 15 seconds for new reports
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleStatusChange = useCallback((id: string, status: ReportStatus) => {
    setData((prev) => ({
      ...prev,
      reports: prev.reports.map((r) => (r.id === id ? { ...r, status } : r)),
    }));
  }, []);

  // Filter reports
  const visibleReports = data.reports.filter((r) => {
    const matchConv = selectedConvId ? r.conversation_id === selectedConvId : true;
    const matchStatus = filterStatus === 'all' || r.status === filterStatus;
    const matchType = filterType === 'all' || r.breeding_type === filterType;
    return matchConv && matchStatus && matchType;
  });

  // Stats
  const stats = {
    total: data.reports.length,
    submitted: data.reports.filter((r) => r.status === 'submitted').length,
    approved: data.reports.filter((r) => r.status === 'approved').length,
    rejected: data.reports.filter((r) => r.status === 'rejected').length,
  };

  // Export CSV
  const exportCSV = () => {
    const headers = ['Date', 'Phone', 'Employee ID', 'Type', 'Latitude', 'Longitude', 'Remarks', 'Status'];
    const rows = visibleReports.map((r) => [
      new Date(r.created_at).toLocaleString('en-IN'),
      r.conversation?.phone ?? '',
      r.employee_id ?? '',
      r.breeding_type ? BREEDING_TYPE_LABELS[r.breeding_type] : '',
      r.latitude ?? '',
      r.longitude ?? '',
      r.remarks ?? '',
      r.status,
    ]);
    const csv = [headers, ...rows].map((row) => row.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bmc_reports_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Nav */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🦟</span>
          <div>
            <h1 className="text-lg font-bold text-gray-900">BMC Disease Surveillance</h1>
            <p className="text-xs text-gray-500">Vector-Borne Disease Monitoring Dashboard</p>
          </div>
        </div>
        <button
          onClick={exportCSV}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          Export CSV
        </button>
      </header>

      {/* Stats Bar */}
      <div className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex gap-6 text-sm">
          <StatChip label="Total" value={stats.total} color="text-gray-700" />
          <StatChip label="Pending" value={stats.submitted} color="text-yellow-600" />
          <StatChip label="Approved" value={stats.approved} color="text-green-600" />
          <StatChip label="Rejected" value={stats.rejected} color="text-red-500" />
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex h-[calc(100vh-112px)]">
        {/* Left Panel — Field Workers */}
        <aside className="w-72 bg-white border-r border-gray-200 flex flex-col shrink-0">
          <div className="px-4 py-3 border-b border-gray-100">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Field Workers ({data.conversations.length})
            </h2>
          </div>
          <div className="overflow-y-auto flex-1">
            {loading ? (
              <div className="p-6 text-center text-gray-400 text-sm">Loading...</div>
            ) : (
              <ConversationList
                conversations={data.conversations}
                selectedId={selectedConvId}
                onSelect={(id) =>
                  setSelectedConvId((prev) => (prev === id ? undefined : id))
                }
              />
            )}
          </div>
        </aside>

        {/* Right Panel — Reports */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Filters */}
          <div className="bg-white border-b border-gray-200 px-6 py-3 flex gap-4 items-center">
            <label className="flex items-center gap-2 text-sm text-gray-600">
              Status:
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
                className="border border-gray-200 rounded-lg px-2 py-1 text-sm"
              >
                <option value="all">All</option>
                <option value="submitted">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-600">
              Type:
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as FilterType)}
                className="border border-gray-200 rounded-lg px-2 py-1 text-sm"
              >
                <option value="all">All Types</option>
                {Object.entries(BREEDING_TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            {selectedConvId && (
              <button
                onClick={() => setSelectedConvId(undefined)}
                className="text-xs text-blue-600 hover:underline ml-auto"
              >
                Clear worker filter ✕
              </button>
            )}
          </div>

          {/* Reports Grid */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="text-center text-gray-400 mt-20">Loading reports...</div>
            ) : visibleReports.length === 0 ? (
              <div className="text-center text-gray-400 mt-20">
                <p className="text-4xl mb-3">📋</p>
                <p className="text-sm">No reports found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                {visibleReports.map((report) => (
                  <ReportDetail
                    key={report.id}
                    report={report}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function StatChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-gray-400">{label}:</span>
      <span className={`font-bold ${color}`}>{value}</span>
    </span>
  );
}
