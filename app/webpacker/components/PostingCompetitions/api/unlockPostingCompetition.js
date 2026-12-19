import { fetchJsonOrError } from '../../../lib/requests/fetchWithAuthenticityToken';
import { adminUnlockPostingUrl } from '../../../lib/requests/routes.js.erb';

export default async function unlockPostingCompetition({ competitionId }) {
  const { data } = await fetchJsonOrError(
    adminUnlockPostingUrl(competitionId),
    { method: 'DELETE' },
  );
  return data;
}
