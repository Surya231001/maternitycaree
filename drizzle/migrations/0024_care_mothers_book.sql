-- A mother books, changes and cancels her own visits from the doctors' real free times.
alter table public.cc_appointments add column doctor_id text;
-- Two mothers can never hold the same doctor at the same time.
create unique index cc_appointments_doctor_time on public.cc_appointments(sandbox_id,doctor_id,confirmed_for) where status='confirmed' and doctor_id is not null;
create table public.cc_doctor_hours (
 doctor_id text not null, weekday integer not null check (weekday between 1 and 6), from_time time not null, until_time time not null check (until_time>from_time),
 primary key (doctor_id,weekday));
alter table public.cc_doctor_hours enable row level security;
revoke all on public.cc_doctor_hours from anon,authenticated;
insert into public.cc_doctor_hours select 'doc-meera',d,'09:30','16:00' from generate_series(1,5) d;
insert into public.cc_doctor_hours select 'doc-kiran',d,'09:30','16:30' from generate_series(1,6) d;
insert into public.cc_doctor_hours select 'doc-latha',d,'09:00','13:00' from unnest(array[2,4,6]) d;

-- Free half-hours over the next two weeks. The hash stands in for bookings by mothers outside the demo.
create function public.cc_free_slots(p_sid uuid) returns table(doctor_id text,on_day date,at_time time) language sql stable security definer set search_path=public as $$
 select h.doctor_id,d.day::date,t.at::time from public.cc_doctor_hours h
  join generate_series(public.cc_day_date()+1,public.cc_day_date()+14,interval '1 day') d(day) on extract(isodow from d.day)=h.weekday
  cross join generate_series(timestamp '2000-01-01 09:00',timestamp '2000-01-01 16:30',interval '30 minutes') t(at)
 where t.at::time>=h.from_time and t.at::time<h.until_time
  and (hashtext(h.doctor_id||d.day::date||t.at::time) & 3)<>0
  and not exists(select 1 from public.cc_appointments a where a.sandbox_id=p_sid and a.status='confirmed' and coalesce(a.doctor_id,'doc-meera')=h.doctor_id and a.confirmed_for=(d.day::date+t.at::time) at time zone 'Asia/Kolkata')
  and not exists(select 1 from public.cc_day_visits v where v.sandbox_id=p_sid and v.state='later' and v.doctor_id=h.doctor_id and v.later_on=d.day::date and v.later_time=t.at::time) $$;
revoke all on function public.cc_free_slots(uuid) from public,anon,authenticated;

