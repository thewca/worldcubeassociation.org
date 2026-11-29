import { fetchJsonOrError } from '../../../../lib/requests/fetchWithAuthenticityToken';
import { actionUrls } from '../../../../lib/requests/routes.js.erb';

export default async function verifyNewcomers({ ticketId, actingStakeholderId, currentStatus }) {
  const { data } = await fetchJsonOrError(
    actionUrls.tickets.verifyNewcomers(ticketId),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        acting_stakeholder_id: actingStakeholderId,
        current_status: currentStatus,
      }),
    },
  );
  return data;
}
