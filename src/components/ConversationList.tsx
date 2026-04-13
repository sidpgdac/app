'use client';

import type { Conversation } from '@/lib/types';
import { FlowStepBadge } from './StatusBadge';

interface ConversationListProps {
  conversations: Conversation[];
  selectedId?: string;
  onSelect: (id: string) => void;
}

export default function ConversationList({
  conversations,
  selectedId,
  onSelect,
}: ConversationListProps) {
  if (conversations.length === 0) {
    return (
      <div className="p-6 text-center text-gray-400 text-sm">
        No field workers yet.
        <br />
        Reports will appear here when workers message via WhatsApp.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-gray-100">
      {conversations.map((conv) => (
        <li key={conv.id}>
          <button
            onClick={() => onSelect(conv.id)}
            className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
              selectedId === conv.id ? 'bg-blue-50 border-r-2 border-blue-500' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">
                  {conv.name || 'Unknown Worker'}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">{conv.phone}</p>
              </div>
              <FlowStepBadge step={conv.flow_step} />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {timeAgo(conv.updated_at)}
            </p>
          </button>
        </li>
      ))}
    </ul>
  );
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
