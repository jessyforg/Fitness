export type SessionStatus = 'in_progress' | 'completed' | 'discarded';

export type Session = {
  id: string;
  activityTypeId: string;
  status: SessionStatus;
  title: string;
  startedAt: number;
  endedAt: number | null;
  localDate: string;
  durationS: number | null;
  notes: string | null;
};
