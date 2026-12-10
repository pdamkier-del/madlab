begin;
create or replace function public.madlab_export(p_household uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h madlab_private.households;
begin
 perform madlab_private.check_rate(auth.uid());
 select * into h from madlab_private.households where id=p_household for share;
 if not found or not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid() and role='owner')
 then raise exception 'Forbidden' using errcode='42501';end if;
 -- Export metadata identifies the catalog contract; historical events are unchanged.
 return jsonb_build_object('format','madlab-private-database','version',1,'catalogRelease','madlab-catalog-2026-12-10-v1','exportedAt',clock_timestamp(),
  'household',to_jsonb(h),
  'members',(select coalesce(jsonb_agg(to_jsonb(m) order by m.user_id),'[]') from madlab_private.members m where m.household_id=p_household),
  'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by r.command_id),'[]') from madlab_private.receipts r where household_id=p_household),
  'schemaVersions',(select jsonb_agg(version order by version) from madlab_private.schema_migrations));
end $$;
insert into madlab_private.schema_migrations(version)values('20261210130000');
notify pgrst,'reload schema';
commit;
