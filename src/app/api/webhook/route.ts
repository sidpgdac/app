import { NextRequest, NextResponse } from 'next/server';
import type { WAWebhookBody } from '@/lib/types';
import { findOrCreateConversation } from '@/lib/supabase';
import { handleFlowStep } from '@/lib/flow-engine';
import { verifySignature } from '@/lib/whatsapp';

// ─── GET — Meta webhook verification ─────────────────────────────────────────

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = req.nextUrl;
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse('Forbidden', { status: 403 });
}

// ─── POST — Incoming messages ─────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse> {
  // Always return 200 immediately so Meta doesn't retry
  const rawBody = await req.text();

  // Verify signature
  const signature = req.headers.get('x-hub-signature-256') ?? '';
  if (!verifySignature(rawBody, signature)) {
    console.warn('[webhook] Invalid signature');
    return NextResponse.json({ status: 'ok' }, { status: 200 });
  }

  // Process asynchronously so we can return 200 fast
  processWebhook(rawBody).catch((err) =>
    console.error('[webhook] Processing error:', err)
  );

  return NextResponse.json({ status: 'ok' }, { status: 200 });
}

// ─── Async processor ──────────────────────────────────────────────────────────

async function processWebhook(rawBody: string): Promise<void> {
  let body: WAWebhookBody;
  try {
    body = JSON.parse(rawBody);
  } catch {
    console.error('[webhook] Invalid JSON');
    return;
  }

  if (body.object !== 'whatsapp_business_account') return;

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;

      // Skip status updates (delivery receipts, etc.)
      if (!value.messages?.length) continue;

      const contacts = value.contacts ?? [];
      const messages = value.messages;

      for (const message of messages) {
        const phone = message.from;
        const contact = contacts.find((c) => c.wa_id === phone);
        const senderName = contact?.profile?.name ?? '';

        try {
          const conversation = await findOrCreateConversation(phone, senderName);
          await handleFlowStep(conversation, message, senderName);
        } catch (err) {
          console.error(`[webhook] Error processing message from ${phone}:`, err);
        }
      }
    }
  }
}
