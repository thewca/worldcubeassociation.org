import React from 'react';
import _ from 'lodash';

import ScrambleRow, { getScrambleLines } from './ScrambleRow';

function ScrambleRowBody({ round, adminMode }) {
  const scramblesByGroupId = Object.values(_.groupBy(round.scrambles, 'group_id'));

  return (
    <>
      {scramblesByGroupId.flatMap((group) => {
        const groupRowSpan = group.reduce(
          (rowCount, scramble) => rowCount + getScrambleLines(scramble).length,
          0,
        );

        return group.map((scramble) => (
          <ScrambleRow
            key={scramble.id}
            scramble={scramble}
            groupRowSpan={groupRowSpan}
            adminMode={adminMode}
          />
        ));
      })}
    </>
  );
}

export default ScrambleRowBody;
