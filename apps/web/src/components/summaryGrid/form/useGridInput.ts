import { useRef, useState } from 'react';
import type { ChangeEvent, FocusEvent, KeyboardEvent, MouseEvent, MutableRefObject } from 'react';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';

const NUMBER_MIN = 1;
const NUMBER_MAX = 50;
const STAR_MIN = 1;
const STAR_MAX = 12;

const EMPTY_NUMBERS = ['', '', '', '', ''];
const EMPTY_STARS = ['', ''];

const onlyDigits = (value: string): string => value.replace(/\D/g, '').slice(0, 2);

export type FieldValidity = 'empty' | 'valid' | 'invalid';

interface EditingField {
  kind: 'number' | 'star';
  index: number;
  originalValue: string;
  value: string;
  changed: boolean;
}

const withDraft = (values: string[], kind: EditingField['kind'], editing: EditingField | null): string[] =>
  editing?.kind === kind ? values.map((value, index) => index === editing.index ? editing.value : value) : values;

// A value repeated at an earlier index makes this (later) field invalid
// too, even if it's otherwise in range - a Grid needs 5 distinct numbers
// and 2 distinct stars, so only the *first* occurrence of a value can be
// valid.
const fieldValidity = (values: string[], index: number, min: number, max: number): FieldValidity => {
  const value = values[index];
  if (value === '') return 'empty';
  if (values.slice(0, index).includes(value)) return 'invalid';
  const parsed = Number(value);
  return parsed >= min && parsed <= max ? 'valid' : 'invalid';
};

export interface UseGridInputParams {
  onSubmit: (grid: Grid) => void;
  initialGrid?: Grid | null;
}

export interface UseGridInputResult {
  numberInputs: string[];
  starInputs: string[];
  numberValidities: FieldValidity[];
  starValidities: FieldValidity[];
  fadedNumberIndex: number | null;
  fadedStarIndex: number | null;
  error: string | null;
  numberFieldRefs: MutableRefObject<(HTMLInputElement | null)[]>;
  starFieldRefs: MutableRefObject<(HTMLInputElement | null)[]>;
  submitButtonRef: MutableRefObject<HTMLButtonElement | null>;
  handleNumberChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => void;
  handleNumberFocus: (index: number) => (event: FocusEvent<HTMLInputElement>) => void;
  handleNumberBlur: (index: number) => () => void;
  handleNumberClick: (index: number) => (event: MouseEvent<HTMLInputElement>) => void;
  handleNumberKeyDown: (index: number) => (event: KeyboardEvent<HTMLInputElement>) => void;
  handleStarChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => void;
  handleStarFocus: (index: number) => (event: FocusEvent<HTMLInputElement>) => void;
  handleStarBlur: (index: number) => () => void;
  handleStarClick: (index: number) => (event: MouseEvent<HTMLInputElement>) => void;
  handleStarKeyDown: (index: number) => (event: KeyboardEvent<HTMLInputElement>) => void;
  handleSubmit: () => void;
  /** Puts initialGrid back in the fields, or empties them without one. */
  handleRevert: () => void;
  handleFormKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

export const useGridInput = ({ onSubmit, initialGrid = null }: UseGridInputParams): UseGridInputResult => {
  const [numberValues, setNumberValues] = useState<string[]>(
    initialGrid ? initialGrid.numbers.map(String) : EMPTY_NUMBERS,
  );
  const [starValues, setStarValues] = useState<string[]>(
    initialGrid ? initialGrid.stars.map(String) : EMPTY_STARS,
  );
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditingState] = useState<EditingField | null>(null);
  const editingRef = useRef<EditingField | null>(null);

  const setEditing = (next: EditingField | null) => {
    // Blur may run during the same event as auto-advance, before React renders.
    editingRef.current = next;
    setEditingState(next);
  };
  const commitEditing = () => {
    const draft = editingRef.current;
    if (!draft) return;
    if (draft.changed) {
      const setValues = draft.kind === 'number' ? setNumberValues : setStarValues;
      setValues((previous) => previous.map((value, index) => index === draft.index ? draft.value : value));
    }
    setEditing(null);
  };

