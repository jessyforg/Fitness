import { router } from 'expo-router';
import { ChevronRight, ListChecks, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup, EmptyState } from '@/components';
import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  iconSize,
  ListRow,
  Screen,
  spacing,
  useColors,
  Text,
} from '@/design';
import { addDays } from '@/domain/dates';
import { LibraryEntryCard } from '@/features/catalog';
import { useToday } from '@/features/sessions';

import { relativeDay } from './format';
import {
  getActiveProgram,
  listPrograms,
  stopProgram,
  type ProgramEquipment,
  type ProgramLevel,
} from './programRepository';
import { listRoutines } from './routineRepository';
import { listScheduled } from './scheduleRepository';

const LEVELS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
];
const DAYS = [
  { value: '3', label: '3' },
  { value: '4', label: '4' },
];
const EQUIPMENT = [
  { value: 'none', label: 'None' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'gym', label: 'Gym' },
];
const LEVEL_LABEL: Record<ProgramLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const toggle = <T,>(current: T | undefined, value: T) => (current === value ? undefined : value);

export default function PlansScreen() {
  const [tab, setTab] = useState<'programs' | 'routines'>('programs');
  return (
    <Screen title="Plans">
      {/* First on the tab: the long program list used to push it out of sight. */}
      <LibraryEntryCard />
      <View style={styles.tabs}>
        <Chip label="Programs" selected={tab === 'programs'} onPress={() => setTab('programs')} />
        <Chip
          label="My routines"
          selected={tab === 'routines'}
          onPress={() => setTab('routines')}
        />
      </View>
      {tab === 'programs' ? <Programs /> : <Routines />}
    </Screen>
  );
}

function Programs() {
  const colors = useColors();
  const [level, setLevel] = useState<ProgramLevel>();
  const [days, setDays] = useState<number>();
  const [equipment, setEquipment] = useState<ProgramEquipment>();
  const programs = useQuery(
    (db) => listPrograms(db, { level, daysPerWeek: days, equipment }),
    [level, days, equipment],
    ['programs'],
  );

  return (
    <>
      <ActiveProgramCard />
      <ChipGroup
        label="Level"
        scroll
        options={LEVELS}
        selected={level ? [level] : []}
        accessibilityPrefix="Level: "
        onToggle={(v) => setLevel(toggle(level, v as ProgramLevel))}
      />
      <ChipGroup
        label="Days a week"
        scroll
        options={DAYS}
        selected={days ? [String(days)] : []}
        accessibilityPrefix="Days a week: "
        onToggle={(v) => setDays(toggle(days, Number(v)))}
      />
      <ChipGroup
        label="Equipment"
        scroll
        options={EQUIPMENT}
        selected={equipment ? [equipment] : []}
        accessibilityPrefix="Equipment: "
        onToggle={(v) => setEquipment(toggle(equipment, v as ProgramEquipment))}
      />
      <Card padded={false} style={styles.list}>
        {(programs.data ?? []).map((p) => (
          <ListRow
            key={p.id}
            title={p.name}
            subtitle={`${LEVEL_LABEL[p.level]} · ${p.daysPerWeek} days a week · ${p.durationWeeks} weeks`}
            right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
            onPress={() => router.push({ pathname: '/program/[id]', params: { id: p.id } })}
          />
        ))}
        {programs.data && programs.data.length === 0 ? (
          <Text color="textSecondary" style={styles.empty}>
            No programs match these filters.
          </Text>
        ) : null}
      </Card>
    </>
  );
}

function ActiveProgramCard() {
  const db = useDb();
  const todayDate = useToday();
  const data = useQuery(
    async (d) => {
      const active = await getActiveProgram(d);
      if (!active) return null;
      const from = todayDate;
      const upcoming = (await listScheduled(d, from, addDays(from, 30))).filter(
        (s) => s.status === 'planned',
      );
      return { active, upcoming: upcoming.slice(0, 3), from };
    },
    [todayDate],
    ['programs', 'scheduled_activities'],
  );
  const [confirm, setConfirm] = useState(false);
  if (!data.data) return null;
  const { active, upcoming, from } = data.data;

  return (
    <Card style={styles.card}>
      <Text variant="label" color="accent" accessibilityRole="header">
        Active program
      </Text>
      <Text variant="heading">{active.name}</Text>
      {upcoming.length > 0 ? (
        upcoming.map((s) => (
          <Text
            key={s.id}
            color="textSecondary"
          >{`${relativeDay(s.localDate, from)} · ${s.routineName}`}</Text>
        ))
      ) : (
        <Text color="textSecondary">No more planned sessions.</Text>
      )}
      <Button label="Stop program" variant="ghost" onPress={() => setConfirm(true)} />
      <ConfirmDialog
        visible={confirm}
        title="Stop this program?"
        message="Planned sessions from today are removed. Sessions you have done are kept."
        confirmLabel="Stop program"
        destructive
        onConfirm={() => {
          setConfirm(false);
          void stopProgram(db, todayDate, Date.now());
        }}
        onCancel={() => setConfirm(false)}
      />
    </Card>
  );
}

function Routines() {
  const colors = useColors();
  const routines = useQuery((db) => listRoutines(db), [], ['routines']);
  return (
    <>
      <Button
        label="New routine"
        icon={Plus}
        variant="secondary"
        onPress={() => router.push('/routine/new')}
      />
      {routines.data && routines.data.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No routines yet"
          message="Create your own, or start a program to get its routines."
        />
      ) : (
        <Card padded={false} style={styles.list}>
          {(routines.data ?? []).map((r) => (
            <ListRow
              key={r.id}
              title={r.name}
              subtitle={`${r.activityName} · ${r.itemCount} ${r.itemCount === 1 ? 'item' : 'items'}`}
              right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
              onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })}
            />
          ))}
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.xs },
  card: { gap: spacing.sm },
  list: { paddingHorizontal: spacing.lg },
  empty: { paddingVertical: spacing.lg },
});
