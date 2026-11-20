import type { Migration } from '../driver';

const LONG_KM = [2, 2.5, 3, 3.5, 4, 4, 4.5, 5];

/**
 * Cardio targets on sessions started from a routine, and gentler built-in program content
 * after review (applied to built-in rows only; adopted copies keep what the user has).
 */
export const cardioTargetsAndProgramContent: Migration = {
  version: 7,
  name: 'cardio targets and program content',
  up: async (db) => {
    const columns = await db.all<{ name: string }>('PRAGMA table_info(cardio_details)');
    if (!columns.some((c) => c.name === 'target_duration_s')) {
      await db.exec(`
        ALTER TABLE cardio_details ADD COLUMN target_duration_s INTEGER CHECK (target_duration_s > 0);
        ALTER TABLE cardio_details ADD COLUMN target_distance_m INTEGER CHECK (target_distance_m > 0);
      `);
    }

    // 5K Preparation: easier first runs, and the weekly long run named for what it is.
    const easy: [slug: string, name: string, seconds: number][] = [
      ['5k-easy-20', 'Easy run (15 min)', 15 * 60],
      ['5k-easy-25', 'Easy run (20 min)', 20 * 60],
    ];
    for (const [slug, name, seconds] of easy) {
      const id = `builtin:routine:${slug}`;
      await db.run('UPDATE routines SET name = ? WHERE id = ? AND is_builtin = 1', [name, id]);
      await db.run('UPDATE routine_items SET target_duration_s = ? WHERE routine_id = ?', [
        seconds,
        id,
      ]);
    }
    for (const [i, km] of LONG_KM.entries()) {
      await db.run('UPDATE routines SET name = ? WHERE id = ? AND is_builtin = 1', [
        `Distance run, week ${i + 1} (${km} km)`,
        `builtin:routine:5k-long-week-${i + 1}`,
      ]);
    }
    await db.run('UPDATE programs SET description = ? WHERE id = ? AND is_builtin = 1', [
      'Eight weeks of three runs a week: two easy runs and a distance run that grows from 2 km to 5 km. Walk breaks are always fine.',
      'builtin:program:5k-preparation',
    ]);

    // Linear 3×5 progression is a novice plan.
    await db.run("UPDATE programs SET level = 'beginner' WHERE id = ? AND is_builtin = 1", [
      'builtin:program:strength-development',
    ]);

    // Rows under a table can tip it.
    await db.run('UPDATE routines SET description = ? WHERE id = ? AND is_builtin = 1', [
      'Choose an easier version (knee or incline push-ups, a higher bar for rows) whenever you cannot finish the minimum reps with good form. For rows, use a fixed bar or rings, or a heavy table that cannot tip.',
      'builtin:routine:bodyweight-full-body',
    ]);
    await db.run('UPDATE programs SET description = ? WHERE id = ? AND is_builtin = 1', [
      'Three full-body sessions a week with no equipment beyond a fixed bar, rings or a heavy table that cannot tip, for rows.',
      'builtin:program:bodyweight-training',
    ]);
  },
};
