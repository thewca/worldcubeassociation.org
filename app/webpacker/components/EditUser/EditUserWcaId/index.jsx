import React from 'react';
import {
  Divider, Header, List, Message, Segment,
} from 'semantic-ui-react';
import { useQuery } from '@tanstack/react-query';
import I18n from '../../../lib/i18n';

import getUserDetails from '../api/getUserDetails';
import Loading from '../../Requests/Loading';
import Errored from '../../Requests/Errored';

import WcaIdPersonView from './WcaIdPersonView';
import UnconfirmedWcaIdView from './UnconfirmedWcaIdView';
import AssignWcaIdView from './AssignWcaIdView';

export default function EditUserWcaId({ userId }) {
  const {
    data: userDetails,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ['user-details-for-edit', userId],
    queryFn: () => getUserDetails(userId),
  });

  if (isPending) return <Loading />;
  if (isError) return <Errored error={error} />;

  const {
    wca_id: wcaId,
    unconfirmed_wca_id: unconfirmedWcaId,
    is_special_account: isSpecialAccount,
    dummy_account: isDummyAccount,
  } = userDetails;

  return (
    <Segment secondary>
      {unconfirmedWcaId && (
        <>
          <Header
            as="h5"
            content={I18n.t('activerecord.attributes.user.unconfirmed_wca_id')}
          />
          <List verticalAlign="middle" relaxed="very">
            <UnconfirmedWcaIdView
              userId={userId}
              personId={unconfirmedWcaId}
              hasConfirmedWcaId={Boolean(wcaId)}
              isSpecialAccount={isSpecialAccount}
              isDummyAccount={isDummyAccount}
            />
          </List>
          <Divider />
        </>
      )}

      <Header
        as="h5"
        content={I18n.t('activerecord.attributes.user.wca_id')}
      />

      <List verticalAlign="middle" relaxed="very">
        {wcaId ? (
          <WcaIdPersonView
            userId={userId}
            personId={wcaId}
            isSpecialAccount={isSpecialAccount}
            isDummyAccount={isDummyAccount}
          />
        ) : (
          <AssignWcaIdView
            user={userDetails}
            isSpecialAccount={isSpecialAccount}
            isDummyAccount={isDummyAccount}
          />
        )}
      </List>

      {isSpecialAccount && (
        <Message
          warning
          size="tiny"
          content={I18n.t('users.edit.account_is_special')}
        />
      )}
    </Segment>
  );
}
