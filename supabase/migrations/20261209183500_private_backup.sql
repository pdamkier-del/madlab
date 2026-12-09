begin;
create function public.madlab_export(p_household uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h madlab_private.households;
begin
 select * into h from madlab_private.households where id=p_household for share;
 if not found or not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid() and role='owner')
 then raise exception 'Forbidden' using errcode='42501';end if;
 -- Deliberately omit emails, invitations, passwords, sessions and auth tokens.
 return jsonb_build_object('format','madlab-private-database','version',1,'exportedAt',clock_timestamp(),
  'household',to_jsonb(h),
  'members',(select coalesce(jsonb_agg(to_jsonb(m) order by m.user_id),'[]') from madlab_private.members m where household_id=p_household),
  'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by r.command_id),'[]') from madlab_private.receipts r where household_id=p_household),
  'schemaVersions',(select jsonb_agg(version order by version) from madlab_private.schema_migrations));
end $$;

create function public.madlab_delete_household(p_household uuid,p_name text)
returns void language plpgsql security definer set search_path='' as $$
declare h madlab_private.households;
begin
 select * into h from madlab_private.households where id=p_household for update;
 if not found or h.name is distinct from p_name or not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid() and role='owner')
 then raise exception 'Forbidden' using errcode='42501';end if;
 delete from madlab_private.households where id=p_household;
end $$;
revoke all on function public.madlab_export(uuid),public.madlab_delete_household(uuid,text) from public,anon;
grant execute on function public.madlab_export(uuid),public.madlab_delete_household(uuid,text) to authenticated;
insert into madlab_private.schema_migrations(version)values('20261209183500');
notify pgrst,'reload schema';
commit;
