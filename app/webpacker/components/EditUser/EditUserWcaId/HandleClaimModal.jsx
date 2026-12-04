import React, { useState } from 'react';
import {
  Button, Icon, Message, Modal,
} from 'semantic-ui-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import I18n from '../../../lib/i18n';
import UserItem from '../../SearchWidget/UserItem';
import Errored from '../../Requests/Errored';
import WcaIdClaimCancelWarning from '../../NewcomerChecks/WcaIdClaimCancelWarning';
import { useConfirm } from '../../../lib/providers/ConfirmProvider';
import confirmWcaId from '../../NewcomerChecks/api/confirmWcaId';
import clearClaimWcaId from '../api/clearClaimWcaId';

export default function HandleClaimModal({
  userId, personId, person, hasConfirmedWcaId, isSpecialAccount, isDummyAccount,
}) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const onSuccess = (updatedUser) => {
    queryClient.setQueryData(['user-details-for-edit', userId], updatedUser);
    queryClient.invalidateQueries({ queryKey: ['person', personId] });
    queryClient.invalidateQueries({ queryKey: ['pending-claims', personId] });
    setOpen(false);
    // Reload so the server-rendered ERB banners, profile fields, and tabs stay in sync.
    window.location.reload();
  };

  const {
    mutate: confirmWcaIdMutation,
    isPending: isConfirmingPending,
    isError: isConfirmingError,
    error: confirmingError,
  } = useMutation({
    mutationFn: confirmWcaId,
    onSuccess,
  });

  const {
    mutate: clearClaimWcaIdMutation,
    isPending: isClearingPending,
    isError: isClearingError,
    error: clearingError,
  } = useMutation({
    mutationFn: clearClaimWcaId,
    onSuccess,
  });

  const isMutating = isConfirmingPending || isClearingPending;
  const isApproveDisabled = !person || hasConfirmedWcaId || isSpecialAccount
    || isDummyAccount || isMutating;

  return (
    <Modal
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      trigger={(
        <Button
          type="button"
          size="small"
          disabled={isDummyAccount}
        >
          {I18n.t('users.edit.handle_claim')}
        </Button>
      )}
      size="small"
    >
      <Modal.Header>{I18n.t('users.edit.handle_claim')}</Modal.Header>
      <Modal.Content>
        <p>{I18n.t('users.edit.handle_claim_prompt', { wca_id: personId })}</p>
        {person ? <UserItem item={person} /> : <strong>{personId}</strong>}
        {hasConfirmedWcaId && (
          <Message
            warning
            size="tiny"
            content={I18n.t('users.edit.claim_blocked_by_wca_id')}
          />
        )}
        {person && !hasConfirmedWcaId && !isSpecialAccount && (
          <WcaIdClaimCancelWarning wcaId={personId} userId={userId} />
        )}
        {isConfirmingError && <Errored error={confirmingError} />}
        {isClearingError && <Errored error={clearingError} />}
      </Modal.Content>
      <Modal.Actions>
        <Button
          type="button"
          color="green"
          disabled={isApproveDisabled}
          onClick={() => {
            confirm({
              content: I18n.t('users.edit.approve_confirm', { wca_id: personId }),
              confirmButton: I18n.t('users.edit.approve'),
              cancelButton: I18n.t('users.edit.cancel'),
            }).then(() => confirmWcaIdMutation({ userId, wcaId: personId })).catch(() => {});
          }}
          loading={isConfirmingPending}
        >
          <Icon name="checkmark" />
          {' '}
          {I18n.t('users.edit.approve')}
        </Button>
        <Button
          type="button"
          color="red"
          disabled={isDummyAccount || isMutating}
          onClick={() => {
            confirm({
              content: I18n.t('users.edit.clear_claim_confirm', { wca_id: personId }),
              confirmButton: I18n.t('users.edit.clear_claim'),
              cancelButton: I18n.t('users.edit.cancel'),
            }).then(() => clearClaimWcaIdMutation({ userId })).catch(() => {});
          }}
          loading={isClearingPending}
        >
          <Icon name="remove" />
          {' '}
          {I18n.t('users.edit.clear_claim')}
        </Button>
        <Button type="button" disabled={isMutating} onClick={() => setOpen(false)}>
          {I18n.t('users.edit.cancel')}
        </Button>
      </Modal.Actions>
    </Modal>
  );
}
