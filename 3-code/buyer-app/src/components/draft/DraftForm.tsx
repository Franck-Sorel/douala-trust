import { useMemo, useState, type FormEvent } from 'react';

import { PRODUCT_LOCATION } from '../../draft/model';
import type { DraftStorage } from '../../draft/storage';
import { useDraft } from '../../draft/useDraft';
import {
  countErrors,
  isDraftValid,
  requirementCountHint,
  validateDraft,
  type DraftErrors,
} from '../../draft/validation';
import { FieldError } from './FieldError';
import { RequirementEditor } from './RequirementEditor';

const NO_ERRORS: DraftErrors = { requirements: {} };

export function DraftForm({ storage }: { storage: DraftStorage }) {
  const { draft, dispatch, discard } = useDraft(storage);
  const [checked, setChecked] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const liveErrors = useMemo(() => validateDraft(draft), [draft]);
  const errors = checked ? liveErrors : NO_ERRORS;
  const ready = isDraftValid(liveErrors);
  const hint = requirementCountHint(draft.requirements.length);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
  };

  const onDiscard = () => {
    if (!confirmingDiscard) {
      setConfirmingDiscard(true);
      return;
    }
    discard();
    setChecked(false);
    setConfirmingDiscard(false);
  };

  return (
    <form className="draft" onSubmit={onSubmit} noValidate aria-labelledby="draft-title">
      <h2 id="draft-title" className="draft__title">
        Request an inspection
      </h2>
      <p className="draft__note">
        Saved on this phone only. You don’t need an account until you send it.
      </p>

      <section className="card" aria-labelledby="product-title">
        <h3 id="product-title" className="card__title">
          The product
        </h3>

        <div className="field">
          <label className="field__label" htmlFor="product-description">
            What is the product?
          </label>
          <textarea
            id="product-description"
            className="field__input"
            rows={3}
            value={draft.product.description}
            placeholder="Brand, model, size, colour — as the seller listed it"
            aria-invalid={errors.productDescription ? true : undefined}
            aria-describedby={errors.productDescription ? 'product-description-error' : undefined}
            onChange={(event) =>
              dispatch({ type: 'setProductDescription', value: event.target.value })
            }
          />
          <FieldError id="product-description-error" message={errors.productDescription} />
        </div>

        <p className="field">
          <span className="field__label">Where is it?</span>
          <span className="field__static">{PRODUCT_LOCATION}</span>
        </p>

        <fieldset className="field field--group">
          <legend className="field__label">
            Serial number, IMEI or other identifiers (optional)
          </legend>
          {draft.product.expected_identity.map((value, index) => (
            <div className="identifier" key={index}>
              <input
                className="field__input"
                aria-label={`Identifier ${index + 1}`}
                value={value}
                placeholder="e.g. IMEI 356938035643809"
                onChange={(event) =>
                  dispatch({ type: 'setIdentifier', index, value: event.target.value })
                }
              />
              <button
                type="button"
                className="button button--icon"
                aria-label={`Remove identifier ${index + 1}`}
                onClick={() => dispatch({ type: 'removeIdentifier', index })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="button button--link"
            onClick={() => dispatch({ type: 'addIdentifier' })}
          >
            + Add an identifier
          </button>
        </fieldset>
      </section>

      <section className="card" aria-labelledby="checks-title">
        <h3 id="checks-title" className="card__title">
          What should the verifier check?
        </h3>
        <p className="card__hint">
          Write each check so someone else can observe it and show you evidence. The verifier
          reports what they observe; they don’t guarantee the product.
        </p>
        {hint && <p className="card__hint card__hint--count">{hint}</p>}
        <FieldError id="requirements-list-error" message={errors.requirementsList} />

        <ol className="requirements">
          {draft.requirements.map((requirement, index) => (
            <RequirementEditor
              key={requirement.id}
              requirement={requirement}
              position={index + 1}
              total={draft.requirements.length}
              errors={errors.requirements[requirement.id]}
              dispatch={dispatch}
            />
          ))}
        </ol>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => dispatch({ type: 'addRequirement' })}
        >
          + Add a check
        </button>
      </section>

      {checked &&
        (ready ? (
          <p className="banner banner--ok" role="status">
            Your draft is complete. Sending it to a verifier is the next step.
          </p>
        ) : (
          <p className="banner banner--error" role="alert">
            {countErrors(liveErrors)} thing(s) to fix before you can send this request.
          </p>
        ))}

      <div className="draft__footer">
        <button type="submit" className="button button--primary">
          Check my draft
        </button>
        <button type="button" className="button button--danger-text" onClick={onDiscard}>
          {confirmingDiscard ? 'Tap again to discard' : 'Discard draft'}
        </button>
      </div>
    </form>
  );
}
