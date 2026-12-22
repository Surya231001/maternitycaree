-- The hospital's day: who and what is available, the visits a change affects, and where each mother plans to give birth.
-- Purpose: a care team of two or three people sees one shared picture instead of calls and separate sheets.

create table public.cc_day_status (
 sandbox_id uuid not null references public.cc_sandboxes(id) on delete cascade, id text not null,
 kind text not null check (kind in ('clinic','doctor','theatre')), name text not null, staff_id text, place_id text,
 state text not null, until_time time, note text not null default '', updated_by text, updated_at timestamptz, position integer not null,
 primary key (sandbox_id,id),
 check ((kind='clinic' and state in ('open','closed')) or (kind='doctor' and state in ('available','in_theatre','running_late','on_leave')) or (kind='theatre' and state in ('free','in_use','cleaning'))),
 check (state not in ('in_theatre','running_late') or until_time is not null));
create table public.cc_day_visits (
 sandbox_id uuid not null references public.cc_sandboxes(id) on delete cascade, id text not null,
 patient_id text, name text not null, phone_only boolean not null default false, kind text not null, doctor_id text not null, at_time time not null,
 state text not null check (state in ('booked','arrived','cancelled','offered','moved')), first_time time not null,
 offers jsonb not null default '[]', reason text not null default '', handled_by text, updated_at timestamptz,
 primary key (sandbox_id,id), foreign key (sandbox_id,doctor_id) references public.cc_day_status(sandbox_id,id) on delete cascade);
create table public.cc_stays (
 sandbox_id uuid not null references public.cc_sandboxes(id) on delete cascade, patient_id text not null,
 plan text not null default 'not_asked' check (plan in ('not_asked','here','unsure','elsewhere')), reason text not null default '', asked_by text, asked_at timestamptz,
 primary key (sandbox_id,patient_id));
-- Finished pregnancies, one row each, with no names. Fictional. The results page counts these rows.
create table public.cc_past_pregnancies (
 id integer primary key, four_visits boolean not null, delivery_booked boolean not null, delivered_here boolean not null,
 checked_after boolean not null, baby_vaccines_here boolean not null, left_reason text,
 check (delivered_here = (left_reason is null)));
alter table public.cc_day_status enable row level security; alter table public.cc_day_visits enable row level security;
alter table public.cc_stays enable row level security; alter table public.cc_past_pregnancies enable row level security;
revoke all on public.cc_day_status,public.cc_day_visits,public.cc_stays,public.cc_past_pregnancies from anon,authenticated;

insert into public.cc_day_status(sandbox_id,id,kind,name,staff_id,place_id,state,until_time,note,position)
 select '00000000-0000-0000-0000-000000000001'::uuid,v.* from (values
 ('clinic-main','clinic','Antenatal clinic',null,null,'open',null::time,'',1),
 ('clinic-town','clinic','Town clinic',null,null,'closed',null,'No doctor today',2),
 ('doc-meera','doctor','Dr. Meera Iyer','meera','clinic-main','available',null,'',3),
 ('doc-kiran','doctor','Dr. Kiran Shetty','kiran','clinic-main','available',null,'',4),
 ('doc-latha','doctor','Dr. Latha Menon',null,'clinic-town','on_leave',null,'',5),
 ('theatre-1','theatre','Theatre 1',null,null,'in_use','11:00','Planned caesarean',6),
 ('theatre-2','theatre','Theatre 2',null,null,'free',null,'',7)) v;
insert into public.cc_day_visits(sandbox_id,id,patient_id,name,phone_only,kind,doctor_id,at_time,first_time,state,reason)
 select '00000000-0000-0000-0000-000000000001'::uuid,v.id,v.pat,v.name,v.phone,v.kind,v.doc,v.t::time,v.t::time,v.state,v.reason from (values
 ('day-sunita','sunita','Sunita Devi',true,'Routine visit','doc-latha','10:00','booked',''),
 ('day-grace','grace','Grace D’Souza',false,'Postnatal check','doc-kiran','10:30','arrived',''),
 ('day-ritu','ritu','Ritu Sharma',false,'Follow-up visit','doc-meera','11:30','booked',''),
 ('day-pooja',null,'Pooja Hegde',false,'36-week visit','doc-meera','12:00','booked',''),
 ('day-rehana',null,'Rehana Begum',true,'28-week visit','doc-meera','12:30','booked',''),
 ('day-shalini',null,'Shalini Gowda',false,'20-week visit','doc-meera','15:00','booked',''),
 ('day-divya',null,'Divya Patil',false,'24-week visit','doc-kiran','16:00','cancelled','She couldn’t get a ride')) v(id,pat,name,phone,kind,doc,t,state,reason);
