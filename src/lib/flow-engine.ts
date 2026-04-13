/**
 * Deterministic Flow Engine (State Machine)
 *
 * Each field worker goes through a fixed sequence of steps.
 * The current step is stored in `conversations.flow_step`.
 */

import type { Conversation, WAMessage, BreedingType } from './types';
import {
  updateFlowStep,
  updateReport,
  createReport,
  messageAlreadyProcessed,
  saveMessage,
  getLatestDraftReport,
} from './supabase';
import {
  sendText,
  sendBreedingTypeList,
  sendConfirmation,
} from './whatsapp';
import { downloadAndUploadMedia } from './media-handler';

// ─── Entry point ──────────────────────────────────────────────────────────────

export async function handleFlowStep(
  conversation: Conversation,
  message: WAMessage,
  senderName: string
): Promise<void> {
  const { id: convId, phone, flow_step } = conversation;

  // Dedup
  if (await messageAlreadyProcessed(message.id)) return;

  // Save incoming message
  await saveMessage(convId, 'user', extractMessageContent(message), message.id);

  // Reset keyword
  if (isResetCommand(message)) {
    await resetFlow(convId, phone);
    return;
  }

  switch (flow_step) {
    case 'START':
      await handleStart(convId, phone, senderName);
      break;

    case 'PHOTO_PENDING':
      await handlePhoto(convId, phone, message);
      break;

    case 'LOCATION_PENDING':
      await handleLocation(convId, phone, message);
      break;

    case 'EMP_ID_PENDING':
      await handleEmpId(convId, phone, message);
      break;

    case 'TYPE_PENDING':
      await handleType(convId, phone, message);
      break;

    case 'REMARKS_PENDING':
      await handleRemarks(convId, phone, message);
      break;

    case 'COMPLETED':
      await handleCompleted(convId, phone);
      break;

    default:
      await handleStart(convId, phone, senderName);
  }
}

// ─── Step Handlers ────────────────────────────────────────────────────────────

async function handleStart(convId: string, phone: string, name: string): Promise<void> {
  await createReport(convId);
  const reply = await sendText(
    phone,
    `Welcome ${name || 'Field Worker'} 👋\n\n` +
    `This is the *BMC Vector-Borne Disease Surveillance* system.\n\n` +
    `📸 Please send a *photo* of the mosquito breeding site to begin.`
  );
  await saveMessage(convId, 'assistant', 'Asked for photo', reply);
  await updateFlowStep(convId, 'PHOTO_PENDING');
}

async function handlePhoto(convId: string, phone: string, message: WAMessage): Promise<void> {
  if (message.type !== 'image' || !message.image) {
    const reply = await sendText(phone, '❌ Please send a *photo* of the breeding site. Text messages are not accepted at this step.');
    await saveMessage(convId, 'assistant', 'Asked for photo again', reply);
    return;
  }

  const { url } = await downloadAndUploadMedia(message.image.id, `${convId}_${Date.now()}.jpg`);
  await updateReport(convId, { photo_url: url });

  const reply = await sendText(
    phone,
    `✅ Photo received!\n\n` +
    `📍 Now please *share your location* using WhatsApp's location feature.\n` +
    `(Tap the attachment icon → Location)`
  );
  await saveMessage(convId, 'assistant', 'Photo saved, asked for location', reply);
  await updateFlowStep(convId, 'LOCATION_PENDING');
}

async function handleLocation(convId: string, phone: string, message: WAMessage): Promise<void> {
  if (message.type !== 'location' || !message.location) {
    const reply = await sendText(
      phone,
      `❌ Please *share your location* using WhatsApp.\n` +
      `Tap the 📎 attachment icon → Location`
    );
    await saveMessage(convId, 'assistant', 'Asked for location again', reply);
    return;
  }

  const { latitude, longitude } = message.location;
  await updateReport(convId, {
    latitude: String(latitude),
    longitude: String(longitude),
  });

  const reply = await sendText(phone, `✅ Location saved!\n\n🆔 Please enter your *Employee ID*:`);
  await saveMessage(convId, 'assistant', 'Location saved, asked for employee ID', reply);
  await updateFlowStep(convId, 'EMP_ID_PENDING');
}

