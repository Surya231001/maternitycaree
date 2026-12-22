-- A missed visit can't be rebooked for any date the coordinator likes. The later in pregnancy, the sooner she must be seen:
-- the next clinic day from 36 weeks, in the first two weeks after birth, or when a doctor is watching her; otherwise 3 or 7 days.
-- For a visit she asked for herself, the days count from the date she asked for.
create function public.cc_book_by(p_sid uuid,p_patient text,p_from date) returns date language sql stable security definer set search_path=public as
$$select case when extract(isodow from d)=7 then d+1 else d end from (select greatest(p_from,(now() at time zone 'Asia/Kolkata')::date)+case
   when w>=36 or exists(select 1 from public.cc_children c where c.sandbox_id=p_sid and c.mother_id=p_patient and c.birth_date>=public.cc_day_date()-14)
    or exists(select 1 from public.cc_plan_changes c where c.sandbox_id=p_sid and c.patient_id=p_patient and c.status='approved')
    or exists(select 1 from public.cc_alerts a join public.cc_symptom_reports r on r.sandbox_id=a.sandbox_id and r.id=a.report_id
      where a.sandbox_id=p_sid and r.patient_id=p_patient and a.urgency in ('urgent','same_day') and a.status in ('saved','seen')) then 1
   when w<28 then 7 else 3 end d from (select public.cc_visit_weeks(p_sid,p_patient,'') w) x) y$$;
revoke all on function public.cc_book_by(uuid,text,date) from public,anon,authenticated;
do $$
declare src text := pg_get_functiondef('public.cc_ops(text,text,jsonb)'::regprocedure); a text[] := array[
  ' else
  result := public.cc_health(p_token,p_action,p_payload);', ' else
  if p_action in (''visit_confirm'',''visit_rebook'') and role_name=''coordinator'' and exists(select 1 from public.cc_appointments x where x.sandbox_id=sid and x.id=p_payload->>''id'' and x.child_id is null
    and (p_payload->>''date'')::date>public.cc_book_by(sid,x.patient_id,case when p_action=''visit_confirm'' then (x.requested_for at time zone ''Asia/Kolkata'')::date end))
   then raise exception ''A doctor must decide''; end if;
  result := public.cc_health(p_token,p_action,p_payload);',
  ' if role_name=''coordinator'' then
  -- Weeks', ' if role_name=''coordinator'' then
  -- The last day each open visit can be booked for without a doctor.
  select coalesce(jsonb_agg(case when x->>''child_id'' is null and x->>''status'' in (''missed'',''requested'',''sent_to_scheduling'') then
     x||jsonb_build_object(''book_by'',public.cc_book_by(sid,x->>''patient_id'',case when x->>''status''<>''missed'' then ((x->>''requested_for'')::timestamptz at time zone ''Asia/Kolkata'')::date end)) else x end order by i),''[]''::jsonb) into part
   from jsonb_array_elements(coalesce(result->''appointments'',''[]''::jsonb)) with ordinality q(x,i);
  result := result || jsonb_build_object(''appointments'',part);
  -- Weeks'];
begin
 for i in 1..array_length(a,1)/2 loop
  if position(a[2*i-1] in src)=0 then raise exception 'Expected line % not found', i; end if;
  src := replace(src,a[2*i-1],a[2*i]);
 end loop;
 execute src;
end $$;
