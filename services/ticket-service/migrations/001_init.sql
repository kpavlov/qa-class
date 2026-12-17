create table tickets.tickets (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null,
  title           text not null,
  body            text not null,
  status          text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  triage_status   text not null check (triage_status in ('ok', 'fallback', 'unavailable')),
  category        text,
  priority        text,
  summary         text,
  suggested_reply text,
  needs_human     boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on tickets.tickets (owner_id);
create index on tickets.tickets (created_at desc, id);

create table tickets.comments (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references tickets.tickets (id) on delete cascade,
  author_id  uuid not null,
  author_name text not null,
  body       text not null,
  created_at timestamptz not null default now()
);
