import { fetchJsonOrError } from '../../../../lib/requests/fetchWithAuthenticityToken';
import { actionUrls } from '../../../../lib/requests/routes.js.erb';

export default async function deleteInboxPersons({ ticketId, currentStatus }) {
  const { data } = await fetchJsonOrError(
    actionUrls.tickets.deleteInboxPersons(ticketId),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        current_status: currentStatus,
      }),
    },
  );
  return data;
}
