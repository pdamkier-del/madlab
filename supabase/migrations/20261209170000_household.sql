-- Synthetic test backend. All mutable data is private; only audited RPCs are exposed.
begin;
create schema if not exists madlab_private;
revoke all on schema madlab_private from public, anon, authenticated;
create table madlab_private.households (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(name) between 1 and 80),
 revision bigint not null default 0 check(revision>=0),
 state jsonb not null,
 created_at timestamptz not null default now()
);
create table madlab_private.members (
 household_id uuid not null references madlab_private.households on delete cascade,
 user_id uuid not null references auth.users on delete cascade,
 role text not null check(role in ('owner','member')),
 primary key(household_id,user_id)
);
create table madlab_private.invites (
 id uuid primary key default gen_random_uuid(),
 household_id uuid not null references madlab_private.households on delete cascade,
 token_hash text not null unique,
 target_email text not null,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 used_by uuid references auth.users,
 created_by uuid not null references auth.users
);
create table madlab_private.receipts (
 household_id uuid not null references madlab_private.households on delete cascade,
 command_id text not null,
 request jsonb not null,
 result jsonb not null,
 primary key(household_id,command_id)
);
alter table madlab_private.households enable row level security;
alter table madlab_private.members enable row level security;
alter table madlab_private.invites enable row level security;
alter table madlab_private.receipts enable row level security;
-- No direct table policy/grant: neither anon nor authenticated can bypass RPCs.
revoke all on all tables in schema madlab_private from public,anon,authenticated;
alter default privileges in schema madlab_private revoke all on tables from public,anon,authenticated;

create function public.madlab_create_household(p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare hid uuid; uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Forbidden' using errcode='42501'; end if;
 insert into madlab_private.households(owner_id,name,state)values(uid,p_name,'{"version":2,"revision":0,"receipts":[],"history":[],"lots":[],"events":[],"staples":{},"capacity":{},"portions":2,"offers":[],"member":false,"plan":null,"cooked":[],"custom":{},"equipment":[],"favorites":[],"notes":"","checked":[],"purchased":false,"shopping":{"manual":{},"statuses":{},"suppressed":[],"fulfilled":{},"checked":[],"unconfirmedLots":[]}}'::jsonb)returning id into hid;
 insert into madlab_private.members values(hid,uid,'owner');
 return hid;
end $$;

create function public.madlab_list_households()
returns table(id uuid,name text,role text,revision bigint)
language sql security definer set search_path='' as $$
 select h.id,h.name,m.role,h.revision from madlab_private.households h
 join madlab_private.members m on m.household_id=h.id where m.user_id=auth.uid()
$$;

create function public.madlab_read(p_household uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h madlab_private.households;
begin
 if auth.uid() is null then raise exception 'Forbidden' using errcode='42501';end if;
 select * into h from madlab_private.households where id=p_household for share;
 if not found or not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid())
 then raise exception 'Forbidden' using errcode='42501';end if;
 return jsonb_build_object('id',h.id,'revision',h.revision,'state',h.state);
end $$;

create function public.madlab_invite(p_household uuid,p_email text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare token text; iid uuid;
begin
 perform 1 from madlab_private.households where id=p_household for update;
 if not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid() and role='owner')
 then raise exception 'Forbidden' using errcode='42501';end if;
 if p_email is null or length(p_email)>254 or p_email !~ '^[^@ ]+@[^@ ]+\.[^@ ]+$' then raise exception 'Invalid recipient';end if;
 token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into madlab_private.invites(household_id,token_hash,target_email,expires_at,created_by)
 values(p_household,encode(extensions.digest(token,'sha256'),'hex'),lower(trim(p_email)),now()+interval '24 hours',auth.uid())returning id into iid;
 return jsonb_build_object('id',iid,'token',token,'expiresAt',now()+interval '24 hours');
end $$;

create function public.madlab_join(p_token text)
returns uuid language plpgsql security definer set search_path='' as $$
declare inv madlab_private.invites; uid uuid:=auth.uid(); hid uuid;
begin
 if uid is null or length(p_token)<>64 then raise exception 'Forbidden' using errcode='42501';end if;
 select household_id into hid from madlab_private.invites where token_hash=encode(extensions.digest(p_token,'sha256'),'hex');
 -- Lock order is always household before invite/member/receipt.
 perform 1 from madlab_private.households where id=hid for update;
 select * into inv from madlab_private.invites where household_id=hid and token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update;
 if not found or inv.expires_at<=now() or inv.revoked_at is not null or inv.used_by is not null
   or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null and lower(email)=inv.target_email)
 then raise exception 'Forbidden' using errcode='42501';end if;
 insert into madlab_private.members values(hid,uid,'member') on conflict do nothing;
 update madlab_private.invites set used_by=uid where id=inv.id;
 return hid;
