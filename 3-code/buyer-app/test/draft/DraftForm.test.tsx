import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DraftForm } from '../../src/components/draft/DraftForm';
import { createDraftStorage, DRAFT_STORAGE_KEY, type KeyValueStore } from '../../src/draft/storage';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function renderForm(store = memoryStore()) {
  const view = render(<DraftForm storage={createDraftStorage(store)} />);
  return { store, ...view };
}

const type = (label: string | RegExp, value: string, container: HTMLElement = document.body) =>
  fireEvent.change(within(container).getByLabelText(label), { target: { value } });

describe('DraftForm', () => {
  it('lets a guest draft without any account or contact field', () => {
    renderForm();

    expect(screen.getByText(/don’t need an account until you send it/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/phone|contact|email/i)).not.toBeInTheDocument();
  });

  it('shows the product location as Douala', () => {
    renderForm();

    expect(screen.getByText('Douala')).toBeInTheDocument();
  });

  it('flags every missing structured field when the buyer checks the draft', () => {
    // Verifies: REQ-F-requirements-first-class/AC-req-structured
    renderForm();
    const check = screen.getByRole('listitem', { name: 'Check 1' });
    fireEvent.click(within(check).getByLabelText('Photo'));

    fireEvent.click(screen.getByRole('button', { name: 'Check my draft' }));

    expect(screen.getByRole('alert')).toHaveTextContent('5 thing(s) to fix');
    expect(within(check).getByLabelText('What should be checked?')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(within(check).getByText('Choose at least one kind of evidence.')).toBeInTheDocument();
  });

  it('confirms a complete draft', () => {
    // Verifies: REQ-F-requirements-first-class/AC-req-structured
    renderForm();
    type('What is the product?', 'Samsung A54, 128GB, black');
    const check = screen.getByRole('listitem', { name: 'Check 1' });
    type('What should be checked?', 'Screen has no cracks', check);
    type('What do you expect the verifier to see?', 'Glass intact', check);
    type('How should it be checked?', 'Visual inspection', check);

    fireEvent.click(screen.getByRole('button', { name: 'Check my draft' }));

    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Your draft is complete');
  });

  it('adds, reorders and removes checks', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: '+ Add a check' }));
    type(
      'What should be checked?',
      'Battery holds charge',
      screen.getByRole('listitem', { name: 'Check 2' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move check 2 up' }));
    expect(
      within(screen.getByRole('listitem', { name: 'Check 1' })).getByLabelText(
        'What should be checked?',
      ),
    ).toHaveValue('Battery holds charge');

    fireEvent.click(screen.getByRole('button', { name: 'Remove check 2' }));
    expect(screen.queryByRole('listitem', { name: 'Check 2' })).not.toBeInTheDocument();
  });

  it('keeps the draft on the device across visits', () => {
    const store = memoryStore();
    const first = renderForm(store);
    type('What is the product?', 'Rice cooker, 5L');
    first.unmount();

    renderForm(store);

    expect(screen.getByLabelText('What is the product?')).toHaveValue('Rice cooker, 5L');
    expect(store.data.get(DRAFT_STORAGE_KEY)).toContain('Rice cooker, 5L');
  });

  it('discards the draft only after a second tap', () => {
    const store = memoryStore();
    renderForm(store);
    type('What is the product?', 'Laptop');

    fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }));
    expect(screen.getByLabelText('What is the product?')).toHaveValue('Laptop');

    fireEvent.click(screen.getByRole('button', { name: 'Tap again to discard' }));
    expect(screen.getByLabelText('What is the product?')).toHaveValue('');
  });

  it('nudges toward 5–10 checks', () => {
    renderForm();

    expect(screen.getByText(/Most requests list 5–10 checks\. You have 1\./)).toBeInTheDocument();
  });

  it('describes checks as observations, never as guarantees or certification', () => {
    renderForm();

    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/certif|we guarantee|guaranteed/i);
    expect(text).toMatch(/don’t guarantee the product/);
  });
});