insert into public.cc_stays(sandbox_id,patient_id,plan,reason) values
 ('00000000-0000-0000-0000-000000000001','asha','here',''),('00000000-0000-0000-0000-000000000001','farah','here',''),
 ('00000000-0000-0000-0000-000000000001','ritu','unsure','A visit was cancelled or moved'),('00000000-0000-0000-0000-000000000001','kavya','not_asked',''),
 ('00000000-0000-0000-0000-000000000001','sunita','not_asked',''),('00000000-0000-0000-0000-000000000001','meenakshi','not_asked','');

-- 240 finished pregnancies: 132 delivered here, 108 left.
insert into public.cc_past_pregnancies
 select n, n<=178, n<=151, n<=132, n<=96, n<=84,
  case when n<=132 then null when n-132<=19 then 'visit_changed' when n-132<=37 then 'no_follow_up' when n-132<=52 then 'no_answer'
   when n-132<=79 then 'parents_home' when n-132<=93 then 'cost' when n-132<=101 then 'distance' else 'unknown' end
 from generate_series(1,240) n;

create function public.cc_clone_day(p_sid uuid) returns void language plpgsql security definer set search_path=public as $$
declare tid uuid := '00000000-0000-0000-0000-000000000001'; begin
 if p_sid=tid then return; end if;
 delete from public.cc_day_visits where sandbox_id=p_sid; delete from public.cc_day_status where sandbox_id=p_sid; delete from public.cc_stays where sandbox_id=p_sid;
 insert into public.cc_day_status select p_sid,id,kind,name,staff_id,place_id,state,until_time,note,updated_by,updated_at,position from public.cc_day_status where sandbox_id=tid;
 insert into public.cc_day_visits select p_sid,id,patient_id,name,phone_only,kind,doctor_id,at_time,state,first_time,offers,reason,handled_by,updated_at from public.cc_day_visits where sandbox_id=tid;
 insert into public.cc_stays select p_sid,patient_id,plan,reason,asked_by,asked_at from public.cc_stays where sandbox_id=tid;
end $$;
revoke all on function public.cc_clone_day(uuid) from public,anon,authenticated;
create or replace function public.cc_after_clone(p_sid uuid) returns void language sql security definer set search_path=public as
$$update public.cc_appointments a set requested_for=a.requested_for+x.d, confirmed_for=a.confirmed_for+x.d
 from (select id, case when coalesce(confirmed_for,requested_for)<now() then interval '-1 day' else interval '1 day' end d from public.cc_appointments
  where sandbox_id=p_sid and extract(isodow from (coalesce(confirmed_for,requested_for) at time zone 'Asia/Kolkata'))=7) x
 where a.sandbox_id=p_sid and a.id=x.id;
 select public.cc_clone_health(p_sid);
 select public.cc_clone_day(p_sid)$$;
revoke all on function public.cc_after_clone(uuid) from public,anon,authenticated;
select public.cc_clone_day(id) from public.cc_sandboxes where not is_template;

-- Can this doctor see someone at this time? Their clinic is open, they are free, and nobody else holds or was offered the time.
create function public.cc_day_free(p_sid uuid,p_doctor text,p_time time,p_visit text) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from public.cc_day_status d join public.cc_day_status c on c.sandbox_id=d.sandbox_id and c.id=d.place_id
   where d.sandbox_id=p_sid and d.id=p_doctor and d.kind='doctor' and c.state='open' and p_time between '09:00' and '16:30' and extract(minute from p_time) in (0,30) and extract(second from p_time)=0
    and (d.state='available' or (d.state in ('in_theatre','running_late') and p_time>=d.until_time)))
  and not exists(select 1 from public.cc_day_visits v where v.sandbox_id=p_sid and v.id<>p_visit
    and ((v.doctor_id=p_doctor and v.at_time=p_time and v.state in ('booked','arrived','moved'))
      or (v.state='offered' and v.offers @> jsonb_build_array(jsonb_build_object('doctor_id',p_doctor,'time',to_char(p_time,'HH24:MI'))))))$$;
revoke all on function public.cc_day_free(uuid,text,time,text) from public,anon,authenticated;

