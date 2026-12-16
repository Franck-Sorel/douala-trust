import type pg from 'pg';

export type ActorType = 'buyer' | 'verifier' | 'platform' | 'system';

export interface Actor {
  /** USER id; null for system-initiated changes (e.g. offer expiry). */
  readonly id: string | null;
  readonly type: ActorType;
}

export interface NewHistoryEvent {
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly actor: Actor;
  readonly correlationId?: string | undefined;
  readonly payload?: Record<string, unknown> | undefined;
}

export interface HistoryEvent {
  readonly id: string;
  readonly eventType: string;
  readonly sequence: number;
  readonly occurredAt: Date;
}

/**
 * Appends a past-tense fact to the aggregate's history with the next `sequence`
 * (ordering by sequence, not wall-clock — DEC-time-semantics). Must run in the same
 * transaction as the state change it records. Concurrent appends to one aggregate are
 * serialized by the caller's row lock; without one, the loser fails on the unique sequence.
 */
export async function appendHistoryEvent(
  client: pg.ClientBase,
  event: NewHistoryEvent,
): Promise<HistoryEvent> {
  const { rows } = await client.query<{
    id: string;
    event_type: string;
    sequence: string;
    occurred_at: Date;
  }>(
    `INSERT INTO history_events
       (event_type, aggregate_type, aggregate_id, sequence, correlation_id, actor_id, actor_type, payload)
     SELECT $1, $2, $3, COALESCE(MAX(sequence), 0) + 1, $4, $5, $6, $7
     FROM history_events WHERE aggregate_type = $2 AND aggregate_id = $3
     RETURNING id, event_type, sequence, occurred_at`,
    [
      event.eventType,
      event.aggregateType,
      event.aggregateId,
      event.correlationId ?? null,
      event.actor.id,
      event.actor.type,
      event.payload ?? {},
    ],
  );
  const [row] = rows;
  if (row === undefined) {
    throw new Error('history event insert returned no row');
  }
  return {
    id: row.id,
    eventType: row.event_type,
    sequence: Number(row.sequence),
    occurredAt: row.occurred_at,
  };
}
