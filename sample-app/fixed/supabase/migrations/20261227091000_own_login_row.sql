-- People can add and change their own login row.
grant select, insert, update on public.team_logins to authenticated;
create policy "own login row" on public.team_logins for all to authenticated
  using (email = lower(auth.jwt() ->> 'email'))
  with check (email = lower(auth.jwt() ->> 'email'));