create function public.cc_ops(p_token text, p_action text default 'read', p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; pid text; role_name text; result jsonb; part jsonb; stat jsonb; v_status public.cc_day_status; v_visit public.cc_day_visits; o jsonb;
 v_time time; v_day date; v_text text := btrim(coalesce(p_payload->>'text','')); v_offers jsonb := '[]';
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,0));
 select s.sandbox_id,s.active_profile_id into sid,pid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 select r.role into role_name from public.cc_user_roles r where r.sandbox_id=sid and r.profile_id=pid;
 if char_length(v_text)>200 then raise exception 'Text is too long'; end if;

 if p_action='day_status' then
  select * into v_status from public.cc_day_status where sandbox_id=sid and id=p_payload->>'id' for update;
  -- A doctor changes only their own line. The coordinator and the floor manager can change any.
  if not found or not (role_name in ('coordinator','admin') or (role_name='clinician' and coalesce(v_status.staff_id=pid,false))) then raise exception 'Not allowed'; end if;
  if (p_payload->>'state') in ('in_theatre','running_late') and coalesce(p_payload->>'until','')='' then raise exception 'A time is required'; end if;
  update public.cc_day_status set state=p_payload->>'state',
   until_time=case when p_payload->>'state' in ('in_theatre','running_late','in_use','cleaning') then nullif(p_payload->>'until','')::time end,
   note=v_text,updated_by=pid,updated_at=now() where sandbox_id=sid and id=v_status.id;
  perform public.cc_log(sid,pid,'day_status_changed','day_status',v_status.id);
 elsif p_action in ('day_offer','day_settle','day_cancel') then
  select * into v_visit from public.cc_day_visits where sandbox_id=sid and id=p_payload->>'id' for update;
  if not found or not (role_name='coordinator' or (role_name='patient' and coalesce(v_visit.patient_id=pid,false))) then raise exception 'Visit not found'; end if;
  if v_visit.state='arrived' then raise exception 'She has already arrived'; end if;
  if p_action='day_offer' then
   if role_name<>'coordinator' then raise exception 'Not allowed for this role'; end if;
   if jsonb_typeof(p_payload->'offers') is distinct from 'array' or jsonb_array_length(p_payload->'offers') not between 1 and 2 then raise exception 'Offer one or two times'; end if;
   for o in select * from jsonb_array_elements(p_payload->'offers') loop
    v_time := (o->>'time')::time;
    if not public.cc_day_free(sid,o->>'doctor_id',v_time,v_visit.id) then raise exception 'That time is taken'; end if;
    v_offers := v_offers || jsonb_build_array(jsonb_build_object('doctor_id',o->>'doctor_id','time',to_char(v_time,'HH24:MI')));
   end loop;
   update public.cc_day_visits set state='offered',offers=v_offers,reason=v_text,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_times_offered','day_visits',v_visit.id);
  elsif p_action='day_settle' then
   v_time := (p_payload->>'time')::time;
   -- She picks from what was offered. On a call, the coordinator can agree any free time.
   if role_name='patient' and not (v_visit.state='offered' and v_visit.offers @> jsonb_build_array(jsonb_build_object('doctor_id',p_payload->>'doctor_id','time',to_char(v_time,'HH24:MI'))))
    then raise exception 'That time was not offered'; end if;
   if not public.cc_day_free(sid,p_payload->>'doctor_id',v_time,v_visit.id) then raise exception 'That time is taken'; end if;
   update public.cc_day_visits set state='moved',doctor_id=p_payload->>'doctor_id',at_time=v_time,offers='[]',
    reason=case when role_name='coordinator' and v_text<>'' then v_text else reason end,handled_by=coalesce(handled_by,case when role_name='coordinator' then pid end),updated_at=now()
    where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_moved','day_visits',v_visit.id);
  else
   if v_text='' then raise exception 'Reason is required'; end if;
   if v_visit.state='cancelled' then raise exception 'Already cancelled'; end if;
   update public.cc_day_visits set state='cancelled',offers='[]',reason=v_text,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_cancelled','day_visits',v_visit.id);
  end if;
 elsif p_action='stay_save' then
  if role_name is distinct from 'coordinator' then raise exception 'Not allowed for this role'; end if;
  update public.cc_stays set plan=p_payload->>'plan',reason=case when p_payload->>'plan' in ('unsure','elsewhere') then v_text else '' end,asked_by=pid,asked_at=now()
   where sandbox_id=sid and patient_id=p_payload->>'patient_id' and public.cc_assigned(sid,pid,patient_id) and p_payload->>'plan' in ('here','unsure','elsewhere');
  if not found then raise exception 'Not found'; end if;
  perform public.cc_log(sid,pid,'birth_plan_recorded','stays',p_payload->>'patient_id');
 else
  result := public.cc_health(p_token,p_action,p_payload);
 end if;
 if result is null then result := public.cc_health(p_token,'read','{}'::jsonb); end if;

 v_day := (now() at time zone 'Asia/Kolkata')::date; if extract(isodow from v_day)=7 then v_day := v_day+1; end if;
 if role_name in ('coordinator','admin','clinician') then
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'kind',x.kind,'name',x.name,'staff_id',x.staff_id,'place_id',x.place_id,'state',x.state,
    'until',to_char(x.until_time,'HH24:MI'),'note',x.note,'updated_by',x.updated_by,'updated_at',x.updated_at) order by x.position),'[]'::jsonb) into stat
   from public.cc_day_status x where x.sandbox_id=sid;
 else
  -- A mother needs only the names of the doctors she can be offered.
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'kind',x.kind,'name',x.name,'staff_id',null,'place_id',null,'state','','until',null,'note','','updated_by',null,'updated_at',null) order by x.position),'[]'::jsonb) into stat
   from public.cc_day_status x where x.sandbox_id=sid and x.kind='doctor' and role_name='patient';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'patient_id',x.patient_id,'name',x.name,'phone_only',x.phone_only,'kind',x.kind,'doctor_id',x.doctor_id,
   'time',to_char(x.at_time,'HH24:MI'),'first_time',to_char(x.first_time,'HH24:MI'),'state',x.state,'offers',x.offers,'reason',x.reason) order by x.at_time,x.id),'[]'::jsonb) into part
  from public.cc_day_visits x left join public.cc_day_status d on d.sandbox_id=x.sandbox_id and d.id=x.doctor_id where x.sandbox_id=sid
   and (role_name in ('coordinator','admin') or (role_name='clinician' and d.staff_id=pid) or (role_name='patient' and x.patient_id=pid));
 result := result || jsonb_build_object('day',jsonb_build_object('date',to_char(v_day,'YYYY-MM-DD'),'status',stat,'visits',part));
 if role_name='coordinator' then
  -- Weeks and her answer only. No readings, reports or replies.
  select coalesce(jsonb_agg(jsonb_build_object('patient_id',x.patient_id,'name',p.full_name,'phone_only',p.has_smartphone is false,'due_date',g.due_date,
    'plan',x.plan,'reason',x.reason,'asked_at',x.asked_at)),'[]'::jsonb) into part
   from public.cc_stays x join public.cc_profiles p on p.sandbox_id=x.sandbox_id and p.id=x.patient_id
   join public.cc_pregnancies g on g.sandbox_id=x.sandbox_id and g.patient_id=x.patient_id and g.status='active'
   where x.sandbox_id=sid and public.cc_assigned(sid,pid,x.patient_id);
  result := result || jsonb_build_object('stays',part);
 end if;
 return result;
