import type { Dispatch } from 'react';

import {
  EVIDENCE_TYPES,
  PRIORITIES,
  type DraftRequirement,
  type EvidenceType,
  type Priority,
} from '../../draft/model';
import type { DraftAction } from '../../draft/reducer';
import type { RequirementField } from '../../draft/validation';
import { FieldError } from './FieldError';

const EVIDENCE_LABELS: Record<EvidenceType, string> = {
  photo: 'Photo',
  video: 'Video',
  observation: 'Written note',
};

const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'High — must be checked',
  medium: 'Medium',
  low: 'Low — nice to know',
};

const TEST_METHOD_SUGGESTIONS = [
  'Visual inspection',
  'Power on and use it',
  'Measure it',
  'Compare with the seller’s photos',
  'Read the serial / IMEI',
];

interface Props {
  requirement: DraftRequirement;
  position: number;
  total: number;
  errors: Partial<Record<RequirementField, string>> | undefined;
  dispatch: Dispatch<DraftAction>;
}

export function RequirementEditor({ requirement, position, total, errors, dispatch }: Props) {
  const { id } = requirement;
  const fieldId = (field: string) => `req-${id}-${field}`;
  const errorId = (field: RequirementField) =>
    errors?.[field] ? `${fieldId(field)}-error` : undefined;
  const update = (patch: Partial<Omit<DraftRequirement, 'id' | 'required_evidence'>>) =>
    dispatch({ type: 'updateRequirement', id, patch });

  return (
    <li className="requirement" aria-label={`Check ${position}`}>
      <div className="requirement__header">
        <h3 className="requirement__title">Check {position}</h3>
        <div className="requirement__actions">
          <button
            type="button"
            className="button button--icon"
            aria-label={`Move check ${position} up`}
            disabled={position === 1}
            onClick={() => dispatch({ type: 'moveRequirement', id, direction: -1 })}
          >
            ↑
          </button>
          <button
            type="button"
            className="button button--icon"
            aria-label={`Move check ${position} down`}
            disabled={position === total}
            onClick={() => dispatch({ type: 'moveRequirement', id, direction: 1 })}
          >
            ↓
          </button>
          <button
            type="button"
            className="button button--icon button--danger"
            aria-label={`Remove check ${position}`}
            onClick={() => dispatch({ type: 'removeRequirement', id })}
          >
            ✕
          </button>
        </div>
      </div>

      <div className="field">
        <label className="field__label" htmlFor={fieldId('description')}>
          What should be checked?
        </label>
        <input
          id={fieldId('description')}
          className="field__input"
          value={requirement.description}
          placeholder="e.g. The screen has no cracks"
          aria-invalid={errors?.description ? true : undefined}
          aria-describedby={errorId('description')}
          onChange={(event) => update({ description: event.target.value })}
        />
        <FieldError id={errorId('description')} message={errors?.description} />
      </div>

      <div className="field">
        <label className="field__label" htmlFor={fieldId('expected_result')}>
          What do you expect the verifier to see?
        </label>
        <input
          id={fieldId('expected_result')}
          className="field__input"
          value={requirement.expected_result}
          placeholder="e.g. Glass intact, no scratches deeper than a fingernail"
          aria-invalid={errors?.expected_result ? true : undefined}
          aria-describedby={errorId('expected_result')}
          onChange={(event) => update({ expected_result: event.target.value })}
        />
        <FieldError id={errorId('expected_result')} message={errors?.expected_result} />
      </div>

      <div className="field">
        <label className="field__label" htmlFor={fieldId('test_method')}>
          How should it be checked?
        </label>
        <input
          id={fieldId('test_method')}
          className="field__input"
          list={fieldId('test_method-suggestions')}
          value={requirement.test_method}
          placeholder="e.g. Visual inspection under daylight"
          aria-invalid={errors?.test_method ? true : undefined}
          aria-describedby={errorId('test_method')}
          onChange={(event) => update({ test_method: event.target.value })}
        />
        <datalist id={fieldId('test_method-suggestions')}>
          {TEST_METHOD_SUGGESTIONS.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
        <FieldError id={errorId('test_method')} message={errors?.test_method} />
      </div>

      <fieldset
        className="field field--group"
        aria-invalid={errors?.required_evidence ? true : undefined}
        aria-describedby={errorId('required_evidence')}
      >
        <legend className="field__label">Evidence you want back</legend>
        <div className="chips">
          {EVIDENCE_TYPES.map((evidence) => (
            <label key={evidence} className="chip">
              <input
                type="checkbox"
                checked={requirement.required_evidence.includes(evidence)}
                onChange={() => dispatch({ type: 'toggleEvidence', id, evidence })}
              />
              <span>{EVIDENCE_LABELS[evidence]}</span>
            </label>
          ))}
        </div>
        <FieldError id={errorId('required_evidence')} message={errors?.required_evidence} />
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor={fieldId('priority')}>
          Priority
        </label>
        <select
          id={fieldId('priority')}
          className="field__input"
          value={requirement.priority}
          onChange={(event) => update({ priority: event.target.value as Priority })}
        >
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_LABELS[priority]}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}
