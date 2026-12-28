import { fetchJsonOrError } from '../../../../../lib/requests/fetchWithAuthenticityToken';
import { apiV0Urls } from '../../../../../lib/requests/routes.js.erb';

export default async function deleteLeadOrganizerRegion({ regionId }) {
  const { data } = await fetchJsonOrError(
    apiV0Urls.weat.leadOrganizerRegions.delete(encodeURIComponent(regionId)),
    { method: 'DELETE' },
  );
  return data;
}
