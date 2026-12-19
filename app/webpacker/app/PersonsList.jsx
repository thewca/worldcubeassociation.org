import React, { useState } from 'react';
import {
  Header, Input, Pagination, Segment, Table,
} from 'semantic-ui-react';
import 'semantic-css/progress';
import { useQuery } from '@tanstack/react-query';
import I18n from '../lib/i18n';
import useDebounce from '../lib/hooks/useDebounce';
import { getPersons } from '../components/Persons/api/getPersons';
import Errored from '../components/Requests/Errored';
import WCAQueryClientProvider from '../lib/providers/WCAQueryClientProvider';
import { personUrl } from '../lib/requests/routes.js.erb';
import { countries } from '../lib/wca-data.js.erb';
import RegionSelector, { ALL_REGIONS_VALUE } from '../components/wca/RegionSelector';
import useInputState from '../lib/hooks/useInputState';

export default function Wrapper() {
  return (
    <WCAQueryClientProvider>
      <PersonList />
    </WCAQueryClientProvider>
  );
}

function PersonList() {
  const [query, setQuery] = useInputState('');
  const [region, setRegion] = useInputState(ALL_REGIONS_VALUE);

  return (
    <>
      <Header>
        {I18n.t('layouts.navigation.persons')}
      </Header>
      <RegionSelector region={region} onRegionChange={setRegion} />
      <Input type="text" placeholder={I18n.t('persons.index.name_or_wca_id')} value={query} onChange={setQuery} />
      <PersonResults query={query} region={region} />
    </>
  );
}

function PersonResults({ query, region }) {
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(query, 600);

  const { data, isLoading, error } = useQuery({
    queryKey: ['persons', debouncedSearch, region, page],
    queryFn: () => getPersons(page, countries.byIso2[region]?.id ?? region, debouncedSearch),
  });

  if (isLoading) {
    return (
      <Segment basic vertical>
        {/* Let the bar set the track height instead of Bootstrap's fixed .progress height. */}
        <div
          className="ui tiny black sliding indeterminate progress"
          style={{ height: 'auto' }}
          role="progressbar"
          aria-label={I18n.t('layouts.navigation.persons')}
        >
          <div className="bar" />
        </div>
      </Segment>
    );
  }
  if (error) return <Errored error={error} />;

  return (
    <>
      <Table striped>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>
              {I18n.t('persons.index.name')}
            </Table.HeaderCell>
            <Table.HeaderCell>
              {I18n.t('common.user.wca_id')}
            </Table.HeaderCell>
            <Table.HeaderCell>
              {I18n.t('persons.index.country')}
            </Table.HeaderCell>
            <Table.HeaderCell>
              {I18n.t('layouts.navigation.competitions')}
            </Table.HeaderCell>
            <Table.HeaderCell>
              {I18n.t('persons.index.podiums')}
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {data.rows.length === 0 ? (
            <Table.Row>
              <Table.Cell>{I18n.t('persons.index.no_persons_found')}</Table.Cell>
            </Table.Row>
          ) : data.rows.map((row) => (
            <Table.Row key={row.wca_id}>
              <Table.Cell>
                <a href={personUrl(row.wca_id)}>{row.name}</a>
              </Table.Cell>
              <Table.Cell>
                {row.wca_id}
              </Table.Cell>
              <Table.Cell>
                {countries.byIso2[row.country].name}
              </Table.Cell>

              <Table.Cell>
                {row.competitions_count}
              </Table.Cell>
              <Table.Cell>
                {row.podiums_count}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      <Pagination
        defaultActivePage={page}
        totalPages={Math.ceil(data.total / 10)}
        onPageChange={(e, p) => setPage(p.activePage)}
      />
    </>
  );
}
