-- ─────────────────────────────────────────────────────────────────────────────
-- BMC Vector-Borne Disease Surveillance — Supabase Schema
-- Run this in your Supabase SQL editor (Project → SQL Editor → New query)
-- ─────────────────────────────────────────────────────────────────────────────

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- ─── ENUM Types ───────────────────────────────────────────────────────────────

create type flow_step as enum (
  'START',
  'PHOTO_PENDING',
  'LOCATION_PENDING',
  'EMP_ID_PENDING',
  'TYPE_PENDING',
  'REMARKS_PENDING',
  'COMPLETED'
);

create type breeding_type as enum (
  'stagnant_water',
  'garbage',
  'construction',
  'open_drain',
  'other'
);

create type report_status as enum (
  'submitted',
  'approved',
  'rejected'
);

-- ─── Conversations Table ──────────────────────────────────────────────────────

create table conversations (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null unique,
  name        text,
  flow_step   flow_step not null default 'START',
  mode        text not null default 'agent',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Index for fast phone lookup (webhook hotpath)
create index idx_conversations_phone on conversations(phone);

-- ─── Reports Table ────────────────────────────────────────────────────────────

create table reports (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references conversations(id) on delete cascade,
  photo_url        text,
  latitude         text,
  longitude        text,
  address          text,
  employee_id      text,
  breeding_type    breeding_type,
  remarks          text,
  status           report_status not null default 'submitted',
  created_at       timestamptz not null default now()
);

create index idx_reports_conversation_id on reports(conversation_id);
create index idx_reports_status on reports(status);
create index idx_reports_created_at on reports(created_at desc);

-- ─── Messages Table ───────────────────────────────────────────────────────────

create table messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references conversations(id) on delete cascade,
  role             text not null check (role in ('user', 'assistant')),
  content          text not null,
  whatsapp_msg_id  text unique,  -- Prevents duplicate processing
  created_at       timestamptz not null default now()
);

create index idx_messages_conversation_id on messages(conversation_id);
create index idx_messages_whatsapp_msg_id on messages(whatsapp_msg_id);

-- ─── Row Level Security ───────────────────────────────────────────────────────

-- Enable RLS on all tables
alter table conversations enable row level security;
alter table reports enable row level security;
alter table messages enable row level security;

-- Allow read access via anon key (dashboard uses public client)
create policy "Allow anon read" on conversations for select using (true);
create policy "Allow anon read" on reports for select using (true);
create policy "Allow anon read" on messages for select using (true);

-- Write access only via service role (server-side / admin client)
-- (No insert/update policies for anon — server uses service role key which bypasses RLS)

-- ─── Supabase Storage Bucket ──────────────────────────────────────────────────

-- Run this separately or via Supabase dashboard:
-- Storage → New bucket → Name: "reports" → Public: true

insert into storage.buckets (id, name, public)
values ('reports', 'reports', true)
on conflict (id) do nothing;

-- Allow public read of photos
create policy "Public read photos" on storage.objects
  for select using (bucket_id = 'reports');

-- Allow service role to upload
create policy "Service role upload" on storage.objects
  for insert with check (bucket_id = 'reports');

-- ─── Helper: Updated At trigger ───────────────────────────────────────────────

create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger conversations_updated_at
  before update on conversations
  for each row execute function update_updated_at();
