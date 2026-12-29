import type { LiveEvent } from "./types";

export interface EventCursor {
  sequence: number;
  seenEventIds: Set<string>;
}

export function acceptIncomingEvents(cursor: EventCursor, incoming: LiveEvent[]): {
  cursor: EventCursor;
  accepted: LiveEvent[];
} {
  const seenEventIds = new Set(cursor.seenEventIds);
  const accepted: LiveEvent[] = [];
  let sequence = cursor.sequence;
  for (const event of [...incoming].sort((a, b) => a.seq - b.seq)) {
    if (event.seq <= sequence || seenEventIds.has(event.eventId)) continue;
    sequence = event.seq;
    seenEventIds.add(event.eventId);
    accepted.push(event);
  }
  if (seenEventIds.size > 500) {
    const retained = [...seenEventIds].slice(-250);
    return { cursor: { sequence, seenEventIds: new Set(retained) }, accepted };
  }
  return { cursor: { sequence, seenEventIds }, accepted };
}