  const numberFieldRefs = useRef<(HTMLInputElement | null)[]>([]);
  const starFieldRefs = useRef<(HTMLInputElement | null)[]>([]);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);

  const handleSubmit = () => {
    // Enter submits while the input still has focus; include its latest draft.
    const numbers = withDraft(numberValues, 'number', editingRef.current).map(Number);
    const stars = withDraft(starValues, 'star', editingRef.current).map(Number);
    commitEditing();

    if ([...numbers, ...stars].some((n) => Number.isNaN(n))) {
      setError('Merci de remplir les 5 numéros et les 2 étoiles.');
      return;
    }

    try {
      const grid = parseGrid({ numbers, stars });
      setError(null);
      onSubmit(grid);
    } catch {
      setError('Grille invalide : 5 numéros distincts entre 1 et 50, 2 étoiles distinctes entre 1 et 12.');
    }
  };

  const handleRevert = () => {
    setEditing(null);
    setError(null);
    setNumberValues(initialGrid ? initialGrid.numbers.map(String) : EMPTY_NUMBERS);
    setStarValues(initialGrid ? initialGrid.stars.map(String) : EMPTY_STARS);
  };

  // Lottery-ball-style entry: plain digit typing, auto-advance once a field
  // is full, backspace on an empty field jumps back - avoids the classic
  // type="number" pitfalls (spinner arrows, scroll-wheel changes value).
  const createDigitFieldHandlers = (
    kind: EditingField['kind'],
    values: string[],
    refs: (HTMLInputElement | null)[],
    nextFieldRef: HTMLElement | null,
  ) => ({
    onFocus: (index: number) => (event: FocusEvent<HTMLInputElement>) => {
      commitEditing();
      setEditing({ kind, index, originalValue: values[index], value: values[index], changed: false });
      event.currentTarget.select();
    },
    onClick: (index: number) => (event: MouseEvent<HTMLInputElement>) => {
      const draft = editingRef.current;
      // A mouse click can collapse the selection made by the focus event.
      if (draft?.kind === kind && draft.index === index && !draft.changed) {
        event.preventDefault();
        event.currentTarget.select();
      }
    },
    onBlur: (index: number) => () => {
      if (editingRef.current?.kind === kind && editingRef.current.index === index) commitEditing();
    },
    onChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => {
      const digits = onlyDigits(event.target.value);
      const draft = editingRef.current;
      const originalValue = draft?.kind === kind && draft.index === index ? draft.originalValue : values[index];
      setEditing({ kind, index, originalValue, value: digits, changed: true });
      setError(null);
      if (digits.length === 2) {
        (refs[index + 1] ?? nextFieldRef)?.focus();
      }
    },
    onKeyDown: (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setEditing(null);
        setError(null);
        event.currentTarget.blur();
        return;
      }
      const draft = editingRef.current;
      if (draft?.kind === kind && draft.index === index && !draft.changed && /^\d$/.test(event.key)) {
        event.currentTarget.select();
      }
      const value = draft?.kind === kind && draft.index === index ? draft.value : values[index];
      if (event.key === 'Backspace' && value === '' && index > 0) {
        refs[index - 1]?.focus();
      }
    },
  });

  const numberHandlers = createDigitFieldHandlers(
    'number',
    numberValues,
    numberFieldRefs.current,
    starFieldRefs.current[0] ?? null,
  );
  const starHandlers = createDigitFieldHandlers(
    'star',
    starValues,
    starFieldRefs.current,
    submitButtonRef.current,
  );

  const handleFormKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleSubmit();
    }
  };

  return {
    numberInputs: withDraft(numberValues, 'number', editing),
    starInputs: withDraft(starValues, 'star', editing),
    numberValidities: numberValues.map((_, index) => fieldValidity(numberValues, index, NUMBER_MIN, NUMBER_MAX)),
    starValidities: starValues.map((_, index) => fieldValidity(starValues, index, STAR_MIN, STAR_MAX)),
    fadedNumberIndex: editing?.kind === 'number' && !editing.changed && editing.originalValue !== '' ? editing.index : null,
    fadedStarIndex: editing?.kind === 'star' && !editing.changed && editing.originalValue !== '' ? editing.index : null,
    error,
    numberFieldRefs,
    starFieldRefs,
    submitButtonRef,
    handleNumberChange: numberHandlers.onChange,
    handleNumberFocus: numberHandlers.onFocus,
    handleNumberBlur: numberHandlers.onBlur,
    handleNumberClick: numberHandlers.onClick,
    handleNumberKeyDown: numberHandlers.onKeyDown,
    handleStarChange: starHandlers.onChange,
    handleStarFocus: starHandlers.onFocus,
    handleStarBlur: starHandlers.onBlur,
    handleStarClick: starHandlers.onClick,
    handleStarKeyDown: starHandlers.onKeyDown,
    handleSubmit,
    handleRevert,
    handleFormKeyDown,
  };
};