end $$;
revoke all on function public.cc_ops(text,text,jsonb) from public;
grant execute on function public.cc_ops(text,text,jsonb) to anon, authenticated, service_role;

-- For the head of maternity: counts only.
create function public.cc_results(p_token text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; base jsonb; begin
 base := public.cc_impact(p_token);
 select s.sandbox_id into sid from public.cc_demo_sessions s where s.token_hash=encode(digest(p_token,'sha256'),'hex');
 return base || (select jsonb_build_object('registered',count(*),'four_visits',count(*) filter (where four_visits),'delivery_booked',count(*) filter (where delivery_booked),
   'delivered_here',count(*) filter (where delivered_here),'checked_after',count(*) filter (where checked_after),'baby_vaccines_here',count(*) filter (where baby_vaccines_here)) from public.cc_past_pregnancies)
  || jsonb_build_object('left_reasons',(select jsonb_object_agg(left_reason,n) from (select left_reason,count(*) n from public.cc_past_pregnancies where left_reason is not null group by 1) q),
   'day_visits',(select count(*) from public.cc_day_visits where sandbox_id=sid),
   'day_moved',(select count(*) from public.cc_day_visits where sandbox_id=sid and state='moved'),
   'urgent_minutes',(select urgent_minutes from public.cc_clinic_settings where id='clinic'));
end $$;
revoke all on function public.cc_results(text) from public;
grant execute on function public.cc_results(text) to anon, authenticated, service_role;
