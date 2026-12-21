"use client";
import {
  Button,
  Checkbox,
  Combobox,
  createListCollection,
  Heading,
  HStack,
  Kbd,
  Portal,
  VStack,
  Text,
  Stat,
  StatGroup,
} from "@chakra-ui/react";
import AttemptResultField from "@/app/(wca)/[locale]/(content-pages)/dashboard/AttemptResultField";
import _ from "lodash";
import { useResultsAdmin } from "@/providers/LiveResultAdminProvider";
import { useLiveResults } from "@/providers/LiveResultProvider";
import { LiveCompetitor } from "@/types/live";
import {
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import { attemptResultsWarning, meetsCutoff } from "@/lib/live/attempt-result";
import { normalizeForSearch } from "@/lib/live/normalizeForSearch";
import { average, best } from "@/lib/wca/results/attempts";
import { formatAttemptResult, SKIPPED_VALUE } from "@/lib/wca/wcif/attempts";
import { useT } from "@/lib/i18n/useI18n";
import { useConfirm } from "@/providers/ConfirmProvider";
import { useRoundInfo } from "@/providers/RoundInfoProvider";
import { parseActivityCode } from "@/lib/wca/wcif/rounds";
import formats from "@/lib/wca/data/formats";
import { FocusScope, useFocusManager } from "@react-aria/focus";

interface AttemptsFormProps {
  header?: string;
  headerAction?: ReactNode;
  autoFocus?: boolean;
  allowsBatchMode?: boolean;
}

const toCompetitorString = (competitor: LiveCompetitor) =>
  `(${competitor.registrant_id}) ${competitor.name}`;

export default function AttemptsForm({
  header,
  headerAction,
  autoFocus = false,
  allowsBatchMode = true,
}: AttemptsFormProps) {
  const { t } = useT();

  const round = useRoundInfo();
  const { id, format: formatId, cutoff } = round;
  const shouldAutoFocus =
    autoFocus &&
    round.state === "open" &&
    round.completed_competitors < round.total_competitors;
  const { eventId } = parseActivityCode(id);
  const format = formats.byId[formatId];
  const solveCount = format.expected_solve_count;

  const {
    handleRegistrationIdChange,
    handleSubmit,
    attempts,
    hasChanges,
    handleAttemptChange,
    registrationId,
    isPending,
    batchMode,
    setBatchMode,
    batchCount,
    submitBatch,
  } = useResultsAdmin();

  const confirm = useConfirm();

  const { competitors } = useLiveResults();

  const inputRef = useRef<HTMLInputElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const attemptFieldsRef = useRef<AttemptFieldsNavHandle>(null);

  const [filterText, setFilterText] = useState("");

  // Derived from `competitors` (instead of useListCollection's mount-time
  // snapshot) so websocket updates like quits are reflected in the dropdown.
  const collection = useMemo(() => {
    const items = Array.from(competitors.values())
      .toSorted((a, b) => a.registrant_id - b.registrant_id)
      .filter(
        (competitor) =>
          !filterText ||
          normalizeForSearch(toCompetitorString(competitor)).includes(
            normalizeForSearch(filterText),
          ) ||
          parseInt(filterText, 10) === competitor.registrant_id,
      );

    return createListCollection({
      items,
      itemToValue: (competitor) => competitor.id.toString(),
      itemToString: toCompetitorString,
    });
  }, [competitors, filterText]);

  const selectedCompetitor = registrationId
    ? competitors.get(registrationId)
    : undefined;
  const inputDisplayValue = selectedCompetitor
    ? toCompetitorString(selectedCompetitor)
    : "";

  const confirmSubmission = useCallback(() => {
    const submissionWarning = attemptResultsWarning(attempts, eventId, t);
    const refocusInput = () => inputRef.current?.focus();

    if (submissionWarning) {
      confirm({
        content: <Text>{submissionWarning}</Text>,
        confirmButton: "Submit",
      }).then(() => handleSubmit(refocusInput));
    } else {
      handleSubmit(refocusInput);
    }
  }, [attempts, eventId, t, handleSubmit, confirm]);

  const batchConfirmation = useCallback(
    (e: Checkbox.CheckedChangeDetails) => {
      if (e.checked) {
        setBatchMode(true);
      } else {
        confirm({
          content: (
            <Text>{t("competitions.live.admin.exit_batch_mode_confirm")}</Text>
          ),
          confirmButton: "Confirm",
        }).then(() => setBatchMode(false));
      }
    },
    [confirm, setBatchMode, t],
  );

  const hasMetCutoff = meetsCutoff(attempts, cutoff);

  const bestResult = best(attempts);
  // `average` only supports Mo3/Ao5-shaped attempt counts and throws otherwise.
  const averageResult =
    attempts.length === 3 || attempts.length === 5
      ? average(attempts, eventId)
      : SKIPPED_VALUE;

  const submitOnCtrlEnter = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;

    e.preventDefault();
    // Attempts are only committed on blur. Clicking the button after the flushed
    // re-render submits with the fresh attempts and respects its disabled state.
    flushSync(() => (e.target as HTMLElement).blur());
    submitButtonRef.current?.click();
  };

  return (
    <form onSubmit={(e) => e.preventDefault()} onKeyDown={submitOnCtrlEnter}>
      <VStack align="left">
        <Combobox.Root
          collection={collection}
          onInputValueChange={(e) => setFilterText(e.inputValue)}
          inputValue={inputDisplayValue}
          onValueChange={(e) => {
            if (e.value.length > 0) {
              handleRegistrationIdChange(parseInt(e.value[0], 10));
              setTimeout(() => attemptFieldsRef.current?.focusFirst());
            } else {
              handleRegistrationIdChange(undefined);
            }
          }}
          value={registrationId ? [registrationId.toString()] : []}
          inputBehavior="autohighlight"
        >
          <HStack>
            <Combobox.Label>
              {header && <Heading size="2xl">{header}</Heading>}
            </Combobox.Label>
            {headerAction}
          </HStack>
          <Combobox.Control>
            <Combobox.Context>
              {(api) => (
                <Combobox.Input
                  ref={inputRef}
                  autoFocus={shouldAutoFocus}
                  onFocus={(e) => e.currentTarget.select()}
                  placeholder={t("competitions.live.admin.type_to_search")}
                  onKeyDown={(e) => {
                    // Backspace at the end of the field clears the whole name,
                    // so double-checking can move on to the next competitor.
                    const input = e.currentTarget;
                    const atEnd =
                      input.selectionStart === input.value.length &&
                      input.selectionEnd === input.value.length;

                    if (
                      e.key === "Backspace" &&
                      atEnd &&
                      api.hasSelectedItems
                    ) {
                      e.preventDefault();
                      api.clearValue();
                    }
                  }}
                />
              )}
            </Combobox.Context>
            <Combobox.IndicatorGroup>
              <Combobox.ClearTrigger />
              <Combobox.Trigger />
            </Combobox.IndicatorGroup>
          </Combobox.Control>
          <Portal>
            <Combobox.Positioner>
              <Combobox.Content>
                <Combobox.Empty>
                  {t("search_results.index.not_found.generic")}
                </Combobox.Empty>
                {collection.items.map((item) => (
                  <Combobox.Item item={item} key={item.id}>
                    {toCompetitorString(item)}
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
              </Combobox.Content>
            </Combobox.Positioner>
          </Portal>
        </Combobox.Root>
        <FocusScope>
          <AttemptFieldsNav
            ref={attemptFieldsRef}
            onFocusCompetitor={() => inputRef.current?.focus()}
          >
            {_.times(solveCount).map((index) => (
              <AttemptResultField
                eventId={eventId}
                key={index}
                value={attempts[index]}
                onChange={(value) => handleAttemptChange(index, value)}
                resultType="single"
                placeholder={t("attempts.attempt_name", { number: index + 1 })}
                disabled={!hasMetCutoff && index >= cutoff!.numberOfAttempts}
              />
            ))}
          </AttemptFieldsNav>
          <Button
            ref={submitButtonRef}
            onClick={confirmSubmission}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") {
                e.preventDefault();
                attemptFieldsRef.current?.focusPrevious(e.currentTarget);
              }
            }}
            disabled={isPending || !hasChanges}
          >
            {batchMode
              ? t("competitions.live.admin.add_to_batch")
              : t("competitions.live.admin.submit_results")}
            <HStack gap="1" hideBelow="md">
              <Kbd>{t("competitions.live.admin.keys.ctrl")}</Kbd>+
              <Kbd>{t("competitions.live.admin.keys.enter")}</Kbd>
            </HStack>
          </Button>
          {batchMode && (
            <Button
              onClick={submitBatch}
              disabled={isPending || batchCount === 0}
            >
              {t("competitions.live.admin.submit_batch", { count: batchCount })}
            </Button>
          )}
        </FocusScope>
        {selectedCompetitor && bestResult !== SKIPPED_VALUE && (
          <StatGroup justifyContent="space-between">
            <Stat.Root flex="0" alignItems="flex-start">
              <Stat.Label>{t("common.best")}</Stat.Label>
              <Stat.ValueText>
                {formatAttemptResult(bestResult, eventId)}
              </Stat.ValueText>
            </Stat.Root>
            {averageResult !== SKIPPED_VALUE && (
              <Stat.Root flex="0" alignItems="flex-end">
                <Stat.Label>{t("common.average")}</Stat.Label>
                <Stat.ValueText>
                  {formatAttemptResult(averageResult, eventId)}
                </Stat.ValueText>
              </Stat.Root>
            )}
          </StatGroup>
        )}
        {allowsBatchMode && (
          <Checkbox.Root
            checked={batchMode}
            onCheckedChange={batchConfirmation}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>
              {t("competitions.live.admin.batch_mode")}
            </Checkbox.Label>
          </Checkbox.Root>
        )}
      </VStack>
    </form>
  );
}

