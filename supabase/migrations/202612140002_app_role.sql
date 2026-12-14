create role bigasan_app nologin noinherit;
grant usage on schema bigasan to bigasan_app;
grant select, insert, update, delete on bigasan.records to bigasan_app;
create policy cooperative_server on bigasan.records
  for all to bigasan_app using (true) with check (true);
alter role bigasan_app set statement_timeout = '15s';
