CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  calendar_event_id TEXT,
  user_chat_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  account_id TEXT,
  title TEXT NOT NULL,
  message_text TEXT NOT NULL,
  event_start_at TEXT,
  remind_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','sending','sent','failed','cancelled')) DEFAULT 'pending',
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 3,
  last_error TEXT,
  sent_at TEXT,
  cancelled_at TEXT,
  dedupe_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reminders_status_remind_at ON reminders(status, remind_at);
CREATE INDEX IF NOT EXISTS idx_reminders_calendar_event_id ON reminders(calendar_event_id);
