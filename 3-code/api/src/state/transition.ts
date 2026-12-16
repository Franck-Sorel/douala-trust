import type pg from 'pg';

import { notFound, versionConflict } from '../errors.js';
import { appendHistoryEvent, type Actor, type HistoryEvent } from './history.js';
import { resolveTransition, type StateMachine } from './machine.js';
import { offerMachine, requestMachine, verifierAvailabilityMachine } from './machines.js';

/**
 * Where each machine's state lives. Identifiers come only from this registry, never from
 * callers, so no SQL is built from request input.
 */
const AGGREGATES = {
  verification_request: {
    machine: requestMachine,
    table: 'verification_requests',
    stateColumn: 'state',
    touchesUpdatedAt: true,
    settableColumns: ['assigned_verifier_id', 'requirement_set_version'],
  },
  verifier: {
    machine: verifierAvailabilityMachine,
    table: 'verifiers',
    stateColumn: 'availability_status',
    touchesUpdatedAt: true,
    settableColumns: [],
  },
  offer: {
    machine: offerMachine,
    table: 'offers',
    stateColumn: 'status',
    touchesUpdatedAt: false,
    settableColumns: ['claimed_at'],
  },
} as const;

type Aggregates = typeof AGGREGATES;
export type AggregateType = keyof Aggregates;
type CommandOf<A extends AggregateType> =
  Aggregates[A]['machine'] extends StateMachine<string, infer C> ? C : never;
type SettableColumn<A extends AggregateType> = Aggregates[A]['settableColumns'][number];

export interface TransitionCommand<A extends AggregateType> {
  readonly aggregate: A;
  readonly id: string;
  readonly command: CommandOf<A>;
  readonly actor: Actor;
  /** When the caller read a version (e.g. from a client), a mismatch fails with CONFLICT. */
  readonly expectedVersion?: number | undefined;
  /** Extra columns written with the state change (allowlisted per aggregate). */
  readonly set?: Partial<Record<SettableColumn<A>, unknown>> | undefined;
  readonly correlationId?: string | undefined;
  readonly payload?: Record<string, unknown> | undefined;
}

export interface TransitionResult {
  readonly from: string;
  readonly to: string;
  readonly version: number;
  readonly event: HistoryEvent;
}

/**
 * Applies one validated, versioned state transition and records its history event
 * (DEC-state-transition-validation). Call inside `withTransaction` so the state change, the
 * event and any other writes of the command commit or roll back together. Every call
 * re-reads and re-validates current state, so retries never assume it is unchanged (ADR-140).
 */
export async function applyTransition<A extends AggregateType>(
  client: pg.ClientBase,
  command: TransitionCommand<A>,
): Promise<TransitionResult> {
  const aggregate: Aggregates[AggregateType] = AGGREGATES[command.aggregate];
  const { machine, table, stateColumn } = aggregate;

  const { rows } = await client.query<{ state: string; version: number }>(
    `SELECT ${stateColumn} AS state, version FROM ${table} WHERE id = $1 FOR UPDATE`,
    [command.id],
  );
  const [current] = rows;
  if (current === undefined) {
    throw notFound(machine.entity, command.id);
  }
  if (command.expectedVersion !== undefined && command.expectedVersion !== current.version) {
    throw versionConflict(machine.entity, command.id);
  }

  const rule = resolveTransition(
    machine as StateMachine<string, string>,
    current.state,
    command.command,
  );

  const assignments = [`${stateColumn} = $1`, 'version = version + 1'];
  if (aggregate.touchesUpdatedAt) {
    assignments.push('updated_at = now()');
  }
  const values: unknown[] = [rule.to];
  for (const [column, value] of Object.entries(command.set ?? {})) {
    if (!(aggregate.settableColumns as readonly string[]).includes(column)) {
      throw new Error(`Column ${column} cannot be set by a ${machine.entity} transition`);
    }
    values.push(value);
    assignments.push(`${column} = $${values.length}`);
  }
  values.push(command.id, current.version);

  const updated = await client.query(
    `UPDATE ${table} SET ${assignments.join(', ')}
     WHERE id = $${values.length - 1} AND version = $${values.length}`,
    values,
  );
  if (updated.rowCount !== 1) {
    throw versionConflict(machine.entity, command.id);
  }

  const event = await appendHistoryEvent(client, {
    eventType: rule.event,
    aggregateType: command.aggregate,
    aggregateId: command.id,
    actor: command.actor,
    correlationId: command.correlationId,
    payload: { from: current.state, to: rule.to, ...command.payload },
  });

  return { from: current.state, to: rule.to, version: current.version + 1, event };
}
