"use client";

import {
  Field,
  Fieldset,
  GridItem,
  Group,
  Input,
  SimpleGrid,
  useControllableState,
} from "@chakra-ui/react";
import useInputMask, {
  KeyShortcut,
  useDraftState,
  useKeyShortcutHandler,
} from "@/lib/hooks/useInputMask";
import _ from "lodash";
import {
  DNF_VALUE,
  DNS_VALUE,
  centisecondsToClockFormat,
  MultiBldResult,
  decodeMbldResult,
  SKIPPED_VALUE,
  encodeMbldResult,
} from "@/lib/wca/wcif/attempts";
import type { ChangeEvent, KeyboardEvent } from "react";
import type { EventId } from "@/lib/wca/data/events";
import {
  autocompleteFmAttemptResult,
  autocompleteMbldDecodedValue,
  autocompleteTimeAttemptResult,
} from "@/lib/live/attempt-result";

export const DNF_KEYS = ["d", "D", "/", "#"];
export const DNS_KEYS = ["s", "S", "*"];

function stringToInt(numeric: string) {
  return _.toInteger(numeric.replace(/\D/g, "")) || SKIPPED_VALUE;
}

function inputToAttemptResult(input: string) {
  if (input === "") return SKIPPED_VALUE;
  if (input === "DNF") return DNF_VALUE;
  if (input === "DNS") return DNS_VALUE;

  const num = stringToInt(input);

  return (
    Math.floor(num / 1000000) * 360000 +
    Math.floor((num % 1000000) / 10000) * 6000 +
    Math.floor((num % 10000) / 100) * 100 +
    (num % 100)
  );
}

function attemptResultToInput(number: number) {
  if (number === SKIPPED_VALUE) return "";
  if (number === DNF_VALUE) return "DNF";
  if (number === DNS_VALUE) return "DNS";

  return centisecondsToClockFormat(number);
}

function inputToNumber(input: string): number {
  if (input === "") return SKIPPED_VALUE;
  if (input === "DNF") return DNF_VALUE;
  if (input === "DNS") return DNS_VALUE;

  return stringToInt(input);
}

function numberToInput(number: number) {
  if (number === SKIPPED_VALUE) return "";
  if (number === DNF_VALUE) return "DNF";
  if (number === DNS_VALUE) return "DNS";

  return number.toString();
}

function reformatTimeInput(input: string) {
  const number = stringToInt(input);
  if (number === SKIPPED_VALUE) return "";

  const str = `00000000${number.toString().slice(0, 8)}`;
  const [, hh, mm, ss, cc] = str.match(/(\d\d)(\d\d)(\d\d)(\d\d)$/)!;
  return `${hh}:${mm}:${ss}.${cc}`.replace(/^[0:]*(?!\.)/g, "");
}

function reformatNumberInput(input: string, maxClamp: number = Infinity) {
  const parsedNumber = stringToInt(input);
  if (parsedNumber === SKIPPED_VALUE) return "";

  return Math.min(parsedNumber, maxClamp).toString();
}

const resultShortcuts: KeyShortcut<string>[] = [
  { keyTriggers: DNF_KEYS, draftValue: "DNF" },
  { keyTriggers: DNS_KEYS, draftValue: "DNS" },
];

// Space moves the focus back to the Competitor Combobox
const SUPPRESS_SPACE = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === " ") e.preventDefault();
};

const TIME_SEPARATORS = [":", "."];

// The caret positions on either side of a separator insert digits at the same spot,
// so the caret only ever stops in front of a separator, never right behind it.
const skipTimeSeparators = (e: KeyboardEvent<HTMLInputElement>) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  const input = e.currentTarget;
  const caret = input.selectionStart;

  if (!step || e.shiftKey || caret === null || caret !== input.selectionEnd)
    return;

  const nextCaret = caret + step;
  const charBeforeNextCaret = input.value[nextCaret - 1];

  if (TIME_SEPARATORS.includes(charBeforeNextCaret)) {
    e.preventDefault();
    input.setSelectionRange(nextCaret + step, nextCaret + step);
  }
};

