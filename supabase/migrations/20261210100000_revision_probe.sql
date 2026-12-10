begin;
create function public.madlab_revision(p_household uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare rev bigint;
begin
 perform madlab_private.check_rate(auth.uid());
 select h.revision into rev from madlab_private.households h where h.id=p_household for share;
 if not found or not exists(select 1 from madlab_private.members where household_id=p_household and user_id=auth.uid())
 then raise exception 'Forbidden' using errcode='42501';end if;
 return jsonb_build_object('revision',rev);
end $$;
revoke all on function public.madlab_revision(uuid) from public,anon;
grant execute on function public.madlab_revision(uuid) to authenticated;
insert into madlab_private.schema_migrations(version)values('20261210100000');
notify pgrst,'reload schema';
commit;
