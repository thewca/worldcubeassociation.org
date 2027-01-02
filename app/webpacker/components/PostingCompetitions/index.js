import React, { useCallback } from 'react';
import {
  Button,
  Header,
  Label,
  Message,
  Table,
} from 'semantic-ui-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import Loading from '../Requests/Loading';
import Errored from '../Requests/Errored';
import RegionFlag from '../wca/RegionFlag';
import {
  adminCheckUploadedResults,
  competitionUrl,
  viewUrls,
} from '../../lib/requests/routes.js.erb';
import { ticketsCompetitionResultStatuses } from '../../lib/wca-data.js.erb';
import getPostingCompetitions from './api/getPostingCompetitions';
import startPosting from './api/startPosting';

const POSTING_COMPETITIONS_QUERY_KEY = ['posting-competitions'];

const TICKET_STATUS_LABELS = {
  [ticketsCompetitionResultStatuses.submitted]: 'Submitted',
  [ticketsCompetitionResultStatuses.aborted]: 'Aborted',
  [ticketsCompetitionResultStatuses.locked_for_posting]: 'Locked for posting',
  [ticketsCompetitionResultStatuses.warnings_verified]: 'Warnings verified',
  [ticketsCompetitionResultStatuses.merged_inbox_results]: 'Merged inbox results',
  [ticketsCompetitionResultStatuses.merged_inbox_scrambles]: 'Merged inbox scrambles',
  [ticketsCompetitionResultStatuses.newcomers_verified]: 'Newcomers verified',
  [ticketsCompetitionResultStatuses.created_wca_ids]: 'Created WCA IDs',
  [ticketsCompetitionResultStatuses.posted]: 'Posted',
};

// API errors carry a readable message; a failed network request only has a generic one.
function errorMessage(error) {
  return error.json?.error ?? error.message;
}

function StatusCell({ ticketStatus }) {
  return (
    <Table.Cell collapsing>
      {ticketStatus ? (
        <Label basic>{TICKET_STATUS_LABELS[ticketStatus]}</Label>
      ) : (
        'No ticket'
      )}
    </Table.Cell>
  );
}

function AssigneeCell({
  competition,
  isPendingRow,
  isLocking,
  onAssign,
}) {
  const handleAssign = useCallback(
    () => onAssign(competition.id),
    [onAssign, competition.id],
  );

  if (!competition.posting_user) {
    return (
      <Table.Cell collapsing>
        <span>None</span>
        {' '}
        <Button
          size="tiny"
          positive
          compact
          loading={isPendingRow}
          disabled={isLocking}
          onClick={handleAssign}
        >
          Assign to me
        </Button>
      </Table.Cell>
    );
  }

  return (
    <Table.Cell collapsing>
      {competition.posting_user.name}
    </Table.Cell>
  );
}

function PostingCompetitionsTable() {
  const queryClient = useQueryClient();

  const {
    data,
    isPending,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: POSTING_COMPETITIONS_QUERY_KEY,
    queryFn: getPostingCompetitions,
  });

  const replaceCompetition = useCallback(
    (updatedCompetition) => queryClient.setQueryData(
      POSTING_COMPETITIONS_QUERY_KEY,
      (oldData) => ({
        ...oldData,
        competitions: oldData.competitions.map(
          (competition) => (
            competition.id === updatedCompetition.id ? updatedCompetition : competition
          ),
        ),
      }),
    ),
    [queryClient],
  );

  // Refetch on conflict/error so the table reflects the latest server state (e.g. another poster).
  const invalidatePostingCompetitions = useCallback(
    () => queryClient.invalidateQueries({ queryKey: POSTING_COMPETITIONS_QUERY_KEY }),
    [queryClient],
  );

  const {
    mutate: assignCompetition,
    isPending: isLocking,
    variables: lockVariables,
    error: lockError,
    reset: resetLock,
  } = useMutation({
    mutationFn: startPosting,
    onSuccess: replaceCompetition,
    onError: invalidatePostingCompetitions,
  });

  const onAssign = useCallback((competitionId) => {
    assignCompetition({ competitionId });
  }, [assignCompetition]);

  const onRefresh = useCallback(() => {
    resetLock();
    refetch();
  }, [resetLock, refetch]);

  if (isPending) return <Loading />;
  if (isError) return <Errored componentName="PostingCompetitionsTable" error={error} />;

  const { competitions } = data;

  return (
    <>
      {lockError && <Message negative content={errorMessage(lockError)} />}
      <Table celled>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>
              Competition
              {' '}
              <Button
                icon="sync"
                color="teal"
                loading={isFetching}
                disabled={isFetching}
                onClick={onRefresh}
              />
            </Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
            <Table.HeaderCell>Assignee</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {competitions.length === 0 && (
            <Table.Row>
              <Table.Cell colSpan={3}>
                No competitions are waiting to be posted.
              </Table.Cell>
            </Table.Row>
          )}
          {competitions.map((competition) => {
            const isPendingRow = isLocking && lockVariables.competitionId === competition.id;
            const ticketStatus = competition.result_ticket?.metadata.status;

            return (
              <Table.Row key={competition.id}>
                <Table.Cell>
                  <Header as="h5" floated="left">
                    {competition.name}
                    <Header.Subheader>
                      {competition.city}
                      {' '}
                      <RegionFlag iso2={competition.country_iso2} />
                    </Header.Subheader>
                    <Header.Subheader>
                      {`Submission Timestamp: ${
                        DateTime.fromISO(competition.results_submitted_at).toRelative()
                      }`}
                    </Header.Subheader>
                  </Header>
                  <Button.Group floated="right">
                    <Button
                      target="_blank"
                      primary
                      href={competitionUrl(competition.id)}
                    >
                      Competition page
                    </Button>
                    {/* Only display posting links once someone has locked the competition. */}
                    {competition.posting_user && (
                      <>
                        <Button
                          target="_blank"
                          color="olive"
                          href={adminCheckUploadedResults(competition.id)}
                        >
                          Check results page
                        </Button>
                        {competition.result_ticket && (
                          <Button
                            target="_blank"
                            color="green"
                            href={viewUrls.tickets.show(competition.result_ticket.id)}
                          >
                            Post through Tickets page
                          </Button>
                        )}
                      </>
                    )}
                  </Button.Group>
                </Table.Cell>
                <StatusCell ticketStatus={ticketStatus} />
                <AssigneeCell
                  competition={competition}
                  isPendingRow={isPendingRow}
                  isLocking={isLocking}
                  onAssign={onAssign}
                />
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table>
    </>
  );
}

export default PostingCompetitionsTable;
