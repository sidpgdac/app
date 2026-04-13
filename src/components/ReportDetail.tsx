'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { Report, ReportStatus } from '@/lib/types';
import { BREEDING_TYPE_LABELS } from '@/lib/types';
import MapEmbed from './MapEmbed';
import { ReportStatusBadge } from './StatusBadge';

interface ReportDetailProps {
  report: Report;
  onStatusChange?: (id: string, status: ReportStatus) => void;
}

export default function ReportDetail({ report, onStatusChange }: ReportDetailProps) {
  const [loading, setLoading] = useState(false);

  const handleStatusChange = async (status: ReportStatus) => {
    setLoading(true);
    try {
      await fetch(`/api/reports/${report.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      onStatusChange?.(report.id, status);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-400 mb-1">
            {new Date(report.created_at).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
          <p className="text-sm font-medium text-gray-700">
            📞 {report.conversation?.phone ?? 'Unknown'}
          </p>
        </div>
        <ReportStatusBadge status={report.status} />
      </div>

      {/* Photo */}
      {report.photo_url && (
        <div className="relative w-full h-56 bg-gray-100">
          <Image
            src={report.photo_url}
            alt="Breeding site"
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 50vw"
          />
        </div>
      )}

      {/* Details */}
      <div className="px-6 py-4 space-y-3">
        <DetailRow label="Employee ID" value={report.employee_id ?? '—'} />
        <DetailRow
          label="Breeding Type"
          value={
            report.breeding_type
              ? BREEDING_TYPE_LABELS[report.breeding_type]
              : '—'
          }
        />
        <DetailRow label="Remarks" value={report.remarks || '—'} />
      </div>

      {/* Map */}
      {report.latitude && report.longitude && (
        <div className="px-6 pb-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Location</p>
          <MapEmbed latitude={report.latitude} longitude={report.longitude} />
        </div>
      )}

      {/* Actions */}
      {report.status === 'submitted' && onStatusChange && (
        <div className="px-6 pb-5 flex gap-3">
          <button
            onClick={() => handleStatusChange('approved')}
            disabled={loading}
            className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-medium py-2 rounded-lg transition-colors"
          >
            ✅ Approve
          </button>
          <button
            onClick={() => handleStatusChange('rejected')}
            disabled={loading}
            className="flex-1 bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white text-sm font-medium py-2 rounded-lg transition-colors"
          >
            ❌ Reject
          </button>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <span className="text-xs font-medium text-gray-400 w-28 shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-gray-800">{value}</span>
    </div>
  );
}
