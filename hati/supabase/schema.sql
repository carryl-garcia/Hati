-- Run this once in Supabase: SQL Editor > New query > paste > Run
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tg text,                                   -- Telegram username, no @ (optional)
  token text unique not null default replace(gen_random_uuid()::text, '-', ''),
  created timestamptz default now()
);
create table settings (
  id int primary key default 1 check (id = 1),
  amount text default '',
  pay_to text default ''
);
insert into settings default values;
create table payments (
  month text,
  member_id uuid references members(id) on delete cascade,
  paid boolean default false,
  receipt text,
  paid_at timestamptz,
  primary key (month, member_id)
);
-- Lock tables: only the Edge Function (service role) can touch them.
alter table members enable row level security;
alter table settings enable row level security;
alter table payments enable row level security;
-- Private bucket for receipt screenshots.
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false) on conflict do nothing;
