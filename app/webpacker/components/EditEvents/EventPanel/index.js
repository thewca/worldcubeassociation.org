import React, { useCallback, useMemo, useState } from 'react';

import {
  Button,
  Card,
  Header,
  Icon,
  Message,
  Segment,
} from 'semantic-ui-react';
import cn from 'classnames';
import I18n from '../../../lib/i18n';
import { events } from '../../../lib/wca-data.js.erb';
import { pluralize } from '../../../lib/utils/edit-events';
import { regulationsUrl } from '../../../lib/requests/routes.js.erb';
import I18nHTMLTranslate from '../../I18nHTMLTranslate';
import RoundsTable from './RoundsTable';
import RoundCountInput from './RoundCountInput';
import { useStore, useDispatch } from '../../../lib/providers/StoreProvider';
import { useConfirm } from '../../../lib/providers/ConfirmProvider';
import {
  addEvent, addRounds, removeEvent, removeRounds,
} from '../store/actions';
import { EditQualificationModal } from '../Modals';
import { hasDualRoundWithDifferentSettings } from '../utils';

export default function EventPanel({
  wcifEvent,
}) {
  const {
    wcifEvents,
    canAddAndRemoveEvents,
    canUpdateEvents,
    canUpdateQualifications,
  } = useStore();
  const dispatch = useDispatch();
  const confirm = useConfirm();

  const [refusedRoundCount, setRefusedRoundCount] = useState(null);

  const disabled = !canUpdateEvents;
  const event = events.byId[wcifEvent.id];

  const hasDifferentDualRoundSettings = useMemo(
    () => wcifEvent.rounds !== null && hasDualRoundWithDifferentSettings(wcifEvent),
    [wcifEvent],
  );

  const removesDualRound = (newRoundCount) => wcifEvent.rounds
    .slice(newRoundCount)
    .some((round) => round.linkedRounds);

  const showRoundCountError = refusedRoundCount !== null
    && wcifEvent.rounds !== null
    && removesDualRound(refusedRoundCount);

  const dismissRoundCountError = useCallback(() => setRefusedRoundCount(null), []);

  const handleRemoveEvent = () => {
    if (wcifEvent.rounds && wcifEvent.rounds.length > 0) {
      confirm({
        content: `Are you sure you want to remove all ${pluralize(
          wcifEvent.rounds.length,
          'round',
        )} of ${event.name}?`,
      })
        .then(() => {
          dispatch(removeEvent(wcifEvent.id));
        });
    } else {
      dispatch(removeEvent(wcifEvent.id));
    }
  };

  const setRoundCount = (newRoundCount) => {
    const roundsToRemoveCount = wcifEvent.rounds.length - newRoundCount;

    if (removesDualRound(newRoundCount)) {
      setRefusedRoundCount(newRoundCount);
      return;
    }

    setRefusedRoundCount(null);

    if (roundsToRemoveCount > 0) {
      // remove the rounds
      confirm({
        content: `Are you sure you want to remove ${pluralize(
          roundsToRemoveCount,
          'round',
        )} of ${event.name}?`,
      }).then(() => {
        // We have too many rounds
        dispatch(removeRounds(wcifEvent.id, roundsToRemoveCount));
      });
    } else {
      // We do not have enough rounds any or we do not have enough rounds: create the missing ones.
      dispatch(addRounds(wcifEvent.id, newRoundCount - wcifEvent.rounds.length));
    }
  };

  const renderRoundCountInputs = () => {
    if (wcifEvent.rounds) {
      return (
        <>
          <RoundCountInput
            roundCount={wcifEvent.rounds.length}
            onChange={setRoundCount}
            disabled={disabled}
          />

          <Button
            disabled={!canAddAndRemoveEvents}
            title={
              !canAddAndRemoveEvents
                ? `Cannot remove ${event.name} because the competition is confirmed.`
                : ''
            }
            onClick={handleRemoveEvent}
            negative
          >
            Remove event
          </Button>
        </>
      );
    }

    return (
      <Button
        className="add-event"
        disabled={!canAddAndRemoveEvents}
        title={
          !canAddAndRemoveEvents
            ? `Cannot add ${event.name} because the competition is confirmed.`
            : ''
        }
        onClick={() => dispatch(addEvent(wcifEvent.id))}
        positive
        size="small"
      >
        Add event
      </Button>
    );
  };

  return (
    <Card
      style={{ minWidth: 'min-content' }}
      size="tiny"
      className={`event-panel event-${wcifEvent.id}`}
    >
      <Card.Content
        // replicate the way SemUI Cards handle images (borderless) without passing an actual image
        style={{ padding: 0 }}
      >
        <Segment basic tertiary>
          <Header as="span" size="tiny">
            <Icon className={cn('cubing-icon', `event-${event.id}`)} />
            <Header.Content>
              {event.name}
            </Header.Content>
          </Header>
          <Button.Group floated="right" size="tiny">
            {renderRoundCountInputs()}
          </Button.Group>
        </Segment>
      </Card.Content>
      {showRoundCountError && (
        <Card.Content>
          <Message negative onDismiss={dismissRoundCountError}>
            {I18n.t('competitions.events.dual_round_reduce_round_count')}
          </Message>
        </Card.Content>
      )}
      {wcifEvent.rounds !== null && (
        <>
          <Card.Content>
            <RoundsTable
              wcifEvents={wcifEvents}
              wcifEvent={wcifEvent}
              disabled={disabled}
            />
            {hasDifferentDualRoundSettings && (
              <Message warning>
                <I18nHTMLTranslate
                  i18nKey="competitions.events.dual_round_different_settings_html"
                  options={{ regulation_url: `${regulationsUrl}#9v3` }}
                />
              </Message>
            )}
          </Card.Content>
          <Card.Content>
            {I18n.t('competitions.events.qualification')}
            :
            {' '}
            {/* Qualifications cannot be edited after the competition has been announced, */}
            {/*   or if the box from the competition form is unchecked. */}
            <EditQualificationModal
              wcifEvent={wcifEvent}
              disabled={
                disabled || !canAddAndRemoveEvents || !canUpdateQualifications
              }
              disabledReason={
                // todo: translations?
                canUpdateQualifications
                  ? undefined
                  : 'Turn on Qualifications under Edit > Organizer View and add a reason.'
              }
            />
          </Card.Content>
        </>
      )}
    </Card>
  );
}
