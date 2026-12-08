import { Heading, Link as ChakraLink, VStack } from "@chakra-ui/react";
import Link from "next/link";
import { route } from "nextjs-routes";
import EventIcon from "@/components/EventIcon";
import { ResultsTable } from "@/components/results/ResultsTable";
import events from "@/lib/wca/data/events";
import type { TFunction } from "i18next";
import type { components } from "@/types/openapi";

export default function CompetitionPodiums({
  competitionId,
  podiums,
  t,
}: {
  competitionId: string;
  podiums: components["schemas"]["V1CompetitionPodium"][];
  t: TFunction;
}) {
  return (
    <VStack align="stretch" gap="8">
      {podiums.map((podium) => (
        <VStack key={podium.event_id} align="stretch" gap="4">
          <Heading size="2xl" display="inline-flex" alignItems="center" gap="2">
            <ChakraLink
              asChild
              color="inherit"
              fontSize="inherit"
              fontWeight="inherit"
              textDecoration="none"
              display="inline-flex"
              alignItems="center"
              gap="2"
              _hover={{ color: "inherit", textDecoration: "none" }}
            >
              <Link
                href={route({
                  pathname: "/competitions/[competitionId]/results/all",
                  query: { competitionId, event: podium.event_id },
                })}
              >
                <EventIcon eventId={podium.event_id} t={t} />
                {events.byId[podium.event_id].name}
              </Link>
            </ChakraLink>
          </Heading>
          {/* Already ordered by `global_pos`, which is the position a podium is decided on. */}
          <ResultsTable
            results={podium.results}
            t={t}
            eventId={podium.event_id}
            formatId={podium.format_id}
            rankingMode={podium.ranking_mode}
            variant="standings"
            isAdmin={false}
            solveTextAlign="center"
          />
        </VStack>
      ))}
    </VStack>
  );
}
