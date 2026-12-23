"use client";

import React from "react";
import { Text } from "@chakra-ui/react";
import useAPI from "@/lib/wca/useAPI";
import { useT } from "@/lib/i18n/useI18n";
import RecordsTable from "@/components/persons/RecordsTable";
import Loading from "@/components/ui/loading";

interface RecordsTabProps {
  wcaId: string;
  selectedMedals: number[];
}

const RecordsTab: React.FC<RecordsTabProps> = ({ wcaId, selectedMedals }) => {
  const api = useAPI();
  const { t } = useT();

  const { data: recordsQuery, isLoading } = api.useQuery(
    "get",
    "/v1/persons/{wca_id}/records",
    {
      params: { path: { wca_id: wcaId } },
    },
  );

  if (isLoading) {
    return <Loading />;
  }

  if (!recordsQuery) {
    return <Text>{t("results.records.load_error")}</Text>;
  }

  return (
    <RecordsTable
      recordResults={recordsQuery}
      t={t}
      selectedMedals={selectedMedals}
    />
  );
};

export default RecordsTab;
