import { backupCounts, checkBackup, type SchemaShape } from './backup';
import { csvField, toCsv } from './csv';

const schema: SchemaShape = {
  version: 7,
  tables: { sessions: ['id', 'title', 'duration_s'], goals: ['id', 'kind'] },
};

const valid = {
  app: 'galaw',
  format: 1,
  schemaVersion: 7,
  exportedAt: 1,
  tables: { sessions: [{ id: 'a', title: 'Run, easy', duration_s: 60 }], goals: [] },
};

const check = (o: unknown) => checkBackup(JSON.stringify(o), schema);

describe('checkBackup', () => {
  test('a backup made before the rename (app "fittrack") still passes', () => {
    expect(check({ ...valid, app: 'fittrack' }).ok).toBe(true);
  });

  test('a well-formed backup passes and reports counts', () => {
    const result = check(valid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(backupCounts(result.backup)).toEqual({ sessions: 1, goals: 0 });
  });

  test.each([
    ['not JSON', '{oops', /not valid JSON/],
    ['another app', JSON.stringify({ ...valid, app: 'other' }), /not a Galaw backup/],
    ['another format', JSON.stringify({ ...valid, format: 2 }), /different version/],
    ['a newer schema', JSON.stringify({ ...valid, schemaVersion: 8 }), /newer version/],
    [
      'a version before backups existed',
      JSON.stringify({ ...valid, schemaVersion: 6 }),
      /unknown schema version/,
    ],
    [
      'a missing table',
      JSON.stringify({ ...valid, tables: { sessions: [] } }),
      /goals table is missing/,
    ],
    [
      'an unknown table',
      JSON.stringify({ ...valid, tables: { ...valid.tables, hacks: [] } }),
      /unknown table/,
    ],
    [
      'an unknown column',
      JSON.stringify({ ...valid, tables: { ...valid.tables, goals: [{ id: 'g', evil: 1 }] } }),
      /unknown column \(goals.evil\)/,
    ],
    [
      'a nested value',
      JSON.stringify({ ...valid, tables: { ...valid.tables, goals: [{ id: { a: 1 } }] } }),
      /damaged \(goals.id\)/,
    ],
    ['an array', '[]', /not a Galaw backup/],
  ])('rejects %s', (_label, text, reason) => {
    const result = checkBackup(text, schema);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(reason);
  });

  test('an older backup passes with its own tables; values are still checked', () => {
    const newer: SchemaShape = { version: 9, tables: { ...schema.tables, extra: ['id'] } };
    const old = { ...valid, tables: { ...valid.tables, retired: [{ id: 'r', gone: 1 }] } };
    expect(checkBackup(JSON.stringify(old), newer).ok).toBe(true);
    const bad = { ...valid, tables: { goals: [{ id: [1] }] } };
    const result = checkBackup(JSON.stringify(bad), newer);
    expect(result).toEqual({ ok: false, reason: 'This backup is damaged (goals.id).' });
  });
});

describe('csv', () => {
  test.each([
    [null, ''],
    [12.5, '12.5'],
    ['plain', 'plain'],
    ['a, b', '"a, b"'],
    ['say "hi"', '"say ""hi"""'],
    ['two\nlines', '"two\nlines"'],
  ])('%p → %p', (value, expected) => {
    expect(csvField(value)).toBe(expected);
  });

  test('a document has a BOM, a header and CRLF lines', () => {
    expect(toCsv(['a', 'b'], [[1, 'x,y']])).toBe('﻿a,b\r\n1,"x,y"\r\n');
  });
});
