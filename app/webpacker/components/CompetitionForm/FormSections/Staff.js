import React from 'react';
import { InputRadioUser, InputString, InputUsers } from '../../wca/FormBuilder/input/FormInputs';
import SubSection from '../../wca/FormBuilder/SubSection';
import { useFormObject, useFormValue } from '../../wca/FormBuilder/provider/FormObjectProvider';
import { useStore } from '../../../lib/providers/StoreProvider';
import { countries } from '../../../lib/wca-data.js.erb';

// Keep in sync with Competition#lead_organizer_enabled?, mirrored here to follow unsaved edits.
function isInLeadOrganizerPilot(leadOrganizerRegionsById, countryId, startDate) {
  if (!startDate) return false;

  const regionTypesById = {
    [countryId]: 'Country',
    [countries.byId[countryId]?.continentId]: 'Continent',
  };

  return Object.entries(regionTypesById).some(([regionId, regionType]) => {
    const pilotRegion = leadOrganizerRegionsById[regionId];

    return pilotRegion?.type === regionType && startDate >= pilotRegion.effective_date;
  });
}

export default function Staff() {
  const { leadOrganizerRegionsById } = useStore();
  const { startDate, venue: { countryId } } = useFormObject();

  const appointedDelegateIds = useFormValue('staffDelegateIds', ['staff']);
  const organizerIds = useFormValue('organizerIds', ['staff']);

  const isCompetitionInLeadOrganizerPilot = isInLeadOrganizerPilot(
    leadOrganizerRegionsById,
    countryId,
    startDate,
  );

  return (
    <SubSection section="staff">
      <InputUsers id="staffDelegateIds" delegateOnly required ignoreDisabled />
      {appointedDelegateIds.length > 0 && (
        <InputRadioUser id="leadDelegateId" required options={appointedDelegateIds} />
      )}
      <InputUsers id="traineeDelegateIds" traineeOnly ignoreDisabled />
      <InputUsers id="organizerIds" required ignoreDisabled />
      {isCompetitionInLeadOrganizerPilot && organizerIds.length > 0 && (
        <InputRadioUser id="leadOrganizerId" required options={organizerIds} />
      )}
      <InputString id="contact" mdHint ignoreDisabled />
    </SubSection>
  );
}