async function handleEmpId(convId: string, phone: string, message: WAMessage): Promise<void> {
  const text = message.text?.body?.trim();
  if (!text) {
    const reply = await sendText(phone, '❌ Please enter your *Employee ID* as text.');
    await saveMessage(convId, 'assistant', 'Asked for employee ID again', reply);
    return;
  }

  await updateReport(convId, { employee_id: text });

  const reply = await sendBreedingTypeList(phone);
  await saveMessage(convId, 'assistant', 'Employee ID saved, asked for breeding type', reply);
  await updateFlowStep(convId, 'TYPE_PENDING');
}

async function handleType(convId: string, phone: string, message: WAMessage): Promise<void> {
  let typeId: string | undefined;

  if (message.type === 'interactive') {
    typeId = message.interactive?.list_reply?.id ?? message.interactive?.button_reply?.id;
  } else if (message.type === 'text') {
    // Allow typing the type directly as fallback
    typeId = message.text?.body?.trim().toLowerCase();
  }

  const validTypes: BreedingType[] = ['stagnant_water', 'garbage', 'construction', 'open_drain', 'other'];
  if (!typeId || !validTypes.includes(typeId as BreedingType)) {
    const reply = await sendBreedingTypeList(phone);
    await saveMessage(convId, 'assistant', 'Asked for breeding type again', reply);
    return;
  }

  await updateReport(convId, { breeding_type: typeId as BreedingType });

  const reply = await sendText(
    phone,
    `✅ Type saved!\n\n📝 Please add any *remarks* (observations, severity, etc.)\n\nOr send *skip* to skip this step.`
  );
  await saveMessage(convId, 'assistant', 'Type saved, asked for remarks', reply);
  await updateFlowStep(convId, 'REMARKS_PENDING');
}

async function handleRemarks(convId: string, phone: string, message: WAMessage): Promise<void> {
  const text = message.text?.body?.trim() ?? '';
  const remarks = text.toLowerCase() === 'skip' ? '' : text;

  await updateReport(convId, { remarks });

  // Fetch report details for confirmation
  const report = await getLatestDraftReport(convId);

  const reply = await sendConfirmation(phone, {
    empId: report?.employee_id ?? 'N/A',
    breedingType: (report?.breeding_type ?? 'other') as BreedingType,
    lat: report?.latitude ?? 'N/A',
    lng: report?.longitude ?? 'N/A',
    remarks: remarks || 'None',
  });
  await saveMessage(convId, 'assistant', 'Report completed and confirmation sent', reply);
  await updateFlowStep(convId, 'COMPLETED');
}

async function handleCompleted(convId: string, phone: string): Promise<void> {
  const reply = await sendText(
    phone,
    `Your report has already been submitted. ✅\n\nSend *new* to submit a new report.`
  );
  await saveMessage(convId, 'assistant', 'Reminded of completion', reply);
}

// ─── Reset ────────────────────────────────────────────────────────────────────

async function resetFlow(convId: string, phone: string): Promise<void> {
  await createReport(convId);
  const reply = await sendText(
    phone,
    `🔄 Starting a new report...\n\n📸 Please send a *photo* of the mosquito breeding site.`
  );
  await saveMessage(convId, 'assistant', 'Flow reset, asked for photo', reply);
  await updateFlowStep(convId, 'PHOTO_PENDING');
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function isResetCommand(message: WAMessage): boolean {
  const text = message.text?.body?.trim().toLowerCase();
  return text === 'new' || text === 'reset' || text === 'start';
}

function extractMessageContent(message: WAMessage): string {
  switch (message.type) {
    case 'text':
      return message.text?.body ?? '';
    case 'image':
      return '[Photo]';
    case 'location':
      return `[Location: ${message.location?.latitude}, ${message.location?.longitude}]`;
    case 'interactive':
      return message.interactive?.list_reply?.title ?? message.interactive?.button_reply?.title ?? '[Interactive]';
    default:
      return `[${message.type}]`;
  }
}
