create schema if not exists bigasan;
revoke all on schema bigasan from public, anon, authenticated;
create table bigasan.records (
  kind text not null,
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  body jsonb not null check (jsonb_typeof(body) = 'object')
);
alter table bigasan.records enable row level security;
revoke all on bigasan.records from public, anon, authenticated;
create index records_kind_date on bigasan.records(kind,created_date desc);
create index records_body on bigasan.records using gin(body jsonb_path_ops);
create unique index member_email on bigasan.records(lower(body->>'user_email')) where kind='Member';
create unique index member_number on bigasan.records((body->>'member_id')) where kind='Member';
create unique index stock_member_product on bigasan.records((body->>'member_id'),(body->>'product_id')) where kind='MemberInventory';
