import { fetchJsonOrError } from '../../../../../lib/requests/fetchWithAuthenticityToken';
import { apiV0Urls } from '../../../../../lib/requests/routes.js.erb';

export default async function createLeadOrganizerRegion({ regionId, effectiveDate }) {
  const { data } = await fetchJsonOrError(apiV0Urls.weat.leadOrganizerRegions.create, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ region_id: regionId, effective_date: effectiveDate }),
  });
  return data;
}
