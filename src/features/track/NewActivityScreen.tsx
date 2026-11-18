import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { ChipGroup } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, Screen, Text, TextField } from '@/design';
import { createCustomActivityType, listCategories } from '@/features/catalog';
import { ActiveSessionError, startSession } from '@/features/sessions';

const DISTANCE = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

/** A user-defined activity type, started as soon as it is saved. */
export default function NewActivityScreen() {
  const db = useDb();
  const categories = useQuery((d) => listCategories(d), [], ['activity_categories']);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<string>();
  const [distance, setDistance] = useState<'yes' | 'no'>('no');
  const [errors, setErrors] = useState<{ name?: string; categoryId?: string; form?: string }>({});
  const saving = useRef(false);

  const options = (categories.data ?? []).map((c) => ({ value: c.id, label: c.name }));
  const chosen = categoryId ?? categories.data?.find((c) => c.key === 'sports_other')?.id ?? '';

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    setErrors({});
    try {
      const result = await createCustomActivityType(db, {
        name,
        categoryId: chosen,
        supportsDistance: distance === 'yes',
      });
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      try {
        const session = await startSession(db, { activityTypeId: result.id, now: currentTime() });
        router.replace({ pathname: '/session/[id]', params: { id: session.id } });
      } catch (e) {
        // Saved, but another session is running: go back to Track, where it now appears.
        if (e instanceof ActiveSessionError) router.back();
        else throw e;
      }
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : String(e) });
    } finally {
      saving.current = false;
    }
  };

  return (
    <Screen bottomSafeArea>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        maxLength={60}
        error={errors.name}
      />
      <ChipGroup
        label="Category"
        options={options}
        selected={chosen ? [chosen] : []}
        accessibilityPrefix="Category: "
        onToggle={setCategoryId}
        error={errors.categoryId}
      />
      <ChipGroup
        label="Records distance?"
        options={DISTANCE}
        selected={[distance]}
        accessibilityPrefix="Records distance: "
        onToggle={(v) => setDistance(v as 'yes' | 'no')}
      />
      {errors.form ? (
        <Text color="danger" accessibilityRole="alert">
          {errors.form}
        </Text>
      ) : null}
      <Button label="Save and start" onPress={() => void save()} />
    </Screen>
  );
}
