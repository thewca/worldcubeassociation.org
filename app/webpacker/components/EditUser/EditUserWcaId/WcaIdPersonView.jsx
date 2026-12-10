import React from 'react';
import { Button, List } from 'semantic-ui-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import UserItem from '../../SearchWidget/UserItem';
import I18n from '../../../lib/i18n';
import unlinkWcaId from '../api/unlinkWcaId';
import getPersonDetails from '../api/getPersonDetails';
import { useConfirm } from '../../../lib/providers/ConfirmProvider';

import Loading from '../../Requests/Loading';
import Errored from '../../Requests/Errored';

export default function WcaIdPersonView({
  userId, personId, isSpecialAccount, isDummyAccount,
}) {
  const queryClient = useQueryClient();
  const {
    data: person,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ['person', personId],
    queryFn: () => getPersonDetails(personId),
  });
  const confirm = useConfirm();
  const onSuccess = (updatedUser) => {
    queryClient.setQueryData(['user-details-for-edit', userId], updatedUser);
    queryClient.invalidateQueries({ queryKey: ['person', personId] });
    // Reload so the server-rendered ERB form fields, warning banners, and tabs stay in sync.
    window.location.reload();
  };

  const {
    mutate: unlinkWcaIdMutation,
    isPending: isUnlinkingPending,
    isError: isUnlinkingError,
    error: unlinkingError,
  } = useMutation({
    mutationFn: unlinkWcaId,
    onSuccess,
  });

  if (isPending) return <Loading />;

  const handleUnlinkClick = () => {
    confirm({
      content: I18n.t('users.edit.unlink_confirm', { wca_id: personId }),
      confirmButton: I18n.t('users.edit.unlink_wca_id'),
      cancelButton: I18n.t('users.edit.cancel'),
    }).then(() => unlinkWcaIdMutation({ userId })).catch(() => {});
  };

  return (
    <List.Item>
      <List.Content floated="right" verticalAlign="middle">
        <Button
          type="button"
          size="small"
          color="red"
          disabled={isSpecialAccount || isDummyAccount || isUnlinkingPending}
          onClick={handleUnlinkClick}
          loading={isUnlinkingPending}
        >
          {I18n.t('users.edit.unlink_wca_id')}
        </Button>
      </List.Content>

      <List.Content>
        {isError ? (
          <>
            <List.Header>{personId}</List.Header>
            <Errored error={error} />
          </>
        ) : (
          <UserItem item={person} />
        )}
        {isUnlinkingError && <Errored error={unlinkingError} />}
      </List.Content>
    </List.Item>
  );
}
