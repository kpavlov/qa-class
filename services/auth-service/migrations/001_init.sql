create table auth.users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  name          text not null,
  password_hash text not null,
  role          text not null default 'customer' check (role in ('customer', 'agent')),
  created_at    timestamptz not null default now()
);
