import { fetchJsonOrError } from '../../../lib/requests/fetchWithAuthenticityToken';
import { adminStartPostingUrl } from '../../../lib/requests/routes.js.erb';

export default async function startPosting({ competitionId }) {
  const { data } = await fetchJsonOrError(
    adminStartPostingUrl,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ competition_id: competitionId }),
    },
  );
  return data;
}
