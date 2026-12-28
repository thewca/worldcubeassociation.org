import countries from "@/lib/wca/data/countries";
import { HStack, Link, Table } from "@chakra-ui/react";
import NextLink from "next/link";
import { route } from "nextjs-routes";
import { AiFillFileImage, AiFillTrophy } from "react-icons/ai";
import { useT } from "@/lib/i18n/useI18n";
import EditIcon from "@/components/icons/EditIcon";
import { WarningIcon } from "@payloadcms/ui";
import { Tooltip } from "@/components/ui/tooltip";
import { components } from "@/types/openapi";
import RailsLink from "@/components/RailsLink";

export type MyCompetitionRow = components["schemas"]["MyCompetition"] & {
  formattedDateRange: string;
  canAdminister: boolean;
  canViewReport: boolean;
  canEditReport: boolean;
};

interface TableCellProps {
  competition: components["schemas"]["MyCompetition"];
}

export function NameTableCell({ competition }: TableCellProps) {
  return (
    <Table.Cell>
      <HStack>
        <Link asChild>
          <NextLink
            href={route({
              pathname: "/competitions/[competitionId]",
              query: { competitionId: competition.id },
            })}
          >
            {competition.short_display_name}
          </NextLink>
        </Link>
        {(competition.championships?.length ?? 0) > 0 && <AiFillTrophy />}
      </HStack>
    </Table.Cell>
  );
}

export function LocationTableCell({ competition }: TableCellProps) {
  return (
    <Table.Cell>
      {competition.city}
      {`, ${countries.byIso2[competition.country_iso2].name}`}
    </Table.Cell>
  );
}

interface ReportTableCellProps {
  competition: MyCompetitionRow;
  isPastCompetition: boolean;
}

export function ReportTableCell({
  competition,
  isPastCompetition,
}: ReportTableCellProps) {
  const { t } = useT();

  if (!competition.canViewReport) {
    return <Table.Cell />;
  }

  const isReportPosted = isPastCompetition && competition["report_posted?"];

  return (
    <Table.Cell>
      <HStack>
        <Tooltip content={t("competitions.my_competitions_table.report")}>
          <RailsLink href={`/competitions/${competition.id}/report`}>
            <AiFillFileImage />
          </RailsLink>
        </Tooltip>

        {!isReportPosted && competition.canEditReport && (
          <Tooltip
            content={t("competitions.my_competitions_table.edit_report")}
          >
            <RailsLink href={`/competitions/${competition.id}/report/edit`}>
              <EditIcon />
            </RailsLink>
          </Tooltip>
        )}

        {isPastCompetition && !isReportPosted && competition.canAdminister && (
          <Tooltip
            content={t("competitions.my_competitions_table.missing_report")}
          >
            <WarningIcon />
          </Tooltip>
        )}
      </HStack>
    </Table.Cell>
  );
}
