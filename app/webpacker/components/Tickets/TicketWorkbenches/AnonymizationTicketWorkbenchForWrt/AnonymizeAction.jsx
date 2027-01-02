import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Button, Confirm, Message } from 'semantic-ui-react';
import Errored from '../../../Requests/Errored';
import Loading from '../../../Requests/Loading';
import anonymize from './api/anonymize';

const BLOCKING_ACTION_ITEMS = [
  {
    key: 'user_currently_banned',
    message: 'This user is currently banned and cannot be anonymized.',
  },
  {
    key: 'user_owns_oauth_applications',
    message: 'This user owns OAuth applications. Delete or transfer them before anonymizing.',
  },
];

export default function AnonymizeAction({ data: anonymizationDetails, userId, wcaId }) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const {
    mutate: anonymizeMutation,
    isPending,
    isError,
    error,
    isSuccess,
    data,
  } = useMutation({
    mutationFn: anonymize,
  });

  const blockingItems = BLOCKING_ACTION_ITEMS.filter(
    ({ key }) => anonymizationDetails.action_items.includes(key),
  );
  const isBlocked = blockingItems.length > 0;

  const doAnonymize = () => {
    setConfirmOpen(false);
    anonymizeMutation({ userId, wcaId });
  };

  if (isPending) return <Loading />;
  if (isError) return <Errored error={error} />;

  return (
    <>
      {isBlocked && (
        <Message negative>
          {blockingItems.map(({ key, message }) => (
            <p key={key}>{message}</p>
          ))}
        </Message>
      )}
      {isSuccess && (
        <>
          <Message info>Anonymization completed.</Message>
          {data?.new_wca_id && <Message info>{`New WCA ID is ${data?.new_wca_id}`}</Message>}
        </>
      )}
      <Button
        disabled={isBlocked}
        onClick={() => setConfirmOpen(true)}
      >
        Anonymize
      </Button>
      <Confirm
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={doAnonymize}
        content="Are you sure you want to anonymize?"
      />
    </>
  );
}
