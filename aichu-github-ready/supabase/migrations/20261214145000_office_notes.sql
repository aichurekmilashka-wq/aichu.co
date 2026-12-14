create table public.office_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  message text not null check (char_length(btrim(message)) between 1 and 100),
  hidden boolean not null default false
);
alter table public.office_notes enable row level security;
revoke all on public.office_notes from anon, authenticated, public;
grant select,insert on public.office_notes to service_role;
create index office_notes_recent on public.office_notes (created_at desc);

create function public.post_office_note(body text) returns uuid
language plpgsql set search_path = '' as $$
declare new_id uuid;
begin
  perform pg_advisory_xact_lock(86424376);
  if exists (select 1 from public.office_notes where created_at > now()-interval '5 seconds'
    or (created_at > now()-interval '1 day' and lower(message)=lower(body)))
    or (select count(*) from public.office_notes where created_at>now()-interval '1 hour')>=60
  then return null; end if;
  insert into public.office_notes(message) values(body) returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.post_office_note(text) from public,anon,authenticated;
grant execute on function public.post_office_note(text) to service_role;
