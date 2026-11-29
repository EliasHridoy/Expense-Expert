import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ShoppingFormScreen } from '../../components/shopping/ShoppingFormScreen';

export default function EditShoppingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ShoppingFormScreen listId={id} />;
}
