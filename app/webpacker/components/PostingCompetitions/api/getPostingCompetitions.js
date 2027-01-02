import { fetchJsonOrError } from '../../../lib/requests/fetchWithAuthenticityToken';
import { adminPostingCompetitionsUrl } from '../../../lib/requests/routes.js.erb';

export default async function getPostingCompetitions() {
  const { data } = await fetchJsonOrError(adminPostingCompetitionsUrl);
  return data;
}
