import { invalidStateTransition } from '../errors.js';

/** One command of a state machine: where it may start, where it lands, what fact it records. */
export interface TransitionRule<S extends string> {
  readonly from: readonly S[];
  readonly to: S;
  /** Past-tense history event type (ADR-103). */
  readonly event: string;
}

/** An explicit per-entity state machine (DEC-state-transition-validation, ADR-135). */
export interface StateMachine<S extends string, C extends string> {
  readonly entity: string;
  readonly states: readonly S[];
  readonly commands: Readonly<Record<C, TransitionRule<S>>>;
}

export function defineMachine<const S extends string, const C extends string>(
  machine: StateMachine<S, C>,
): StateMachine<S, C> {
  for (const [command, rule] of Object.entries<TransitionRule<S>>(machine.commands)) {
    for (const state of [...rule.from, rule.to]) {
      if (!machine.states.includes(state)) {
        throw new Error(`${machine.entity}.${command} references unknown state ${state}`);
      }
    }
  }
  return machine;
}

/**
 * Returns the rule for `command` from `current`, or throws INVALID_STATE_TRANSITION (ADR-136).
 * A state the machine does not know is treated as invalid, never coerced.
 */
export function resolveTransition<S extends string, C extends string>(
  machine: StateMachine<S, C>,
  current: string,
  command: C,
): TransitionRule<S> {
  const rule = machine.commands[command];
  if (!(rule.from as readonly string[]).includes(current)) {
    throw invalidStateTransition(machine.entity, current, command);
  }
  return rule;
}
