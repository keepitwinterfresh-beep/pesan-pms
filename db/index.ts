import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';
import { join, dirname } from 'path';
import { existsSync, mkdirSync } from 'fs';

// Determine database path - use data directory in Docker environment
const dbPath = process.env.PESAN_PMS_DATA_DIR
  ? join(process.env.PESAN_PMS_DATA_DIR, 'pesan-pms.db')
  : process.env.NODE_ENV === 'production'
    ? join(process.cwd(), 'data', 'pesan-pms.db')
    : 'pesan-pms.db';

// Ensure the data directory exists
const dataDir = dirname(dbPath);
if (!existsSync(dataDir)) {
  try {
    mkdirSync(dataDir, { recursive: true });
    console.log(`Created data directory at ${dataDir}`);
  } catch (error) {
    console.error(`Failed to create data directory: ${error}`);
    // Don't throw, let the Database constructor handle it
  }
}

// Initialize SQLite database with robust error handling
let sqlite;
try {
  // Set journaling mode to WAL for better performance and reliability
  sqlite = new Database(dbPath, {
    verbose: console.log
  });

  // Run PRAGMA statements for better performance
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('synchronous = NORMAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
      property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
      customer_id TEXT REFERENCES guests(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      description TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sales_user_id_idx ON sales(user_id);
  `);
  if (sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'rooms'").get()) {
    sqlite.exec(`
      UPDATE rooms SET status = 'vacant_clean' WHERE status = 'available';
      UPDATE rooms SET status = 'occupied' WHERE status IN ('occupied_clean', 'occupied_dirty');
    `);
  }
  if (sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'bookings'").get()) {
    const hasBookingSource = sqlite
      .prepare("SELECT 1 FROM pragma_table_info('bookings') WHERE name = 'source'")
      .get();
    if (!hasBookingSource) {
      sqlite.exec("ALTER TABLE bookings ADD COLUMN source TEXT NOT NULL DEFAULT 'direct'");
    }
  }

  console.log(`Successfully connected to SQLite database at ${dbPath}`);
} catch (error) {
  console.error(`Failed to initialize SQLite database: ${error}`);
  throw error; // Re-throw to fail fast
}

// Initialize Drizzle ORM
export const db = drizzle(sqlite, { schema });

// Export schema for use in other files
export { schema };
