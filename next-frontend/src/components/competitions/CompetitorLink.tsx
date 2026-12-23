import { Link } from "@chakra-ui/react";
import { route } from "nextjs-routes";

export default function CompetitorLink({
  name,
  wcaId,
}: {
  name: string;
  wcaId: string;
}) {
  return (
    <Link
      display="inline"
      href={route({ pathname: "/persons/[wcaId]", query: { wcaId } })}
    >
      {name}
    </Link>
  );
}
