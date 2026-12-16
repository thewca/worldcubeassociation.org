import React, { useState } from 'react';
import {
  Button, List, Modal, Icon,
} from 'semantic-ui-react';
import { useQueryClient } from '@tanstack/react-query';
import I18n from '../../../lib/i18n';
import AssignWcaIdToUser from '../../Panel/views/AssignWcaIdToUser';

export default function AssignWcaIdView({ user, isSpecialAccount, isDummyAccount }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const queryClient = useQueryClient();

  const onSuccess = (updatedUser, { wcaId }) => {
    queryClient.setQueryData(['user-details-for-edit', user.id], updatedUser);
    queryClient.invalidateQueries({ queryKey: ['person', wcaId] });
    queryClient.invalidateQueries({ queryKey: ['pending-claims', wcaId] });
    setIsModalOpen(false);
    // Reload so the server-rendered ERB form fields, warning banners, and tabs stay in sync.
    window.location.reload();
  };

  return (
    <List.Item>
      <List.Content floated="right">
        <Button
          type="button"
          size="small"
          disabled={isSpecialAccount || isDummyAccount}
          primary
          onClick={() => setIsModalOpen(true)}
        >
          {I18n.t('users.edit.assign_wca_id')}
        </Button>
      </List.Content>

      <Icon name="user" size="large" verticalAlign="middle" disabled />
      <List.Content>
        <List.Header disabled>{I18n.t('users.edit.no_wca_id_header')}</List.Header>
        <List.Description>{I18n.t('users.edit.no_wca_id_description')}</List.Description>
      </List.Content>

      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        size="small"
        closeIcon
      >
        <Modal.Content>
          <AssignWcaIdToUser
            user={user}
            onSuccess={onSuccess}
            requireConfirmation
          />
        </Modal.Content>
      </Modal>
    </List.Item>
  );
}
