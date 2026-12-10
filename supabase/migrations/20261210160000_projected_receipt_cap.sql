begin;
create or replace function public.madlab_commit(p_household uuid,p_actor uuid,p_command text,p_request jsonb,p_expected bigint,p_state jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h madlab_private.households; receipt madlab_private.receipts; result jsonb; next_state jsonb; stamp timestamptz:=clock_timestamp(); compact jsonb;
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

 then raise exception 'Synthetic quota reached; export and operator review required' using errcode='P0003';end if;
 if h.revision is distinct from p_expected then raise exception 'Revision conflict' using errcode='40001';end if;
 if p_state->>'version' is distinct from '2' or (p_state->>'revision')::bigint is distinct from h.revision+1 or length(p_command) not between 1 and 160
 then raise exception 'Invalid reducer result';end if;
 select jsonb_set(p_state,'{events}',coalesce(jsonb_agg(
  case when exists(select 1 from jsonb_array_elements(h.state->'events') old where old->>'id'=event.value->>'id')
   then event.value else event.value||jsonb_build_object('actor',p_actor,'committedAt',stamp) end order by event.ordinality),'[]'::jsonb))
 into next_state from jsonb_array_elements(p_state->'events') with ordinality event;
 result:=jsonb_build_object('id',p_household,'revision',h.revision+1,'state',next_state,'committedAt',stamp,'replayed',false);
 compact:=result-'state';
 -- The household lock serializes this projected-size check and insertion.
 if (select coalesce(sum(octet_length(r.request::text)+octet_length(r.result::text)),0) from madlab_private.receipts r where r.household_id=p_household)
   +octet_length(p_request::text)+octet_length(compact::text)>8388608
 then raise exception 'Synthetic quota reached; export and operator review required' using errcode='P0003';end if;
 update madlab_private.households set state=next_state,revision=h.revision+1 where id=p_household;
 insert into madlab_private.receipts(household_id,command_id,request,result,actor,committed_at) values(p_household,p_command,p_request,compact,p_actor,stamp);
 return result;
end $$;

insert into madlab_private.schema_migrations(version)values('20261210160000');
notify pgrst,'reload schema';
commit;
