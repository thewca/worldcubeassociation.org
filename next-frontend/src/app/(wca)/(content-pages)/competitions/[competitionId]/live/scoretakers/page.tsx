import PermissionCheck from "@/components/PermissionCheck";
import ScoretakerManager from "@/app/(wca)/(content-pages)/competitions/[competitionId]/live/scoretakers/ScoretakerManager";

export default async function ScoretakersPage({
  params,
}: {
  params: Promise<{ competitionId: string }>;
}) {
  const { competitionId } = await params;

  return (
    <PermissionCheck
      requiredPermission="can_manage_competition"
      competitionId={competitionId}
    >
      <ScoretakerManager competitionId={competitionId} />
    </PermissionCheck>
  );
}
