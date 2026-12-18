"use client";

import { type ComponentPropsWithoutRef, useState } from "react";
import { Alert, Box, Button, ButtonGroup, CloseButton } from "@chakra-ui/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import RailsLink from "@/components/RailsLink";
import { toaster } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/useI18n";
import useAPI from "@/lib/wca/useAPI";
import { SERVER_SEEDED_STALE_TIME } from "@/providers/WCAQueryClientProvider";
import type { components } from "@/types/openapi";

type ShouldClaimWcaId = components["schemas"]["ShouldClaimWcaId"];

export default function ClaimWcaIdAlert({
  initialShouldClaimWcaId,
  ...boxProps
}: ComponentPropsWithoutRef<typeof Box> & {
  initialShouldClaimWcaId: ShouldClaimWcaId;
}) {
  const { t } = useT();
  const api = useAPI();
  const queryClient = useQueryClient();
  const [isSuccessDismissed, setIsSuccessDismissed] = useState(false);

  const shouldClaimQueryOptions = api.queryOptions(
    "get",
    "/v1/users/me/should_claim_wca_id",
  );

  const { data } = useQuery({
    ...shouldClaimQueryOptions,
    initialData: initialShouldClaimWcaId,
    refetchOnMount: true,
    staleTime: SERVER_SEEDED_STALE_TIME,
  });

  const {
    mutate: resetShouldClaimWcaId,
    isPending: isResetting,
    isSuccess: isResetSuccess,
  } = api.useMutation("delete", "/v1/users/me/should_claim_wca_id", {
    onSuccess: (updatedState) =>
      queryClient.setQueryData(shouldClaimQueryOptions.queryKey, updatedState),
    onError: () =>
      toaster.create({
        id: "reset-should-claim-wca-id-error",
        description: t("users.claim_wca_id.after_sign_in.reset_error"),
        type: "error",
      }),
  });

  if (isResetSuccess) {
    if (isSuccessDismissed) {
      return null;
    }

    return (
      <Box {...boxProps}>
        <Alert.Root status="success" width="full">
          <Alert.Indicator />
          <Alert.Title>
            {t("users.claim_wca_id.after_sign_in.reset_success")}
          </Alert.Title>
          <CloseButton
            pos="relative"
            top="-2"
            insetEnd="-2"
            onClick={() => setIsSuccessDismissed(true)}
          />
        </Alert.Root>
      </Box>
    );
  }

  if (!data.should_claim_wca_id) {
    return null;
  }

  return (
    <Box {...boxProps}>
      <Alert.Root status="warning" width="full">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>
            {t("users.claim_wca_id.after_sign_in.wca_claim_alert")}
          </Alert.Title>
          <ButtonGroup wrap="wrap" size="sm" mt="2">
            <Button asChild colorPalette="blue">
              <RailsLink href="/profile/claim_wca_id">
                {t("users.claim_wca_id.after_sign_in.claim_action")}
              </RailsLink>
            </Button>
            <Button
              variant="outline"
              loading={isResetting}
              onClick={() => resetShouldClaimWcaId({})}
            >
              {t("users.claim_wca_id.after_sign_in.do_not_claim_action")}
            </Button>
          </ButtonGroup>
        </Alert.Content>
      </Alert.Root>
    </Box>
  );
}
