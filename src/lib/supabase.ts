import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Conversation, Report, Message, FlowStep, BreedingType, ReportStatus } from './types';

// Lazy singletons — avoids crashing during Next.js build when env vars are absent
let _supabase: SupabaseClient | null = null;
let _supabaseAdmin: SupabaseClient | null = null;

// Public client (browser-safe, RLS enforced)
function getSupabase(): SupabaseClient {
  if (!_supabase) {
    _supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return _supabase;
}

// Server-side client (bypasses RLS — use only in API routes)
function getSupabaseAdmin(): SupabaseClient {
  if (!_supabaseAdmin) {
    _supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _supabaseAdmin;
}

// ─── Conversations ────────────────────────────────────────────────────────────

export async function findOrCreateConversation(phone: string, name?: string): Promise<Conversation> {
  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from('conversations')
    .select('*')
    .eq('phone', phone)
    .single();

  if (existing) {
    if (name && existing.name !== name) {
      const { data: updated } = await db
        .from('conversations')
        .update({ name, updated_at: new Date().toISOString() })
        .eq('id', existing.id)
        .select()
        .single();
      return updated ?? existing;
    }
    return existing;
  }

  const { data: created, error } = await db
    .from('conversations')
    .insert({ phone, name: name ?? null })
    .select()
    .single();

  if (error) throw new Error(`Failed to create conversation: ${error.message}`);
  return created;
}

export async function updateFlowStep(conversationId: string, step: FlowStep): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from('conversations')
    .update({ flow_step: step, updated_at: new Date().toISOString() })
    .eq('id', conversationId);

  if (error) throw new Error(`Failed to update flow step: ${error.message}`);
}

export async function getAllConversations(): Promise<Conversation[]> {
  const { data, error } = await getSupabase()
    .from('conversations')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data ?? [];
}

// ─── Reports ──────────────────────────────────────────────────────────────────

export async function createReport(conversationId: string): Promise<Report> {
  const { data, error } = await getSupabaseAdmin()
    .from('reports')
    .insert({ conversation_id: conversationId })
    .select()
    .single();

  if (error) throw new Error(`Failed to create report: ${error.message}`);
  return data;
}

export async function updateReport(
  conversationId: string,
  fields: Partial<{
    photo_url: string;
    latitude: string;
    longitude: string;
    address: string;
    employee_id: string;
    breeding_type: BreedingType;
    remarks: string;
    status: ReportStatus;
  }>
): Promise<void> {
  // Update the most recent submitted report for this conversation
  const db = getSupabaseAdmin();
  const { data: latest } = await db
    .from('reports')
    .select('id')
    .eq('conversation_id', conversationId)
    .eq('status', 'submitted')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (!latest) return;

  const { error } = await db.from('reports').update(fields).eq('id', latest.id);
  if (error) throw new Error(`Failed to update report: ${error.message}`);
}

export async function getLatestDraftReport(conversationId: string): Promise<Report | null> {
  const { data } = await getSupabaseAdmin()
    .from('reports')
    .select('*')
    .eq('conversation_id', conversationId)
    .eq('status', 'submitted')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  return data ?? null;
}

export async function getAllReports(): Promise<Report[]> {
  const { data, error } = await getSupabase()
    .from('reports')
    .select('*, conversation:conversations(*)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getReportById(id: string): Promise<Report | null> {
  const { data } = await getSupabase()
    .from('reports')
    .select('*, conversation:conversations(*)')
    .eq('id', id)
    .single();

  return data ?? null;
}

export async function updateReportStatus(id: string, status: ReportStatus): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from('reports')
    .update({ status })
    .eq('id', id);

  if (error) throw new Error(error.message);
}

// ─── Messages ─────────────────────────────────────────────────────────────────

export async function saveMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  whatsappMsgId?: string
): Promise<void> {
  const { error } = await getSupabaseAdmin().from('messages').insert({
    conversation_id: conversationId,
    role,
    content,
    whatsapp_msg_id: whatsappMsgId ?? null,
  });

  if (error) throw new Error(`Failed to save message: ${error.message}`);
}

export async function getMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await getSupabase()
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

// ─── Dedup ────────────────────────────────────────────────────────────────────

export async function messageAlreadyProcessed(whatsappMsgId: string): Promise<boolean> {
  const { data } = await getSupabaseAdmin()
    .from('messages')
    .select('id')
    .eq('whatsapp_msg_id', whatsappMsgId)
    .limit(1)
    .single();

  return !!data;
}

// ─── Storage ──────────────────────────────────────────────────────────────────

export function getStorageAdmin() {
  return getSupabaseAdmin().storage;
}
