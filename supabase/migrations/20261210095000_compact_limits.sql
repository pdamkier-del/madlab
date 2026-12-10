begin;
create table madlab_private.rate_windows(user_id uuid primary key references auth.users on delete cascade,window_start timestamptz not null,hits integer not null);
alter table madlab_private.rate_windows enable row level security;
revoke all on madlab_private.rate_windows from public,anon,authenticated;
create function madlab_private.check_rate(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_user is null then raise exception 'Forbidden' using errcode='42501';end if;
 insert into madlab_private.rate_windows values(p_user,clock_timestamp(),1)
 on conflict(user_id) do update set
 hits=case when rate_windows.window_start<clock_timestamp()-interval '1 minute' then 1 else rate_windows.hits+1 end,
 window_start=case when rate_windows.window_start<clock_timestamp()-interval '1 minute' then clock_timestamp() else rate_windows.window_start end
 returning hits into n;
 if n>300 then raise exception 'Request limit reached; wait one minute' using errcode='P0003';end if;
 -- Warning survives successful calls; failed denials roll back without growing data.
 if n=240 then raise warning 'Madlab synthetic request budget at 80 percent';end if;
end $$;
revoke all on function madlab_private.check_rate(uuid) from public,anon,authenticated;
-- Existing rows remain explicitly unknown; never fabricate old actors/timestamps.
create or replace function public.madlab_commit(p_household uuid,p_actor uuid,p_command text,p_request jsonb,p_expected bigint,p_state jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h madlab_private.households; receipt madlab_private.receipts; result jsonb; next_state jsonb; stamp timestamptz:=clock_timestamp();
begin
 perform madlab_private.check_rate(p_actor);
 select * into h from madlab_private.households where id=p_household for update;
 if not found or not exists(select 1 from madlab_private.members where household_id=p_household and user_id=p_actor)
 then raise exception 'Forbidden' using errcode='42501';end if;
 select * into receipt from madlab_private.receipts where household_id=p_household and command_id=p_command;
 if found then
  if receipt.request<>p_request then raise exception 'Command ID reused' using errcode='22023';end if;
  return receipt.result||jsonb_build_object('state',h.state,'revision',h.revision,'originalRevision',receipt.result->'revision','replayed',true);
 end if;
 if octet_length(p_state::text)>2097152 or octet_length(p_request::text)>65536
 or (select count(*) from madlab_private.receipts where household_id=p_household)>=5000
 or (select coalesce(sum(octet_length(r.request::text)+octet_length(r.result::text)),0) from madlab_private.receipts r where r.household_id=p_household)>8388608
 then raise exception 'Synthetic quota reached; export and operator review required' using errcode='P0003';end if;
 if h.revision is distinct from p_expected then raise exception 'Revision conflict' using errcode='40001';end if;
 if p_state->>'version' is distinct from '2' or (p_state->>'revision')::bigint is distinct from h.revision+1 or length(p_command) not between 1 and 160
 then raise exception 'Invalid reducer result';end if;
 select jsonb_set(p_state,'{events}',coalesce(jsonb_agg(
  case when exists(select 1 from jsonb_array_elements(h.state->'events') old where old->>'id'=event.value->>'id')
   then event.value else event.value||jsonb_build_object('actor',p_actor,'committedAt',stamp) end order by event.ordinality),'[]'::jsonb))
 into next_state from jsonb_array_elements(p_state->'events') with ordinality event;
 update madlab_private.households set state=next_state,revision=h.revision+1 where id=p_household;
 result:=jsonb_build_object('id',p_household,'revision',h.revision+1,'state',next_state,'committedAt',stamp,'replayed',false);
 insert into madlab_private.receipts(household_id,command_id,request,result,actor,committed_at) values(p_household,p_command,p_request,result-'state',p_actor,stamp);
 return result;
end $$;

-- Remove only redundant receipt snapshots. Current state and complete event/history
-- and command identity/request/provenance remain. No automatic history deletion.
update madlab_private.receipts set result=result-'state';
insert into madlab_private.schema_migrations(version)values('20261210095000');

do $patch$
declare f record; definition text;
begin
 for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'madlab_%' and p.proname not in ('madlab_commit','madlab_list_households') loop
  definition:=pg_get_functiondef(f.oid);
  definition:=regexp_replace(definition,'\mbegin\M','begin perform madlab_private.check_rate(auth.uid());','i');
  execute definition;
 end loop;
end $patch$;
create or replace function public.madlab_list_households()
returns table(id uuid,name text,role text,revision bigint)
language plpgsql security definer set search_path='' as $$
begin
 perform madlab_private.check_rate(auth.uid());
 return query select h.id,h.name,m.role,h.revision from madlab_private.households h
 join madlab_private.members m on m.household_id=h.id where m.user_id=auth.uid();
end $$;
-- Bounded test-project allocations, also enforced for direct RPC calls.
create function madlab_private.limit_allocation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(6042401);
 if TG_TABLE_NAME='households' then
  if (select count(*) from madlab_private.households)>=20 or (select count(*) from madlab_private.households where owner_id=new.owner_id)>=3
  then raise exception 'Synthetic household quota reached' using errcode='P0003';end if;
 elsif TG_TABLE_NAME='invites' then
  if (select count(*) from madlab_private.invites where household_id=new.household_id)>=50
  then raise exception 'Synthetic invitation quota reached' using errcode='P0003';end if;
 elsif TG_TABLE_NAME='members' then
  if (select count(*) from madlab_private.members where household_id=new.household_id)>=4
  then raise exception 'Synthetic member quota reached' using errcode='P0003';end if;
 end if;
 return new;
end $$;
revoke all on function madlab_private.limit_allocation() from public,anon,authenticated;
create trigger synthetic_household_cap before insert on madlab_private.households for each row execute function madlab_private.limit_allocation();
create trigger synthetic_invite_cap before insert on madlab_private.invites for each row execute function madlab_private.limit_allocation();
create trigger synthetic_member_cap before insert on madlab_private.members for each row execute function madlab_private.limit_allocation();

notify pgrst,'reload schema';
commit;
