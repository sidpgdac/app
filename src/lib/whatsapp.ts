import axios from 'axios';
import type { BreedingType } from './types';

const BASE_URL = `https://graph.facebook.com/v22.0`;
const PHONE_ID = process.env.WHATSAPP_PHONE_NUMBER_ID!;
const TOKEN = process.env.WHATSAPP_ACCESS_TOKEN!;

const api = axios.create({
  baseURL: BASE_URL,
  headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
});

// ─── Send text message ────────────────────────────────────────────────────────

export async function sendText(to: string, body: string): Promise<string> {
  const { data } = await api.post(`/${PHONE_ID}/messages`, {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body },
  });
  return data.messages?.[0]?.id;
}

// ─── Send list message (for breeding type selection) ─────────────────────────

export async function sendBreedingTypeList(to: string): Promise<string> {
  const { data } = await api.post(`/${PHONE_ID}/messages`, {
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      header: { type: 'text', text: '🦟 Breeding Site Type' },
      body: { text: 'Please select the type of mosquito breeding site you found:' },
      footer: { text: 'BMC Disease Surveillance' },
      action: {
        button: 'Select Type',
        sections: [
          {
            title: 'Breeding Site Types',
            rows: [
              { id: 'stagnant_water', title: 'Stagnant Water', description: 'Puddles, pots, containers' },
              { id: 'garbage', title: 'Garbage / Waste', description: 'Waste dump or pile' },
              { id: 'construction', title: 'Construction Site', description: 'Waterlogged construction area' },
              { id: 'open_drain', title: 'Open Drain', description: 'Blocked or open drainage' },
              { id: 'other', title: 'Other', description: 'Any other breeding site' },
            ],
          },
        ],
      },
    },
  });
  return data.messages?.[0]?.id;
}

// ─── Confirmation summary ─────────────────────────────────────────────────────

export async function sendConfirmation(
  to: string,
  details: {
    empId: string;
    breedingType: BreedingType;
    lat: string;
    lng: string;
    remarks: string;
  }
): Promise<string> {
  const typeLabel: Record<BreedingType, string> = {
    stagnant_water: 'Stagnant Water',
    garbage: 'Garbage / Waste',
    construction: 'Construction Site',
    open_drain: 'Open Drain',
    other: 'Other',
  };

  const body =
    `✅ *Report Submitted Successfully!*\n\n` +
    `🆔 Employee ID: ${details.empId}\n` +
    `🦟 Type: ${typeLabel[details.breedingType]}\n` +
    `📍 Location: ${details.lat}, ${details.lng}\n` +
    `📝 Remarks: ${details.remarks || 'None'}\n\n` +
    `Thank you for your report. BMC will take action soon.\n\n` +
    `Send *new* to submit another report.`;

  return sendText(to, body);
}

// ─── Fetch media URL from Meta ────────────────────────────────────────────────

export async function getMediaUrl(mediaId: string): Promise<string> {
  const { data } = await api.get(`/${mediaId}`);
  return data.url as string;
}

// ─── Download media bytes ─────────────────────────────────────────────────────

export async function downloadMedia(url: string): Promise<Buffer> {
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  return Buffer.from(response.data);
}

// ─── Verify webhook signature ─────────────────────────────────────────────────

import crypto from 'crypto';

export function verifySignature(payload: string, signature: string): boolean {
  const secret = process.env.WHATSAPP_WEBHOOK_SECRET!;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(payload).digest('hex')}`;
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}
