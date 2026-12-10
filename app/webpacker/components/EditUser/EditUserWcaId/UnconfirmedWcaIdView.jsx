import React from 'react';
import { List } from 'semantic-ui-react';
import { useQuery } from '@tanstack/react-query';
import UserItem from '../../SearchWidget/UserItem';
import getPersonDetails from '../api/getPersonDetails';
import HandleClaimModal from './HandleClaimModal';
import Loading from '../../Requests/Loading';
import Errored from '../../Requests/Errored';

export default function UnconfirmedWcaIdView({
  userId, personId, hasConfirmedWcaId, isSpecialAccount, isDummyAccount,
}) {
  const {
    data: person,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ['person', personId],
    queryFn: () => getPersonDetails(personId),
  });

  if (isPending) return <Loading />;

  return (
    <List.Item>
      <List.Content floated="right" verticalAlign="middle">
        <HandleClaimModal
          userId={userId}
          personId={personId}
          person={isError ? null : person}
          hasConfirmedWcaId={hasConfirmedWcaId}
          isSpecialAccount={isSpecialAccount}
          isDummyAccount={isDummyAccount}
        />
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
      </List.Content>
    </List.Item>
  );
}
