import { NextRequest, NextResponse } from 'next/server';
import { updateReportStatus } from '@/lib/supabase';
import type { ReportStatus } from '@/lib/types';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await params;
  const body = await req.json();
  const status = body.status as ReportStatus;

  const validStatuses: ReportStatus[] = ['submitted', 'approved', 'rejected'];
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  try {
    await updateReportStatus(id, status);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[reports/status] Error:', err);
    return NextResponse.json({ error: 'Failed to update status' }, { status: 500 });
  }
}
