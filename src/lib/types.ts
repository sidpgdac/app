// ─── Flow States ─────────────────────────────────────────────────────────────

export type FlowStep =
  | 'START'
  | 'PHOTO_PENDING'
  | 'LOCATION_PENDING'
  | 'EMP_ID_PENDING'
  | 'TYPE_PENDING'
  | 'REMARKS_PENDING'
  | 'COMPLETED';

export type ConversationMode = 'agent' | 'manual';

// ─── Database Row Types ───────────────────────────────────────────────────────

export interface Conversation {
  id: string;
  phone: string;
  name: string | null;
  flow_step: FlowStep;
  mode: ConversationMode;
  created_at: string;
  updated_at: string;
}

export interface Report {
  id: string;
  conversation_id: string;
  photo_url: string | null;
  latitude: string | null;
  longitude: string | null;
  address: string | null;
  employee_id: string | null;
  breeding_type: BreedingType | null;
  remarks: string | null;
  status: ReportStatus;
  created_at: string;
  // Joined
  conversation?: Conversation;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  whatsapp_msg_id: string | null;
  created_at: string;
}

// ─── Domain Types ─────────────────────────────────────────────────────────────

export type BreedingType =
  | 'stagnant_water'
  | 'garbage'
  | 'construction'
  | 'open_drain'
  | 'other';

export type ReportStatus = 'submitted' | 'approved' | 'rejected';

export const BREEDING_TYPE_LABELS: Record<BreedingType, string> = {
  stagnant_water: 'Stagnant Water',
  garbage: 'Garbage / Waste',
  construction: 'Construction Site',
  open_drain: 'Open Drain',
  other: 'Other',
};

export const BREEDING_TYPE_OPTIONS: { value: BreedingType; label: string }[] =
  Object.entries(BREEDING_TYPE_LABELS).map(([value, label]) => ({
    value: value as BreedingType,
    label,
  }));

// ─── WhatsApp Webhook Payload Types ──────────────────────────────────────────

export interface WAWebhookBody {
  object: string;
  entry: WAEntry[];
}

export interface WAEntry {
  id: string;
  changes: WAChange[];
}

export interface WAChange {
  value: WAChangeValue;
  field: string;
}

export interface WAChangeValue {
  messaging_product: string;
  metadata: { display_phone_number: string; phone_number_id: string };
  contacts?: WAContact[];
  messages?: WAMessage[];
  statuses?: WAStatus[];
}

export interface WAContact {
  profile: { name: string };
  wa_id: string;
}

export interface WAMessage {
  from: string;
  id: string;
  timestamp: string;
  type: WAMessageType;
  text?: { body: string };
  image?: { id: string; mime_type: string; sha256: string };
  location?: { latitude: number; longitude: number; name?: string; address?: string };
  interactive?: {
    type: string;
    list_reply?: { id: string; title: string };
    button_reply?: { id: string; title: string };
  };
}

export type WAMessageType = 'text' | 'image' | 'location' | 'interactive' | 'document' | 'audio' | 'video';

export interface WAStatus {
  id: string;
  status: string;
  timestamp: string;
  recipient_id: string;
}

// ─── API Response Types ───────────────────────────────────────────────────────

export interface DashboardStats {
  total: number;
  submitted: number;
  approved: number;
  rejected: number;
}
