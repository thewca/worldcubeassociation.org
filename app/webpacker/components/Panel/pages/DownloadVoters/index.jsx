import React from 'react';
import { Button } from 'semantic-ui-react';
import I18n from '../../../../lib/i18n';
import {
  eligibleVotersUrl,
  leaderSeniorVotersUrl,
  regionalVotersUrl,
} from '../../../../lib/requests/routes.js.erb';

export default function DownloadVoters() {
  return (
    <>
      <Button href={eligibleVotersUrl}>
        {I18n.t('panel.download_voters.all_voting_members')}
      </Button>
      <Button href={leaderSeniorVotersUrl}>
        {I18n.t('panel.download_voters.leaders_and_seniors')}
      </Button>
      <Button href={regionalVotersUrl}>
        {I18n.t('panel.download_voters.regionals')}
      </Button>
    </>
  );
}