interface AttemptFieldsNavHandle {
  focusFirst: () => void;
  focusPrevious: (from: HTMLElement) => void;
}

interface AttemptFieldsNavProps {
  children: ReactNode;
  onFocusCompetitor: () => void;
  ref?: Ref<AttemptFieldsNavHandle>;
}

function AttemptFieldsNav({
  children,
  onFocusCompetitor,
  ref,
}: AttemptFieldsNavProps) {
  const focusManager = useFocusManager();

  useImperativeHandle(
    ref,
    () => ({
      focusFirst: () => focusManager?.focusFirst(),
      focusPrevious: (from) => focusManager?.focusPrevious({ from }),
    }),
    [focusManager],
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) return;

    if (e.key === " ") {
      e.preventDefault();
      onFocusCompetitor();
      return;
    }

    if (
      e.key === "Enter" ||
      e.key === "ArrowDown" ||
      e.code === "NumpadAdd" ||
      (e.key === "Tab" && !e.shiftKey)
    ) {
      e.preventDefault();
      const from = e.target as HTMLElement;
      // blur() can trigger onBlur handlers that update React state (e.g. saving the attempt).
      // flushSync ensures those updates are committed to the DOM before focusNext runs,
      // so the focus manager doesn't traverse a stale element tree.
      flushSync(() => from.blur());
      focusManager?.focusNext({ wrap: false, from });
      return;
    }

    if (
      e.key === "ArrowUp" ||
      e.code === "NumpadSubtract" ||
      (e.key === "Tab" && e.shiftKey)
    ) {
      e.preventDefault();
      const from = e.target as HTMLElement;
      flushSync(() => from.blur());
      // Moving back from the first attempt lands on the competitor field.
      const didFocusPrevious = focusManager?.focusPrevious({
        wrap: false,
        from,
      });

      if (!didFocusPrevious) {
        onFocusCompetitor();
      }
    }
  };

  return (
    <VStack align="left" onKeyDown={handleKeyDown}>
      {children}
    </VStack>
  );
}
