import React, { useCallback, useMemo, useState } from 'react';
import {
  Button, Confirm, Form, Icon, Message, Table,
} from 'semantic-ui-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import useInputState from '../../../../lib/hooks/useInputState';
import WCAQueryClientProvider from '../../../../lib/providers/WCAQueryClientProvider';
import { continents, countries } from '../../../../lib/wca-data.js.erb';
import Errored from '../../../Requests/Errored';
import Loading from '../../../Requests/Loading';
import RegionSelector from '../../../wca/RegionSelector';
import UtcDatePicker from '../../../wca/UtcDatePicker';
import getLeadOrganizerRegions from './api/getLeadOrganizerRegions';
import createLeadOrganizerRegion from './api/createLeadOrganizerRegion';
import deleteLeadOrganizerRegion from './api/deleteLeadOrganizerRegion';

const LEAD_ORGANIZER_REGIONS_QUERY_KEY = ['lead-organizer-regions'];

const continentsById = Object.fromEntries(
  continents.real.map((continent) => [continent.id, continent]),
);

function regionName(regionId) {
  return (countries.byId[regionId] ?? continentsById[regionId]).name;
}

// RegionSelector identifies countries by iso2, but the pilot regions are keyed by country id.
function regionIdFromSelection(selectedRegion) {
  return countries.byIso2[selectedRegion]?.id ?? selectedRegion;
}

// API errors carry a readable message; a failed network request only has a generic one.
function errorMessage(error) {
  return error.json?.error ?? error.message;
}

export default function Wrapper() {
  return (
    <WCAQueryClientProvider>
      <LeadOrganizerRegions />
    </WCAQueryClientProvider>
  );
}

function LeadOrganizerRegions() {
  const [selectedRegion, setSelectedRegion] = useInputState(null);
  const [effectiveDate, setEffectiveDate] = useInputState(null);
  const [regionIdToRemove, setRegionIdToRemove] = useState(null);

  const {
    data: pilotRegions, isLoading, isError,
  } = useQuery({
    queryKey: LEAD_ORGANIZER_REGIONS_QUERY_KEY,
    queryFn: getLeadOrganizerRegions,
  });

  const queryClient = useQueryClient();

  // Both mutations answer with every pilot region, so the list is replaced as a whole.
  const replacePilotRegions = useCallback(
    (updatedPilotRegions) => queryClient.setQueryData(
      LEAD_ORGANIZER_REGIONS_QUERY_KEY,
      updatedPilotRegions,
    ),
    [queryClient],
  );

  const {
    mutate: addRegion, isPending: isAdding, error: addError, reset: resetAdd,
  } = useMutation({
    mutationFn: createLeadOrganizerRegion,
    onSuccess: (updatedPilotRegions) => {
      replacePilotRegions(updatedPilotRegions);
      setSelectedRegion(null);
      setEffectiveDate(null);
    },
  });

  const {
    mutate: removeRegion, isPending: isRemoving, error: removeError, reset: resetRemove,
  } = useMutation({
    mutationFn: deleteLeadOrganizerRegion,
    onSuccess: replacePilotRegions,
    onSettled: () => setRegionIdToRemove(null),
  });

  const sortedPilotRegions = useMemo(
    () => Object.entries(pilotRegions ?? {})
      .map(([regionId, pilotRegion]) => ({ regionId, ...pilotRegion }))
      .toSorted((a, b) => regionName(a.regionId).localeCompare(regionName(b.regionId))),
    [pilotRegions],
  );

  // Only the latest action's error is shown, so clear the other action's error when starting one.
  const onAddRegion = useCallback(() => {
    resetRemove();
    addRegion({ regionId: regionIdFromSelection(selectedRegion), effectiveDate });
  }, [resetRemove, addRegion, selectedRegion, effectiveDate]);

  const onConfirmRemove = useCallback(() => {
    resetAdd();
    removeRegion({ regionId: regionIdToRemove });
  }, [resetAdd, removeRegion, regionIdToRemove]);

  const onCancelRemove = useCallback(() => setRegionIdToRemove(null), []);

  if (isLoading) return <Loading />;
  if (isError) return <Errored />;

  const mutationError = addError ?? removeError;

  return (
    <>
      <p>
        Competitions in these countries and continents that start on or after the effective date
        show the Lead Organizer field.
      </p>
      {mutationError && <Message negative content={errorMessage(mutationError)} />}
      <Table celled>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Region</Table.HeaderCell>
            <Table.HeaderCell>Effective date</Table.HeaderCell>
            <Table.HeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {sortedPilotRegions.map((pilotRegion) => (
            <Table.Row key={pilotRegion.regionId}>
              <Table.Cell>{regionName(pilotRegion.regionId)}</Table.Cell>
              <Table.Cell>{pilotRegion.effective_date}</Table.Cell>
              <Table.Cell collapsing>
                <Icon
                  name="trash"
                  link
                  onClick={() => setRegionIdToRemove(pilotRegion.regionId)}
                />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      <Form onSubmit={onAddRegion}>
        <RegionSelector
          label="Add a country or continent"
          nullable
          region={selectedRegion}
          onRegionChange={setSelectedRegion}
        />
        <Form.Field
          label="Effective date"
          control={UtcDatePicker}
          dateFormatOverride="yyyy-MM-dd"
          isoDate={effectiveDate}
          onChange={setEffectiveDate}
        />
        <Button
          type="submit"
          loading={isAdding}
          disabled={!selectedRegion || !effectiveDate || isAdding}
        >
          Add region
        </Button>
      </Form>
      <Confirm
        open={regionIdToRemove !== null}
        content="Competitions in this region will no longer show the Lead Organizer field. Remove it?"
        confirmButton={<Button negative loading={isRemoving} disabled={isRemoving}>Remove</Button>}
        onCancel={onCancelRemove}
        onConfirm={onConfirmRemove}
      />
    </>
  );
}
