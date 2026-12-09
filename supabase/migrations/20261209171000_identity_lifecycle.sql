begin;
-- Deleted auth identities must not pin consumed invitations or prevent cascaded cleanup.
alter table madlab_private.invites add column consumed_at timestamptz;
update madlab_private.invites set consumed_at=now() where used_by is not null;
alter table madlab_private.invites drop constraint invites_used_by_fkey;
alter table madlab_private.invites add constraint invites_used_by_fkey foreign key(used_by) references auth.users(id) on delete set null;
alter table madlab_private.invites drop constraint invites_created_by_fkey;
alter table madlab_private.invites add constraint invites_created_by_fkey foreign key(created_by) references auth.users(id) on delete cascade;

create or replace function public.madlab_join(p_token text)
returns uuid language plpgsql security definer set search_path='' as $$
declare inv madlab_private.invites; uid uuid:=auth.uid(); hid uuid;
begin
 if uid is null or length(p_token)<>64 then raise exception 'Forbidden' using errcode='42501';end if;
 select household_id into hid from madlab_private.invites where token_hash=encode(extensions.digest(p_token,'sha256'),'hex');
 perform 1 from madlab_private.households where id=hid for update;
 select * into inv from madlab_private.invites where household_id=hid and token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update;
 if not found or inv.expires_at<=now() or inv.revoked_at is not null or inv.consumed_at is not null
   or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null and lower(email)=inv.target_email)
 then raise exception 'Forbidden' using errcode='42501';end if;
 insert into madlab_private.members values(hid,uid,'member') on conflict do nothing;
 update madlab_private.invites set used_by=uid,consumed_at=now() where id=inv.id;
 return hid;
end $$;

create function public.madlab_members(p_household uuid)
returns table(user_id uuid,role text) language plpgsql security definer set search_path='' as $$
begin
 perform 1 from madlab_private.households where id=p_household for share;
 if not exists(select 1 from madlab_private.members m where m.household_id=p_household and m.user_id=auth.uid())
 then raise exception 'Forbidden' using errcode='42501';end if;
 return query select m.user_id,m.role from madlab_private.members m where m.household_id=p_household;
end $$;
revoke all on function public.madlab_members(uuid) from public,anon;
grant execute on function public.madlab_members(uuid) to authenticated;
create table madlab_private.schema_migrations(version text primary key,applied_at timestamptz not null default now());
alter table madlab_private.schema_migrations enable row level security;
revoke all on madlab_private.schema_migrations from public,anon,authenticated;
insert into madlab_private.schema_migrations(version)values('20261209170000'),('20261209171000');
notify pgrst,'reload schema';
commit;
