/**
 * The only database surface repositories see. The app implements it with expo-sqlite;
 * tests implement it with node:sqlite, so the same SQL and migrations run in both.
 */
export type SqlValue = string | number | null;

export interface Db {
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  get<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  /** Runs one or more statements without parameters (DDL, pragmas). */
  exec(sql: string): Promise<void>;
  /** Runs `fn` atomically. A transaction started inside another joins the outer one. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

export type Migration = {
  version: number;
  name: string;
  up: (db: Db) => Promise<void>;
};