do $mig$
declare src text; i int; e text[];
begin
 src := pg_get_functiondef('public.cc_ops(text,text,jsonb)'::regprocedure);
 e := array[
$a$ v_theatre text; v_day date;$a$,$a$ v_theatre text; v_appt public.cc_appointments; v_doctor text; v_day date;$a$,
$a$ elsif p_action='stay_save' then$a$,$a$ elsif p_action in ('book_visit','change_visit','drop_visit') then
  -- The mother's own visits. Who she is comes from the session, never from the request.
  if role_name is distinct from 'patient' then raise exception 'Not allowed for this role'; end if;
  if exists(select 1 from public.cc_pregnancies where sandbox_id=sid and patient_id=pid and status='loss') then raise exception 'Routine visits are paused'; end if;
  if p_action='book_visit' then
   if coalesce(p_payload->>'request_key','') !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
   if coalesce(p_payload->>'type','') not in ('routine visit','follow-up') then raise exception 'Invalid visit type'; end if;
   -- A visit she already asked for becomes this booking, so the care team doesn't handle it twice.
   select * into v_appt from public.cc_appointments where sandbox_id=sid and patient_id=pid and child_id is null and status in ('requested','sent_to_scheduling') order by requested_for limit 1 for update;
  else
   select * into v_appt from public.cc_appointments where sandbox_id=sid and patient_id=pid and child_id is null and id=p_payload->>'id' and status in ('confirmed','requested','sent_to_scheduling') for update;
   if not found then raise exception 'Visit not found'; end if;
  end if;
  if p_action='drop_visit' then
   if v_text='' then raise exception 'Reason is required'; end if;
   update public.cc_appointments set status='cancelled',status_reason=v_text where sandbox_id=sid and id=v_appt.id;
   insert into public.cc_tasks(id,sandbox_id,patient_id,title,owner_id,due_at,status)
    select 'dropped-'||v_appt.id,sid,pid,'Call '||split_part(p.full_name,' ',1)||': she cancelled her '||v_appt.type||' ('||v_text||')',a.staff_id,now()+interval '1 day','to_do'
    from public.cc_profiles p join public.cc_care_assignments a on a.sandbox_id=sid and a.patient_id=pid and a.assignment_role='coordinator' and a.active where p.sandbox_id=sid and p.id=pid limit 1
    on conflict (sandbox_id,id) do nothing;
   perform public.cc_log(sid,pid,'visit_cancelled_by_mother','appointments',v_appt.id);
  elsif p_action<>'book_visit' or not exists(select 1 from public.cc_appointments where sandbox_id=sid and request_key=p_payload->>'request_key') then
   v_doctor := p_payload->>'doctor_id'; v_day := (p_payload->>'date')::date; v_time := (p_payload->>'time')::time;
   if not exists(select 1 from public.cc_free_slots(sid) f where f.doctor_id=v_doctor and f.on_day=v_day and f.at_time=v_time) then raise exception 'That time is taken'; end if;
   -- She can always come sooner. Coming later than the rule allows is a doctor's decision.
   if v_appt.id is not null and v_day>greatest((v_appt.requested_for at time zone 'Asia/Kolkata')::date,public.cc_book_by(sid,pid,(v_appt.requested_for at time zone 'Asia/Kolkata')::date)) then raise exception 'A doctor must decide'; end if;
   if v_appt.id is null then
    insert into public.cc_appointments(id,sandbox_id,patient_id,type,requested_for,confirmed_for,location,status,handled_by,request_key,doctor_id)
     select 'visit-'||(p_payload->>'request_key'),sid,pid,p_payload->>'type',(v_day+v_time) at time zone 'Asia/Kolkata',(v_day+v_time) at time zone 'Asia/Kolkata',d.name||', check-up room 1, first floor','confirmed',pid,p_payload->>'request_key',v_doctor
     from public.cc_day_status d where d.sandbox_id=sid and d.id=v_doctor;
   else
    update public.cc_appointments a set confirmed_for=(v_day+v_time) at time zone 'Asia/Kolkata',status='confirmed',handled_by=pid,doctor_id=v_doctor,location=d.name||', check-up room 1, first floor'
     from public.cc_day_status d where d.sandbox_id=sid and d.id=v_doctor and a.sandbox_id=sid and a.id=v_appt.id;
   end if;
   perform public.cc_log(sid,pid,case when p_action='book_visit' then 'visit_booked_by_mother' else 'visit_changed_by_mother' end,'appointments',coalesce(v_appt.id,'visit-'||(p_payload->>'request_key')));
  end if;
 elsif p_action='stay_save' then$a$,
$a$  result := public.cc_health(p_token,p_action,p_payload);
 end if;$a$,$a$  result := public.cc_health(p_token,p_action,p_payload);
  -- The care team's bookings hold the doctor's time too.
  if p_action in ('visit_confirm','visit_rebook') and nullif(p_payload->>'doctor_id','') is not null then
   update public.cc_appointments set doctor_id=p_payload->>'doctor_id' where sandbox_id=sid and status='confirmed' and (request_key=p_payload->>'request_key' or (p_action='visit_confirm' and id=p_payload->>'id'));
  end if;
 end if;$a$,
$a$   'cover',case when$a$,$a$   'hours',(select coalesce(jsonb_agg(jsonb_build_object('doctor_id',h.doctor_id,'weekday',h.weekday,'from',to_char(h.from_time,'HH24:MI'),'until',to_char(h.until_time,'HH24:MI')) order by h.doctor_id,h.weekday),'[]'::jsonb) from public.cc_doctor_hours h),
   'slots',case when role_name='patient' then (select coalesce(jsonb_agg(jsonb_build_object('doctor_id',f.doctor_id,'date',f.on_day,'times',f.times) order by f.on_day,f.doctor_id),'[]'::jsonb)
     from (select doctor_id,on_day,jsonb_agg(to_char(at_time,'HH24:MI') order by at_time) times from public.cc_free_slots(sid) group by 1,2) f) else '[]'::jsonb end,
   'cover',case when$a$,
$a$ if role_name='coordinator' then
  -- The last day each open visit$a$,$a$ if role_name='patient' then
  -- The last day she can move each booked visit to by herself.
  select coalesce(jsonb_agg(case when x->>'child_id' is null and x->>'status' in ('confirmed','requested','sent_to_scheduling') then
     x||jsonb_build_object('change_by',greatest(((x->>'requested_for')::timestamptz at time zone 'Asia/Kolkata')::date,public.cc_book_by(sid,pid,((x->>'requested_for')::timestamptz at time zone 'Asia/Kolkata')::date))) else x end order by i),'[]'::jsonb) into part
   from jsonb_array_elements(coalesce(result->'appointments','[]'::jsonb)) with ordinality q(x,i);
  result := result || jsonb_build_object('appointments',part);
 end if;
 if role_name='coordinator' then
  -- The last day each open visit$a$];
 for i in 1..array_length(e,1)/2 loop
  if position(e[2*i-1] in src)=0 then raise exception 'Expected line % not found',i; end if;
  src := replace(src,e[2*i-1],e[2*i]);
 end loop;
 execute src;
end $mig$;
