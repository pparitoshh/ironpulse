-- Adaptive macro suggestions: pure-arithmetic weight-trend vs lean-cut pace.
-- Never auto-applied — each row is a proposal the user must accept/dismiss
-- via the API (POST /api/macro-suggestion), which is the only thing allowed
-- to write new target_* values onto ironpulse.user_profiles.
create table if not exists ironpulse.macro_suggestions (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  created_at timestamptz default now(),
  resolved_at timestamptz,
  status text not null default 'pending',   -- pending | accepted | dismissed
  direction text not null,                  -- too_fast | plateau
  weekly_change_kg numeric(5,2),
  weekly_change_pct numeric(5,2),
  data_points integer,
  span_days integer,
  current_calories integer,
  current_protein integer,
  current_carbs integer,
  current_fat integer,
  suggested_calories integer not null,
  suggested_protein integer not null,
  suggested_carbs integer not null,
  suggested_fat integer not null,
  reason text
);

create index if not exists macro_suggestions_user_status on ironpulse.macro_suggestions (user_id, status, created_at desc);

alter table ironpulse.macro_suggestions enable row level security;
grant all on ironpulse.macro_suggestions to service_role;
alter default privileges in schema ironpulse grant all on tables to service_role;
