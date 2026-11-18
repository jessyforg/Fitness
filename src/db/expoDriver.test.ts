jest.unmock('@/db/expoDriver');

const mockSqlite = {
  execAsync: jest.fn(async () => {}),
  runAsync: jest.fn(async () => ({ changes: 0, lastInsertRowId: 0 })),
  getFirstAsync: jest.fn(async () => null),
  getAllAsync: jest.fn(async () => []),
};
const mockOpenDatabaseAsync = jest.fn();
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: (...args: unknown[]) => mockOpenDatabaseAsync(...args),
}));

// eslint-disable-next-line import/first
import { openExpoDb, resetExpoDbForTests } from './expoDriver';

beforeEach(() => {
  mockOpenDatabaseAsync.mockReset();
  resetExpoDbForTests();
});

test('opening twice reuses the same connection', async () => {
  mockOpenDatabaseAsync.mockResolvedValue(mockSqlite);
  const first = await openExpoDb();
  const second = await openExpoDb();
  expect(second).toBe(first);
  expect(mockOpenDatabaseAsync).toHaveBeenCalledTimes(1);
  expect(mockSqlite.execAsync).toHaveBeenCalledWith(expect.stringContaining('foreign_keys = ON'));
});

test('a failed open can be retried', async () => {
  mockOpenDatabaseAsync.mockRejectedValueOnce(new Error('locked')).mockResolvedValue(mockSqlite);
  await expect(openExpoDb()).rejects.toThrow('locked');
  await expect(openExpoDb()).resolves.toBeDefined();
  expect(mockOpenDatabaseAsync).toHaveBeenCalledTimes(2);
});
