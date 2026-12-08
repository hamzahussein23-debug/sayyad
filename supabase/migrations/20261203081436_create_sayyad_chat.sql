/*
# Create sayyad_chat chat table

1. New Tables
- `sayyad_chat`: messages for the SAYYAD fishermen chat room
  - `id` (uuid, primary key, default gen_random_uuid())
  - `nickname` (text, not null) — sender display name (e.g. صياد-1234)
  - `city` (text, not null) — city the message belongs to (portsudan / khartoum / kosti)
  - `message` (text, not null) — chat message text
  - `created_at` (timestamptz, default now())
2. Security
- Enable RLS on `sayyad_chat`.
- Grant SELECT, INSERT to `anon` + `authenticated` (no sign-in in this app, chat is shared/public by design).
- Allow anon + authenticated to read and insert messages; no update/delete so messages cannot be altered.
3. Realtime
- Add the table to the supabase_realtime publication so the browser receives live messages.
*/

CREATE TABLE IF NOT EXISTS sayyad_chat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nickname text NOT NULL,
  city text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE sayyad_chat ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON sayyad_chat TO anon, authenticated;

DROP POLICY IF EXISTS "anyone can read chat" ON sayyad_chat;
CREATE POLICY "anyone can read chat" ON sayyad_chat
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anyone can send chat" ON sayyad_chat;
CREATE POLICY "anyone can send chat" ON sayyad_chat
FOR INSERT TO anon, authenticated WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE sayyad_chat;
