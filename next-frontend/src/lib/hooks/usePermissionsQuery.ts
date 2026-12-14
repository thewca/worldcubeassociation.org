import { useSession } from "@/auth.client";
import { useAPIClient } from "@/lib/wca/useAPI";
import { useQuery } from "@tanstack/react-query";
import { hydrateUserPermissions } from "@/lib/wca/permissions";

export const usePermissionsQuery = () => {
  const { data: session } = useSession();
  const api = useAPIClient();

  return useQuery({
    enabled: Boolean(session),
    queryKey: ["permissions", session?.user?.id],
    queryFn: async () => {
      const { data, error } = await api.GET("/v0/users/me/permissions");

      if (error) throw error;

      return data;
    },
    select: (data) => {
      return {
        permissions: data,
        ...hydrateUserPermissions(data),
      };
    },
  });
};
