-- Counts chat questions, so nobody can run up the AI bill.
-- Safe to run more than once, also by hand in the SQL Editor.

create table if not exists private.chat_usage (
  -- A scrambled network address (see app/api/chat/route.ts), or 'everyone' for the whole site.
  visitor text not null,
  period text not null check (period in ('minute', 'day')),
  starts_at timestamptz not null,
  questions integer not null default 1,
  primary key (visitor, period, starts_at)
);
alter table private.chat_usage enable row level security;
revoke all on private.chat_usage from anon, authenticated;

-- Counts one question. False when this visitor, or the whole site, has used up its share.
create or replace function public.count_chat_question(p_visitor text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  per_minute constant integer := 8;
  per_day constant integer := 50;
  whole_site_per_day constant integer := 500;
  this_minute constant timestamptz := date_trunc('minute', now(), 'UTC');
  today constant timestamptz := date_trunc('day', now(), 'UTC');
  used integer;
begin
  if p_visitor is null or p_visitor = 'everyone' or length(p_visitor) not between 1 and 64 then
    return false;
  end if;

  insert into private.chat_usage as u (visitor, period, starts_at) values (p_visitor, 'minute', this_minute)
  on conflict (visitor, period, starts_at) do update set questions = u.questions + 1
  returning questions into used;
  if used > per_minute then return false; end if;

  insert into private.chat_usage as u (visitor, period, starts_at) values (p_visitor, 'day', today)
  on conflict (visitor, period, starts_at) do update set questions = u.questions + 1
  returning questions into used;
  if used > per_day then return false; end if;

  -- Someone's first question today is a good moment to clear out old counts.
  if used = 1 then
    delete from private.chat_usage where ctid in (
      select ctid from private.chat_usage where starts_at < today - interval '1 day' for update skip locked
    );
  end if;

  insert into private.chat_usage as u (visitor, period, starts_at) values ('everyone', 'day', today)
  on conflict (visitor, period, starts_at) do update set questions = u.questions + 1
  returning questions into used;
  return used <= whole_site_per_day;
end;
$$;

revoke execute on function public.count_chat_question from public;
grant execute on function public.count_chat_question to anon, authenticated, service_role;
