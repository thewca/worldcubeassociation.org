import React from 'react';
import SingleEntryTable from '../Panel/SingleEntryTable';
import ScrambleRow, { getScrambleLines } from './ScrambleRow';
import ScrambleRowHeader from './ScrambleRowHeader';

function SingleScrambleRow({ dataItem }) {
  return (
    <ScrambleRow
      scramble={dataItem}
      groupRowSpan={getScrambleLines(dataItem).length}
      adminMode={false}
      singleRowOverride
    />
  );
}

function ShowSingleScramble({ dataItem }) {
  return (
    <SingleEntryTable
      dataItem={dataItem}
      HeaderComponent={ScrambleRowHeader}
      RowComponent={SingleScrambleRow}
      moreClassNames="event-scrambles"
    />
  );
}

export default ShowSingleScramble;
