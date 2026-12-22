"use client";

import React, { useMemo } from "react";
import { Button, Card, Table, Text } from "@chakra-ui/react";
import useAPI from "@/lib/wca/useAPI";
import Loading from "@/components/ui/loading";
import { toaster } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/useI18n";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { getCollator } from "@/lib/i18n/collation";

export default function ScoretakerManager({
  competitionId,
}: {
  competitionId: string;
}) {
  const api = useAPI();
  const { t } = useT();
  const collator = getCollator(useLocale());

  const { data: registrations, isFetching } = api.useQuery(
    "get",
    "/v1/competitions/{competitionId}/registrations",
    { params: { path: { competitionId } } },
  );

  const { data: scoretakers, refetch } = api.useQuery(
    "get",
    "/v1/competitions/{competitionId}/scoretakers",
    { params: { path: { competitionId } } },
  );

  const scoretakerIds = useMemo(
    () => new Set((scoretakers ?? []).map((s) => s.user_id)),
    [scoretakers],
  );

  const onError = () =>
    toaster.create({ description: "Something went wrong", type: "error" });

  const { mutate: add, isPending: isAdding } = api.useMutation(
    "post",
    "/v1/competitions/{competitionId}/scoretakers",
    { onSuccess: () => refetch(), onError },
  );

  const { mutate: remove, isPending: isRemoving } = api.useMutation(
    "delete",
    "/v1/competitions/{competitionId}/scoretakers/{id}",
    { onSuccess: () => refetch(), onError },
  );

  if (isFetching) {
    return <Loading />;
  }

  if (!registrations) {
    return (
      <Text>{t("competitions.live.admin.scoretakers.no_registrations")}</Text>
    );
  }

  const pending = isAdding || isRemoving;

  return (
    <Card.Root>
      <Card.Body>
        <Card.Title>
          {t("competitions.live.admin.scoretakers.title")}
        </Card.Title>
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>
                {t("results.table_elements.name")}
              </Table.ColumnHeader>
              <Table.ColumnHeader />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {registrations
              .toSorted((a, b) => collator.compare(a.user.name, b.user.name))
              .map((registration) => {
                const isScoretaker = scoretakerIds.has(registration.user.id);
                return (
                  <Table.Row key={registration.id}>
                    <Table.Cell>{registration.user.name}</Table.Cell>
                    <Table.Cell textAlign="end">
                      {isScoretaker ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={pending}
                          onClick={() =>
                            remove({
                              params: {
                                path: {
                                  competitionId,
                                  id: registration.user.id,
                                },
                              },
                            })
                          }
                        >
                          {t("competitions.live.admin.scoretakers.remove")}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            add({
                              params: { path: { competitionId } },
                              body: { user_id: registration.user.id },
                            })
                          }
                        >
                          {t("competitions.live.admin.scoretakers.add")}
                        </Button>
                      )}
                    </Table.Cell>
                  </Table.Row>
                );
              })}
          </Table.Body>
        </Table.Root>
      </Card.Body>
    </Card.Root>
  );
}
