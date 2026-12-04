
begin;

create table public.newton_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
alter table public.newton_workspaces enable row level security;
create policy "Read own workspace" on public.newton_workspaces
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.newton_workspaces from anon, authenticated;
grant select on public.newton_workspaces to authenticated;


create function public.load_newton_workspace() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_row public.newton_workspaces;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into public.newton_workspaces(user_id) values (v_user) on conflict do nothing;
  select * into v_row from public.newton_workspaces where user_id = v_user;
  return jsonb_build_object('data', v_row.data, 'revision', v_row.revision);
end;
$$;

create function public.save_newton_workspace(p_data jsonb, p_expected_revision bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_revision bigint;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object'
    or octet_length(p_data::text) > 10485760 then
    raise exception 'Invalid workspace or workspace exceeds 10 MB' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_each(p_data) as entry
    where entry.key not like 'newton\_%' escape '\' or jsonb_typeof(entry.value) <> 'string') then
    raise exception 'Invalid workspace values' using errcode = '22023';
  end if;
  update public.newton_workspaces
    set data = p_data, revision = revision + 1, updated_at = now()
    where user_id = v_user and revision = p_expected_revision
    returning revision into v_revision;
  if not found then raise exception 'Workspace changed; reload before saving' using errcode = '40001'; end if;
  return jsonb_build_object('revision', v_revision);
end;
$$;
revoke all on function public.load_newton_workspace() from public, anon;
revoke all on function public.save_newton_workspace(jsonb, bigint) from public, anon;
grant execute on function public.load_newton_workspace() to authenticated;
grant execute on function public.save_newton_workspace(jsonb, bigint) to authenticated;
commit;
