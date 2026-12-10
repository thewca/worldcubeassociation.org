import React from 'react';
import WCAQueryClientProvider from '../lib/providers/WCAQueryClientProvider';
import ConfirmProvider from '../lib/providers/ConfirmProvider';
import EditUserWcaId from '../components/EditUser/EditUserWcaId';

export default function Wrapper({ userId }) {
  return (
    <WCAQueryClientProvider>
      <ConfirmProvider>
        <EditUserWcaId userId={userId} />
      </ConfirmProvider>
    </WCAQueryClientProvider>
  );
}
