"use client";

import { useResultsAdmin } from "@/providers/LiveResultAdminProvider";
import useAPI from "@/lib/wca/useAPI";
import {
  Alert,
  Button,
  CloseButton,
  Combobox,
  createListCollection,
  Dialog,
  Portal,
  Text,
  VStack,
} from "@chakra-ui/react";
import { LiveCompetitor } from "@/types/live";
import React, { useMemo, useState } from "react";
import { useT } from "@/lib/i18n/useI18n";
import Loading from "@/components/ui/loading";
import { RegistrationData } from "@/types/registrations";
import { hasNotPassedOrNull } from "@/lib/wca/dates";
import { normalizeForSearch } from "@/lib/live/normalizeForSearch";
import _ from "lodash";

export default function AddPersonModal({
  competitionId,
  competitors,
  roundId,
  roundClosed,
}: {
  competitionId: string;
  roundId: string;
  competitors: Map<number, LiveCompetitor>;
  roundClosed: boolean;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [selectedCompetitor, setSelectedCompetitor] = useState<number>();
  const { addCompetitorToRound, isPending } = useResultsAdmin();

  return (
    <Dialog.Root lazyMount open={open} onOpenChange={(e) => setOpen(e.open)}>
      <Dialog.Trigger asChild>
        <Button variant="outline" colorPalette="green" size="sm">
          {t("competitions.live.admin.add_competitor.title")}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>
                {t("competitions.live.admin.add_competitor.title")}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {roundClosed && (
                <Alert.Root status="warning" mb="4">
                  <Alert.Indicator />
                  <Alert.Content>
                    {t(
                      "competitions.live.admin.add_competitor.locked_round_warning",
                    )}
                  </Alert.Content>
                </Alert.Root>
              )}
              <AddPerson
                competitionId={competitionId}
                competitors={competitors}
                close={() => setOpen(false)}
                setSelectedCompetitor={setSelectedCompetitor}
                roundId={roundId}
              />
            </Dialog.Body>
            <Dialog.Footer>
              <Button
                disabled={!selectedCompetitor || isPending}
                onClick={() =>
                  addCompetitorToRound(selectedCompetitor!).then(() =>
                    setOpen(false),
                  )
                }
              >
                {t("competitions.live.admin.add_competitor.single_round")}
              </Button>
              <Dialog.ActionTrigger asChild>
                <Button variant="outline">
                  {t("competitions.live.admin.quit.cancel")}
                </Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

function AddPerson({
  competitionId,
  competitors,
  roundId,
  setSelectedCompetitor,
}: {
  competitionId: string;
  roundId: string;
  competitors: Map<number, LiveCompetitor>;
  close: () => void;
  setSelectedCompetitor: (registrationId: number) => void;
}) {
  const { t } = useT();

  const api = useAPI();
  const { data: registrationsQuery, isFetching } = api.useQuery(
    "get",
    "/v1/competitions/{competitionId}/live/rounds/{roundId}/addable_competitors",
    { params: { path: { competitionId, roundId } } },
  );

  const { data: competitionInfo, isFetching: isFetchingCompetitionInfo } =
    api.useQuery("get", "/v1/competitions/{competitionId}", {
      params: { path: { competitionId } },
    });

  if (isFetching || isFetchingCompetitionInfo) return <Loading />;
  if (!registrationsQuery || !competitionInfo)
    return <Text>{t("competitions.registration_v2.errors.-1001")}</Text>;

  const { registrations, colinked_status } = registrationsQuery;

  return (
    <AddPersonCombobox
      coLinkedStatus={colinked_status}
      registrations={registrations.filter((r) => !competitors.has(r.id))}
      setSelectedCompetitor={setSelectedCompetitor}
      eventEditsAllowed={hasNotPassedOrNull(
        competitionInfo.registration_info.event_change_deadline,
      )}
      eventId={roundId.split("-r")[0]}
    />
  );
}

function AddPersonCombobox({
  registrations,
  setSelectedCompetitor,
  coLinkedStatus,
  eventEditsAllowed,
  eventId,
}: {
  setSelectedCompetitor: (registrationId: number) => void;
  registrations: RegistrationData[];
  coLinkedStatus: string[];
  eventEditsAllowed: boolean;
  eventId: string;
}) {
  const { t } = useT();

  const [filterText, setFilterText] = useState("");
  const [selected, setSelected] = useState<RegistrationData>();

  // Derived from `registrations` (instead of useListCollection's mount-time
  // snapshot) so the list stays correct when the dialog is reopened after
  // competitors were added or quit (the dialog stays mounted via lazyMount).
  const collection = useMemo(() => {
    const items = registrations
      .toSorted((a, b) => a.registrant_id - b.registrant_id)
      .filter(
        (competitor) =>
          !filterText ||
          normalizeForSearch(competitor.user.name).includes(
            normalizeForSearch(filterText),
          ) ||
          parseInt(filterText, 10) === competitor.registrant_id,
      );

    return createListCollection({
      items,
      itemToValue: (competitor) => competitor.id.toString(),
      itemToString: (competitor) => competitor.user.name,
    });
  }, [registrations, filterText]);

  const isDualRound = coLinkedStatus.length > 0;

  const [competitorsRegisteredForEvent, competitorsNotRegisteredForEvent] =
    _.partition(collection.items, (competitor) =>
      competitor.competing.event_ids.includes(eventId),
    );

  const itemGroups = [
    {
      key: "registered_for_event",
      label: t("competitions.live.admin.add_competitor.registered_for_event"),
      items: competitorsRegisteredForEvent,
    },
    {
      key: "not_registered_for_event",
      label: t(
        "competitions.live.admin.add_competitor.not_registered_for_event",
      ),
      items: competitorsNotRegisteredForEvent,
    },
  ].filter((group) => group.items.length > 0);

  return (
    <VStack>
      <Text>
        {t(
          `competitions.live.admin.add_competitor.${isDualRound ? "multiple_rounds" : "single_round"}`,
          {
            count: coLinkedStatus.filter((s) => ["open", "locked"].includes(s))
              .length,
          },
        )}
      </Text>
      <Combobox.Root
        collection={collection}
        inputBehavior="autohighlight"
        onInputValueChange={(e) => setFilterText(e.inputValue)}
        onValueChange={(e) => {
          const registrationId = parseInt(e.value[0], 10);
          setSelectedCompetitor(registrationId);
          setSelected(registrations.find((r) => r.id === registrationId));
        }}
      >
        <Combobox.Control>
          <Combobox.Input
            placeholder={t("competitions.live.admin.type_to_search")}
          />
          <Combobox.IndicatorGroup>
            <Combobox.ClearTrigger />
            <Combobox.Trigger />
          </Combobox.IndicatorGroup>
        </Combobox.Control>
        {/* No Portal: render inside Dialog.Content so option clicks don't
            retarget to the table rows behind the modal. */}
        <Combobox.Positioner>
          <Combobox.Content>
            <Combobox.Empty>
              {t("competitions.live.admin.add_competitor.all_added")}
            </Combobox.Empty>
            {itemGroups.map((group) => (
              <Combobox.ItemGroup key={group.key}>
                <Combobox.ItemGroupLabel>{group.label}</Combobox.ItemGroupLabel>
                {group.items.map((item) => (
                  <Combobox.Item item={item} key={item.id}>
                    {`${item.user.name} (${item.registrant_id})`}
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
              </Combobox.ItemGroup>
            ))}
          </Combobox.Content>
        </Combobox.Positioner>
      </Combobox.Root>
      {!eventEditsAllowed &&
        selected &&
        !selected.competing.event_ids.includes(eventId) && (
          <Alert.Root status="warning">
            <Alert.Indicator />
            <Alert.Content>
              {t("competitions.live.admin.add_competitor.event_edit_warning")}
            </Alert.Content>
          </Alert.Root>
        )}
    </VStack>
  );
}
