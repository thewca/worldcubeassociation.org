import { fetchJsonOrError } from '../../../../../lib/requests/fetchWithAuthenticityToken';
import { apiV0Urls } from '../../../../../lib/requests/routes.js.erb';

export default async function getLeadOrganizerRegions() {
  const { data } = await fetchJsonOrError(apiV0Urls.weat.leadOrganizerRegions.list);
  return data;
}
