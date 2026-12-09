begin;
create or replace function public.madlab_create_household(p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare hid uuid; uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null)
 then raise exception 'Forbidden' using errcode='42501';end if;
 insert into madlab_private.households(owner_id,name,state)values(uid,p_name,
 '{"version":2,"revision":0,"receipts":[],"history":[],"lots":[],"events":[],"staples":{},"capacity":{},"portions":2,"offers":[],"member":false,"plan":null,"cooked":[],"custom":{},"equipment":[],"favorites":[],"notes":"","checked":[],"purchased":false,"shopping":{"manual":{},"statuses":{},"suppressed":[],"fulfilled":{},"checked":[],"unconfirmedLots":[]}}'::jsonb)returning id into hid;
 insert into madlab_private.members values(hid,uid,'owner');return hid;
end $$;
insert into madlab_private.schema_migrations(version)values('20261209172000');
notify pgrst,'reload schema';
commit;
