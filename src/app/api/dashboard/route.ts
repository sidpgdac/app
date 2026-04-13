import { NextResponse } from 'next/server';
import { getAllConversations, getAllReports } from '@/lib/supabase';

export async function GET(): Promise<NextResponse> {
  try {
    const [conversations, reports] = await Promise.all([
      getAllConversations(),
      getAllReports(),
    ]);
    return NextResponse.json({ conversations, reports });
  } catch (err) {
    console.error('[dashboard] Failed to fetch data:', err);
    return NextResponse.json({ error: 'Failed to load dashboard data' }, { status: 500 });
  }
}