export interface AttemptResultProps {
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function TimeField({
  value,
  onChange,
  placeholder,
  disabled,
}: AttemptResultProps) {
  const { isValid, binding } = useInputMask({
    value,
    onChange,
    defaultValue: SKIPPED_VALUE,
    parse: inputToAttemptResult,
    format: attemptResultToInput,
    applyMask: reformatTimeInput,
    cleanup: autocompleteTimeAttemptResult,
    shortcuts: resultShortcuts,
  });

  return (
    <Field.Root invalid={!isValid}>
      <Input
        inputMode="tel"
        spellCheck={false}
        placeholder={placeholder}
        disabled={disabled}
        onKeyDown={(e) => {
          SUPPRESS_SPACE(e);
          skipTimeSeparators(e);
        }}
        {...binding}
      />
    </Field.Root>
  );
}

export function FmMovesField({
  value,
  onChange,
  resultType,
  placeholder,
}: {
  resultType: "single" | "average";
} & AttemptResultProps) {
  const isAverage = resultType === "average";

  const maskedValue = isAverage ? value / 100 : value;

  const onMaskedChange = (value: number) =>
    onChange(isAverage ? value * 100 : value);
  const maskedCleanup = (value: number) =>
    isAverage ? value : autocompleteFmAttemptResult(value);

  const { isValid, binding } = useInputMask({
    value: maskedValue,
    onChange: onMaskedChange,
    defaultValue: 0,
    parse: inputToNumber,
    format: numberToInput,
    applyMask: reformatNumberInput,
    cleanup: maskedCleanup,
    shortcuts: resultShortcuts,
  });

  return (
    <Field.Root invalid={!isValid}>
      <Input
        inputMode="tel"
        placeholder={placeholder}
        spellCheck={false}
        onKeyDown={SUPPRESS_SPACE}
        {...binding}
      />
    </Field.Root>
  );
}

export function MbldCubesField({ value, onChange }: AttemptResultProps) {
  const { isValid, binding } = useInputMask({
    value,
    onChange,
    defaultValue: 0,
    parse: inputToNumber,
    format: numberToInput,
    applyMask: (input) => reformatNumberInput(input, 99),
  });

  return (
    <Field.Root invalid={!isValid}>
      <Input
        inputMode="numeric"
        spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={SUPPRESS_SPACE}
        {...binding}
      />
    </Field.Root>
  );
}

export function MbldField({
  value,
  onChange,
  placeholder,
}: AttemptResultProps) {
  const [draft, setDraft] = useDraftState(value, decodeMbldResult);

  const handleChange = (payload: Partial<MultiBldResult>) => {
    const patchedResult = {
      ...draft,
      ...payload,
    };

    const updatedDecodedValue = autocompleteMbldDecodedValue(patchedResult);

    setDraft(updatedDecodedValue);
    const encodedResult = encodeMbldResult(updatedDecodedValue);

    if (encodedResult !== value) {
      onChange(encodedResult);
    }
  };

  const shortcutHandler = useKeyShortcutHandler(resultShortcuts);

  const captureShortcuts = (e: ChangeEvent<HTMLFieldSetElement>) => {
    const usedShortcut = shortcutHandler(e.nativeEvent);

    if (usedShortcut) {
      const shortcutTime = inputToAttemptResult(usedShortcut.draftValue);
      onChange(shortcutTime);

      e.stopPropagation();
      e.preventDefault();
    }
  };

  return (
    <Fieldset.Root onChangeCapture={captureShortcuts}>
      <Fieldset.Content>
        <SimpleGrid columns={16} asChild>
          <Group attached>
            <GridItem colSpan={3}>
              <MbldCubesField
                value={draft.solved}
                onChange={(solved) => handleChange({ solved })}
              />
            </GridItem>
            <GridItem colSpan={3}>
              <MbldCubesField
                value={draft.attempted}
                onChange={(attempted) => handleChange({ attempted })}
              />
            </GridItem>
            <GridItem colSpan={10}>
              <TimeField
                value={draft.timeCentiseconds!}
                onChange={(timeCentiseconds) =>
                  handleChange({ timeCentiseconds })
                }
                placeholder={placeholder}
              />
            </GridItem>
          </Group>
        </SimpleGrid>
      </Fieldset.Content>
    </Fieldset.Root>
  );
}

export interface AttemptResultFieldProps extends Partial<AttemptResultProps> {
  eventId: EventId;
  resultType: "single" | "average";
}

function AttemptResultField({
  value,
  onChange,
  eventId,
  resultType,
  placeholder,
  disabled,
}: AttemptResultFieldProps) {
  const [componentValue, setComponentValue] = useControllableState({
    value,
    onChange,
    defaultValue: SKIPPED_VALUE,
  });

  if (eventId === "333fm") {
    return (
      <FmMovesField
        value={componentValue}
        onChange={setComponentValue}
        resultType={resultType}
        placeholder={placeholder}
      />
    );
  }

  if (eventId === "333mbf" || eventId === "333mbo") {
    return (
      <MbldField
        value={componentValue}
        onChange={setComponentValue}
        placeholder={placeholder}
      />
    );
  }

  return (
    <TimeField
      value={componentValue}
      onChange={setComponentValue}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}

export default AttemptResultField;
