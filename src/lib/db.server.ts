import { Pool } from "pg";

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function getPool(): Pool | null {
  const url = process.env["DATABASE_URL"];
  if (!url) return null;

  if (!pool) {
    const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
    pool = new Pool({
      connectionString: url,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

export async function ensureDb(): Promise<Pool | null> {
  const p = getPool();
  if (!p) return null;

  if (!schemaReady) {
    schemaReady = (async () => {
      await p.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          provider TEXT NOT NULL,
          password_hash TEXT,
          is_pro BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE users ADD COLUMN IF NOT EXISTS is_pro BOOLEAN NOT NULL DEFAULT FALSE;

        CREATE TABLE IF NOT EXISTS conversations (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          title TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS messages (
          id BIGSERIAL PRIMARY KEY,
          conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          text TEXT NOT NULL,
          media_kind TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS farm_profiles (
          user_id TEXT PRIMARY KEY,
          farm_name TEXT NOT NULL DEFAULT '',
          pond_image TEXT,
          pond_count TEXT,
          fish_count TEXT,
          fish_names TEXT,
          fish_stock JSONB,
          restocked_at TEXT,
          latitude DOUBLE PRECISION,
          longitude DOUBLE PRECISION,
          location_label TEXT,
          onboarded BOOLEAN NOT NULL DEFAULT TRUE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE farm_profiles ADD COLUMN IF NOT EXISTS fish_stock JSONB;
        ALTER TABLE farm_profiles ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
        ALTER TABLE farm_profiles ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
        ALTER TABLE farm_profiles ADD COLUMN IF NOT EXISTS location_label TEXT;
        ALTER TABLE farm_profiles ADD COLUMN IF NOT EXISTS profile_image TEXT;

        CREATE TABLE IF NOT EXISTS diagnoses (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          has_image BOOLEAN NOT NULL DEFAULT FALSE,
          result TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_diagnoses_user
          ON diagnoses (user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS broadcast_notifications (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          url TEXT NOT NULL DEFAULT '/',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS products (
          id TEXT PRIMARY KEY,
          seller_id TEXT NOT NULL,
          seller_name TEXT NOT NULL,
          name TEXT NOT NULL,
          price TEXT NOT NULL,
          description TEXT NOT NULL,
          phone TEXT NOT NULL DEFAULT '',
          images JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE products ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';

        CREATE INDEX IF NOT EXISTS idx_products_created
          ON products (created_at DESC);

        CREATE INDEX IF NOT EXISTS idx_products_seller
          ON products (seller_id, created_at DESC);

        CREATE INDEX IF NOT EXISTS idx_conversations_user_updated
          ON conversations (user_id, updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_messages_conversation
          ON messages (conversation_id, id ASC);
        CREATE TABLE IF NOT EXISTS push_subscriptions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          endpoint TEXT NOT NULL UNIQUE,
          p256dh TEXT NOT NULL,
          auth TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
          ON push_subscriptions (user_id);
      `);
    })().catch(err => {
      schemaReady = null;
      throw err;
    });
  }

  await schemaReady;
  return p;
}