end $$;

create function public.madlab_revoke_member(p_household uuid,p_user uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from madlab_private.households where id=p_household for update;
 if not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid() and role='owner')
 then raise exception 'Forbidden' using errcode='42501';end if;
 if exists(select 1 from madlab_private.members where household_id=p_household and user_id=p_user and role='owner')
 then raise exception 'Cannot revoke household owner';end if;
 delete from madlab_private.members where household_id=p_household and user_id=p_user;
end $$;

create function public.madlab_revoke_invite(p_household uuid,p_invite uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from madlab_private.households where id=p_household for update;
 if not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid() and role='owner')
 then raise exception 'Forbidden' using errcode='42501';end if;
 update madlab_private.invites set revoked_at=now() where id=p_invite and household_id=p_household;
end $$;

-- Only the server's service_role can submit a reducer result. Browser snapshots
-- cannot reach this boundary. Membership is checked UNDER THE LOCK BEFORE receipt return.
create function public.madlab_commit(p_household uuid,p_actor uuid,p_command text,p_request jsonb,p_expected bigint,p_state jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h madlab_private.households; receipt madlab_private.receipts; result jsonb;
begin
 select * into h from madlab_private.households where id=p_household for update;
 if not found or not exists(select 1 from madlab_private.members where household_id=p_household and user_id=p_actor)
 then raise exception 'Forbidden' using errcode='42501';end if;
 select * into receipt from madlab_private.receipts where household_id=p_household and command_id=p_command;
 if found then
  if receipt.request<>p_request then raise exception 'Command ID reused' using errcode='22023';end if;
  return receipt.result||jsonb_build_object('replayed',true);
 end if;
 if h.revision is distinct from p_expected then raise exception 'Revision conflict' using errcode='40001';end if;
 if p_state->>'version' is distinct from '2' or (p_state->>'revision')::bigint is distinct from h.revision+1 or length(p_command) not between 1 and 160
 then raise exception 'Invalid reducer result';end if;
 update madlab_private.households set state=p_state,revision=h.revision+1 where id=p_household;
 result:=jsonb_build_object('id',p_household,'revision',h.revision+1,'state',p_state,'replayed',false);
 insert into madlab_private.receipts values(p_household,p_command,p_request,result);
 return result;
end $$;

revoke all on function public.madlab_commit(uuid,uuid,text,jsonb,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.madlab_commit(uuid,uuid,text,jsonb,bigint,jsonb) to service_role;
revoke all on function public.madlab_create_household(text),public.madlab_list_households(),public.madlab_read(uuid),
 public.madlab_invite(uuid,text),public.madlab_join(text),public.madlab_revoke_member(uuid,uuid),public.madlab_revoke_invite(uuid,uuid) from public,anon;
grant execute on function public.madlab_create_household(text),public.madlab_list_households(),public.madlab_read(uuid),
 public.madlab_invite(uuid,text),public.madlab_join(text),public.madlab_revoke_member(uuid,uuid),public.madlab_revoke_invite(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
