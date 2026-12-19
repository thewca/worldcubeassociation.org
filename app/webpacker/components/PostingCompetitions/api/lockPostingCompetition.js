import { fetchJsonOrError } from '../../../lib/requests/fetchWithAuthenticityToken';
import { adminLockPostingUrl } from '../../../lib/requests/routes.js.erb';

export default async function lockPostingCompetition({ competitionId }) {
  const { data } = await fetchJsonOrError(
    adminLockPostingUrl(competitionId),
    { method: 'POST' },
  );
  return data;
}
