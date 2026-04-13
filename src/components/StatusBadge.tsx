'use client';

import type { ReportStatus, FlowStep } from '@/lib/types';

const reportStatusColors: Record<ReportStatus, string> = {
  submitted: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
};

const flowStepColors: Record<FlowStep, string> = {
  START: 'bg-gray-100 text-gray-600',
  PHOTO_PENDING: 'bg-orange-100 text-orange-700',
  LOCATION_PENDING: 'bg-blue-100 text-blue-700',
  EMP_ID_PENDING: 'bg-purple-100 text-purple-700',
  TYPE_PENDING: 'bg-teal-100 text-teal-700',
  REMARKS_PENDING: 'bg-indigo-100 text-indigo-700',
  COMPLETED: 'bg-green-100 text-green-700',
};

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${reportStatusColors[status]}`}
    >
      {status}
    </span>
  );
}

export function FlowStepBadge({ step }: { step: FlowStep }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${flowStepColors[step]}`}
    >
      {step.replace(/_/g, ' ')}
    </span>
  );
}
