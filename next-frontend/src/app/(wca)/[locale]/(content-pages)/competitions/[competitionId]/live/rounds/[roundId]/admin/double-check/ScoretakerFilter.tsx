"use client";

import { createListCollection, Portal, Select } from "@chakra-ui/react";
import { useRouter } from "next/navigation";
import { route } from "nextjs-routes";
import { useT } from "@/lib/i18n/useI18n";
import { components } from "@/types/openapi";

type Scoretaker = components["schemas"]["Scoretaker"];

export default function ScoretakerFilter({
  competitionId,
  roundId,
  scoretakers,
  selectedUserId,
}: {
  competitionId: string;
  roundId: string;
  scoretakers: Scoretaker[];
  selectedUserId?: string;
}) {
  const { t } = useT();
  const router = useRouter();

  const collection = createListCollection({
    items: scoretakers,
    itemToString: (scoretaker) => scoretaker.name,
    itemToValue: (scoretaker) => scoretaker.user_id.toString(),
  });

  const selectScoretaker = (details: Select.ValueChangeDetails) => {
    const [userId] = details.value;

    router.replace(
      route({
        pathname:
          "/competitions/[competitionId]/live/rounds/[roundId]/admin/double-check",
        query: userId
          ? { competitionId, roundId, user_id: userId }
          : { competitionId, roundId },
      }),
    );
  };

  return (
    <Select.Root
      collection={collection}
      value={selectedUserId ? [selectedUserId] : []}
      onValueChange={selectScoretaker}
    >
      <Select.HiddenSelect />
      <Select.Label>
        {t("competitions.live.admin.double_check_scoretaker_filter")}
      </Select.Label>
      <Select.Control>
        <Select.Trigger>
          <Select.ValueText
            placeholder={t(
              "competitions.live.admin.double_check_all_scoretakers",
            )}
          />
        </Select.Trigger>
        <Select.IndicatorGroup>
          <Select.ClearTrigger />
          <Select.Indicator />
        </Select.IndicatorGroup>
      </Select.Control>
      <Portal>
        <Select.Positioner>
          <Select.Content>
            {collection.items.map((scoretaker) => (
              <Select.Item item={scoretaker} key={scoretaker.user_id}>
                {scoretaker.name}
                <Select.ItemIndicator />
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Positioner>
      </Portal>
    </Select.Root>
  );
}
