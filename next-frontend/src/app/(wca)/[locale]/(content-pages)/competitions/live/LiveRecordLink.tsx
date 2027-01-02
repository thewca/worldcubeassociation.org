import { Link as ChakraLink } from "@chakra-ui/react";
import Link from "next/link";
import { route } from "nextjs-routes";
import type { ComponentPropsWithRef } from "react";
import { getWcaLiveRoundUrl } from "@/lib/wca/live/getExternalLiveUrl";
import type { components } from "@/types/openapi";

type LiveRecordLinkProps = Omit<ComponentPropsWithRef<"a">, "href"> & {
  record: components["schemas"]["LiveRecord"];
};

export default function LiveRecordLink({
  record,
  ...props
}: LiveRecordLinkProps) {
  if (record.competition_scoretaking_software === "wca_live") {
    return (
      <ChakraLink
        {...props}
        href={getWcaLiveRoundUrl(record.competition_id, record.round_wcif_id)}
        target="_blank"
        rel="noopener noreferrer"
        unstyled
      />
    );
  }

  const href = route({
    pathname: "/competitions/[competitionId]/live/rounds/[roundId]",
    query: {
      competitionId: record.competition_id,
      roundId: record.round_wcif_id,
    },
  });

  return <Link {...props} href={href} prefetch={false} />;
}
