import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { DraftFormScreen } from '../../../components/drafts/DraftFormScreen';

export default function EditDraftScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DraftFormScreen draftId={id} />;
}
