import React from 'react';
import GenderSelector from '../../wca/GenderSelector';

export default function EditGenderField({ value, onValueChange }) {
  return (
    <GenderSelector
      name="gender"
      gender={value}
      onChange={onValueChange}
    />
  );
}
