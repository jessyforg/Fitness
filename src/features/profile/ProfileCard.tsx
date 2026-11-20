import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ChipGroup } from '@/components';
import { useDb, useQuery } from '@/db';
import { Card, NumberField, spacing, Text, TextField } from '@/design';
import { EQUIPMENT, EQUIPMENT_LABELS } from '@/domain/catalog';
import {
  FITNESS_LEVEL_LABELS,
  FITNESS_LEVELS,
  heightFromMm,
  heightToMm,
  OBJECTIVE_LABELS,
  OBJECTIVES,
  type FitnessLevel,
} from '@/domain/profile';
import { listCategories } from '@/features/catalog';
import { useDebouncedCommit } from '@/lib/useDebouncedCommit';

import { getPreferences } from './preferencesRepository';
import { getProfile, updateProfile, type Profile, type ProfilePatch } from './profileRepository';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/** Name, level, height and what you train for. Every change saves at once. */
export function ProfileCard() {
  const profile = useQuery((db) => getProfile(db), [], ['user_profile', 'profile_preferences']);
  if (!profile.data) return null;
  return <ProfileForm profile={profile.data} />;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const db = useDb();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const categories = useQuery((d) => listCategories(d), [], ['activity_categories']);
  const [name, setName] = useState(profile.displayName ?? '');
  const [error, setError] = useState<string>();
  const unit = prefs.data?.distanceUnit ?? 'km';

  const save = (patch: ProfilePatch) => {
    setError(undefined);
    updateProfile(db, patch, currentTime()).catch((e: unknown) =>
      setError(e instanceof Error ? e.message : String(e)),
    );
  };
  const nameCommit = useDebouncedCommit((text) => save({ displayName: text }));

  return (
    <Card style={styles.card}>
      <TextField
        label="Name"
        value={name}
        maxLength={60}
        onChangeText={(text) => {
          setName(text);
          nameCommit.change(text);
        }}
        onBlur={nameCommit.flush}
      />
      <ChipGroup
        label="Fitness level"
        options={FITNESS_LEVELS.map((l) => ({ value: l, label: FITNESS_LEVEL_LABELS[l] }))}
        selected={profile.fitnessLevel ? [profile.fitnessLevel] : []}
        onToggle={(v) =>
          save({ fitnessLevel: profile.fitnessLevel === v ? null : (v as FitnessLevel) })
        }
      />
      <NumberField
        label="Height"
        unit={unit === 'km' ? 'cm' : 'in'}
        accessibilityLabel={`Height in ${unit === 'km' ? 'cm' : 'in'}`}
        value={
          profile.heightMm === null
            ? null
            : Math.round(heightFromMm(profile.heightMm, unit) * 10) / 10
        }
        decimals={1}
        min={0}
        max={300}
        commitOnBlur
        onChange={(v) => save({ heightMm: v === null ? null : heightToMm(v, unit) })}
      />
      {error ? (
        <Text color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <ChipGroup
        label="What you train for"
        options={OBJECTIVES.map((o) => ({ value: o, label: OBJECTIVE_LABELS[o] }))}
        selected={profile.objectives}
        onToggle={(v) => save({ objectives: toggle(profile.objectives, v) })}
      />
      <ChipGroup
        label="Favourite activities"
        options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
        selected={profile.preferredCategories}
        onToggle={(v) => save({ preferredCategories: toggle(profile.preferredCategories, v) })}
      />
      <ChipGroup
        label="Equipment you have"
        options={EQUIPMENT.map((e) => ({ value: e, label: EQUIPMENT_LABELS[e] }))}
        selected={profile.equipment}
        onToggle={(v) => save({ equipment: toggle(profile.equipment, v) })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
});
