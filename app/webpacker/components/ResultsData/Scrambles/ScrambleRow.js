import React from 'react';
import { Icon, Table } from 'semantic-ui-react';

import { editScrambleUrl } from '../../../lib/requests/routes.js.erb';

import '../../../stylesheets/competition_results.scss';

const MULTI_BLIND_EVENTS = ['333mbf', '333mbo'];

export function getScrambleLines(scramble) {
  return MULTI_BLIND_EVENTS.includes(scramble.event_id)
    ? scramble.scramble.split(/\r?\n/)
    : [scramble.scramble];
}

function ScrambleRow({
  scramble, groupRowSpan, adminMode, singleRowOverride = false,
}) {
  const {
    id, is_extra: isExtra, group_id: groupId, scramble_num: scrambleNum,
  } = scramble;
  const scrambleLines = getScrambleLines(scramble);

  return scrambleLines.map((scrambleLine, index) => (
    <Table.Row key={`${id}-${index}`}>
      {index === 0 && (singleRowOverride || (scrambleNum === 1 && !isExtra)) && (
        <Table.Cell
          textAlign="center"
          rowSpan={singleRowOverride ? scrambleLines.length : groupRowSpan}
        >
          {groupId}
        </Table.Cell>
      )}
      {index === 0 && (
        <Table.Cell rowSpan={scrambleLines.length}>
          {isExtra ? 'Extra ' : ''}
          {scrambleNum}
          {adminMode && (
            <a href={editScrambleUrl(id)} aria-label="Edit" role="menuitem" className="edit-link">
              <Icon name="pencil" />
            </a>
          )}
        </Table.Cell>
      )}
      <Table.Cell className="prewrap">{scrambleLine}</Table.Cell>
    </Table.Row>
  ));
}

export default ScrambleRow;
