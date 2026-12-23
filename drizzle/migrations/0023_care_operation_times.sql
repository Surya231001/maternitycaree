-- An operation has a start, an end and a theatre. Without the start, the page warned mothers whose visits were never affected.
alter table public.cc_day_status add column from_time time, add column theatre_id text,
 add constraint cc_day_status_times_check check (from_time is null or until_time is null or from_time<until_time);
-- She can say no to both times: pick another free one, ask for another day, or cancel. A new day has a time and a doctor.
alter table public.cc_day_visits drop constraint cc_day_visits_state_check, add column later_time time,
 add constraint cc_day_visits_state_check check (state in ('booked','arrived','cancelled','offered','moved','asked','come_now','can_wait','coming','later','other_day'));
-- One changed visit doesn't tell anyone where a mother will give birth. Trust in her doctor comes first, so the example says so.
update public.cc_stays set reason='Wants a particular doctor' where patient_id='ritu' and reason='A visit was cancelled or moved';
update public.cc_past_pregnancies set left_reason='family' where id in (select id from public.cc_past_pregnancies where left_reason='parents_home' order by id desc limit 8);
update public.cc_past_pregnancies set left_reason='family' where id in (select id from public.cc_past_pregnancies where left_reason='unknown' order by id desc limit 2);
-- She comes for her first scan on the day the visitor opens the demo.
update public.cc_appointments set requested_for=requested_for-interval '1 day',confirmed_for=confirmed_for-interval '1 day'
 where id='meenakshi-scan' and sandbox_id='00000000-0000-0000-0000-000000000001';
CREATE OR REPLACE FUNCTION public.cc_see_today(p_sid uuid, p_visit text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$select case
   when v.unwell then 'She has a warning sign'
   when exists(select 1 from public.cc_children c where c.sandbox_id=p_sid and c.mother_id=v.patient_id and c.birth_date>=public.cc_day_date()-k.after_birth_days) then 'First two weeks after birth'
   when w>=k.same_day_weeks then k.same_day_weeks||' weeks or more'
   when public.cc_at_risk(p_sid,v.patient_id) then 'She is high risk'
   when w is null then 'We don’t know how many weeks she is'
   else '' end
  from (select x.*,public.cc_visit_weeks(p_sid,x.patient_id,x.kind) w from public.cc_day_visits x where x.sandbox_id=p_sid and x.id=p_visit) v,
   (select * from public.cc_visit_rules order by version desc limit 1) k$function$;
-- The planned operation already on the list gets its start and who is operating.
update public.cc_day_status set from_time='09:00',note='Planned caesarean, visiting surgeon' where id='theatre-1' and note='Planned caesarean' and until_time='11:00';
-- One hospital: every doctor sees mothers in the same outpatient area.
update public.cc_day_status set place_id='clinic-main' where id='doc-latha';
CREATE OR REPLACE FUNCTION public.cc_day_free(p_sid uuid, p_doctor text, p_time time without time zone, p_visit text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$select exists(select 1 from public.cc_day_status d join public.cc_day_status c on c.sandbox_id=d.sandbox_id and c.id=d.place_id
   where d.sandbox_id=p_sid and d.id=p_doctor and d.kind='doctor' and c.state='open' and p_time between '09:00' and '16:30' and extract(minute from p_time) in (0,30) and extract(second from p_time)=0
    and (d.state='available' or (d.state in ('in_theatre','running_late') and (p_time>=d.until_time or p_time<d.from_time))))
  and not exists(select 1 from public.cc_day_visits v where v.sandbox_id=p_sid and v.id<>p_visit
    and ((v.doctor_id=p_doctor and v.at_time=p_time and v.state in ('booked','arrived','moved'))
      or (v.state='offered' and coalesce(v.offered_at,now())>now()-interval '30 minutes' and v.offers @> jsonb_build_array(jsonb_build_object('doctor_id',p_doctor,'time',to_char(p_time,'HH24:MI'))))))$function$;
CREATE OR REPLACE FUNCTION public.cc_clone_day(p_sid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tid uuid := '00000000-0000-0000-0000-000000000001'; begin
 if p_sid=tid then return; end if;
 delete from public.cc_day_cover where sandbox_id=p_sid;
 insert into public.cc_day_cover(sandbox_id,kind,name) select p_sid,kind,name from public.cc_day_cover where sandbox_id=tid;
 delete from public.cc_day_visits where sandbox_id=p_sid; delete from public.cc_day_status where sandbox_id=p_sid; delete from public.cc_stays where sandbox_id=p_sid;
 insert into public.cc_day_status(sandbox_id,id,kind,name,staff_id,place_id,state,from_time,until_time,theatre_id,note,updated_by,updated_at,position) select p_sid,id,kind,name,staff_id,place_id,state,from_time,until_time,theatre_id,note,updated_by,updated_at,position from public.cc_day_status where sandbox_id=tid;
 insert into public.cc_day_visits select p_sid,id,patient_id,name,phone_only,kind,doctor_id,at_time,state,first_time,offers,reason,handled_by,updated_at from public.cc_day_visits where sandbox_id=tid;
 insert into public.cc_stays select p_sid,patient_id,plan,reason,asked_by,asked_at,estimate_given,after_birth from public.cc_stays where sandbox_id=tid;
end $function$;
CREATE OR REPLACE FUNCTION public.cc_ops(p_token text, p_action text DEFAULT 'read'::text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare sid uuid; pid text; role_name text; result jsonb; part jsonb; stat jsonb; v_status public.cc_day_status; v_visit public.cc_day_visits; o jsonb;
 v_time time; v_from time; v_until time; v_theatre text; v_day date; v_text text := btrim(coalesce(p_payload->>'text','')); v_offers jsonb := '[]';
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
  v_until := case when p_payload->>'state' in ('in_theatre','running_late','in_use','cleaning') then nullif(p_payload->>'until','')::time end;
  v_from := case when p_payload->>'state' in ('in_theatre','in_use','cleaning') then nullif(p_payload->>'from','')::time end;
  if v_from>=v_until then raise exception 'The end must be after the start'; end if;
  -- An operation is one fact. The doctor's line and the theatre's line always change together, from the doctor's line.
  if v_status.kind='theatre' and exists(select 1 from public.cc_day_status d where d.sandbox_id=sid and d.theatre_id=v_status.id) then raise exception 'A doctor is using this theatre'; end if;
  v_theatre := case when p_payload->>'state'='in_theatre' then nullif(p_payload->>'theatre_id','') end;
  if v_theatre is not null then
   perform 1 from public.cc_day_status t where t.sandbox_id=sid and t.id=v_theatre and t.kind='theatre' and (t.state='free' or t.id=v_status.theatre_id) for update;
   if not found or v_status.kind<>'doctor' then raise exception 'That theatre is in use'; end if;
  end if;
  update public.cc_day_status set state='free',from_time=null,until_time=null,note='',updated_by=pid,updated_at=now() where sandbox_id=sid and id=v_status.theatre_id and id is distinct from v_theatre;
  update public.cc_day_status set state='in_use',from_time=v_from,until_time=v_until,note=v_status.name,updated_by=pid,updated_at=now() where sandbox_id=sid and id=v_theatre;
  update public.cc_day_status set state=p_payload->>'state',from_time=v_from,until_time=v_until,theatre_id=v_theatre,
   note=v_text,updated_by=pid,updated_at=now() where sandbox_id=sid and id=v_status.id;
  perform public.cc_log(sid,pid,'day_status_changed','day_status',v_status.id);
 elsif p_action='day_cover' then
  if role_name is null or role_name not in ('coordinator','admin') then raise exception 'Not allowed for this role'; end if;
  insert into public.cc_day_cover(sandbox_id,kind,name,set_by,set_at) values(sid,p_payload->>'kind',v_text,pid,now())
   on conflict (sandbox_id) do update set kind=excluded.kind,name=excluded.name,set_by=pid,set_at=now();
  perform public.cc_log(sid,pid,'day_backup_set','day_cover',p_payload->>'kind');
 elsif p_action in ('day_offer','day_settle','day_cancel','day_other_day','day_no_answer','day_later','day_ask','day_decide','day_told') then
  select * into v_visit from public.cc_day_visits where sandbox_id=sid and id=p_payload->>'id' for update;
  if not found or not (role_name='coordinator' or (role_name='clinician' and p_action='day_decide') or (role_name='patient' and coalesce(v_visit.patient_id=pid,false))) then raise exception 'Visit not found'; end if;
  if v_visit.state='arrived' then raise exception 'She has already arrived'; end if;
  -- Once a doctor has been asked, nobody can book around the doctor.
  if v_visit.state in ('asked','come_now','can_wait','coming') and p_action not in ('day_decide','day_told','day_no_answer') then raise exception 'A doctor is deciding'; end if;
  if role_name='coordinator' and p_action in ('day_settle','day_later') and p_payload->>'signs' is distinct from 'none' then raise exception 'Ask the warning signs first'; end if;
  if p_action='day_ask' then
   if role_name<>'coordinator' then raise exception 'Not allowed for this role'; end if;
   if v_text='' then raise exception 'Reason is required'; end if;
   update public.cc_day_visits set state='asked',asked_at=now(),offers='[]',reason=v_text,unwell=unwell or coalesce((p_payload->>'unwell')::boolean,false),handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_doctor_asked','day_visits',v_visit.id);
  elsif p_action='day_decide' then
   if role_name<>'clinician' then raise exception 'Not allowed for this role'; end if;
   if v_visit.state<>'asked' then raise exception 'Already decided'; end if;
   if p_payload->>'decision'='now' then
    update public.cc_day_visits set state='come_now',decided_by=pid,later_on=null,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   elsif p_payload->>'decision'='wait' then
    v_day := (p_payload->>'date')::date;
    if v_day is null or v_day not between public.cc_day_date()+1 and public.cc_day_date()+7 or extract(isodow from v_day)=7 then raise exception 'Choose a day in the next week'; end if;
    update public.cc_day_visits set state='can_wait',decided_by=pid,later_on=v_day,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   else raise exception 'Invalid decision'; end if;
   perform public.cc_log(sid,pid,'visit_doctor_decided','day_visits',v_visit.id);
  elsif p_action='day_told' then
   -- Before a doctor answers, the only thing she can be told is to come in.
   if role_name<>'coordinator' or v_visit.state not in ('asked','come_now','can_wait') then raise exception 'Not allowed'; end if;
   update public.cc_day_visits set state=case when state='can_wait' then 'later' else 'coming' end,later_time=case when state='can_wait' then nullif(p_payload->>'time','')::time end,doctor_id=case when state='can_wait' then coalesce(nullif(p_payload->>'doctor_id',''),doctor_id) else doctor_id end,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_mother_told','day_visits',v_visit.id);
  elsif p_action='day_later' then
   if role_name<>'coordinator' then raise exception 'Not allowed for this role'; end if;
   v_day := (p_payload->>'date')::date;
   if exists(select 1 from public.cc_day_visits x where x.sandbox_id=sid and x.id<>v_visit.id and x.state='later' and x.later_on=v_day and x.later_time=nullif(p_payload->>'time','')::time and x.doctor_id=coalesce(nullif(p_payload->>'doctor_id',''),v_visit.doctor_id)) then raise exception 'That time is taken'; end if;
   if v_day is null or public.cc_move_by(sid,v_visit.id) is null or v_day not between public.cc_day_date()+1 and public.cc_move_by(sid,v_visit.id) or extract(isodow from v_day)=7
    then raise exception 'A doctor must decide'; end if;
   update public.cc_day_visits set state='later',later_on=v_day,later_time=nullif(p_payload->>'time','')::time,doctor_id=coalesce(nullif(p_payload->>'doctor_id',''),doctor_id),decided_by=null,offers='[]',reason=case when v_text<>'' then v_text else reason end,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_moved_later','day_visits',v_visit.id);
  elsif p_action='day_other_day' then
   if role_name<>'patient' or v_visit.state not in ('booked','offered','moved') then raise exception 'Not allowed'; end if;
   if v_text='' then raise exception 'Reason is required'; end if;
   update public.cc_day_visits set state='other_day',offers='[]',reason=v_text,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_other_day_asked','day_visits',v_visit.id);
  elsif p_action='day_no_answer' then
   if role_name<>'coordinator' then raise exception 'Not allowed for this role'; end if;
   update public.cc_day_visits set calls=calls+1,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_call_no_answer','day_visits',v_visit.id);
  elsif p_action='day_offer' then
   if role_name<>'coordinator' then raise exception 'Not allowed for this role'; end if;
   if jsonb_typeof(p_payload->'offers') is distinct from 'array' or jsonb_array_length(p_payload->'offers') not between 1 and 2 then raise exception 'Offer one or two times'; end if;
   for o in select * from jsonb_array_elements(p_payload->'offers') loop
    v_time := (o->>'time')::time;
    if not public.cc_day_free(sid,o->>'doctor_id',v_time,v_visit.id) then raise exception 'That time is taken'; end if;
    v_offers := v_offers || jsonb_build_array(jsonb_build_object('doctor_id',o->>'doctor_id','time',to_char(v_time,'HH24:MI')));
   end loop;
   update public.cc_day_visits set state='offered',offered_at=now(),offers=v_offers,reason=v_text,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_times_offered','day_visits',v_visit.id);
  elsif p_action='day_settle' then
   v_time := (p_payload->>'time')::time;
   -- She takes a time she was offered, or any other free time later today. On a call, the coordinator can agree any free time.
   if role_name='patient' and not (v_visit.state='offered' and v_visit.offers @> jsonb_build_array(jsonb_build_object('doctor_id',p_payload->>'doctor_id','time',to_char(v_time,'HH24:MI'))))
     and not (v_visit.state in ('booked','offered','moved') and v_time>v_visit.at_time)
    then raise exception 'That time was not offered'; end if;
   if not public.cc_day_free(sid,p_payload->>'doctor_id',v_time,v_visit.id) then raise exception 'That time is taken'; end if;
   update public.cc_day_visits set state='moved',doctor_id=p_payload->>'doctor_id',at_time=v_time,offers='[]',
    reason=case when role_name='coordinator' and v_text<>'' then v_text else reason end,handled_by=coalesce(handled_by,case when role_name='coordinator' then pid end),updated_at=now()
    where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_moved','day_visits',v_visit.id);
  else
   if v_text='' then raise exception 'Reason is required'; end if;
   if v_visit.state='cancelled' then raise exception 'Already cancelled'; end if;
   update public.cc_day_visits set state=case when v_text='I’m not well' then 'asked' else 'cancelled' end,unwell=v_text='I’m not well',asked_at=case when v_text='I’m not well' then now() end,offers='[]',reason=v_text,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,'visit_cancelled','day_visits',v_visit.id);
  end if;
  -- A visit on another day leaves a task for that day, so she is missed at once if she doesn't come.
  if p_action in ('day_later','day_told') then
   insert into public.cc_tasks(id,sandbox_id,patient_id,title,owner_id,due_at,status)
    select 'later-'||x.id,sid,x.patient_id,'Check that '||split_part(x.name,' ',1)||' came for her moved visit',pid,(x.later_on+coalesce(x.later_time+interval '1 hour',time '12:00')) at time zone 'Asia/Kolkata','to_do'
    from public.cc_day_visits x where x.sandbox_id=sid and x.id=v_visit.id and x.state='later' and x.patient_id is not null
    on conflict (sandbox_id,id) do update set due_at=excluded.due_at,status='to_do',updated_at=now();
   result := null;
  end if;
 elsif p_action='stay_save' then
  if role_name is distinct from 'coordinator' then raise exception 'Not allowed for this role'; end if;
  update public.cc_stays set plan=p_payload->>'plan',reason=case when p_payload->>'plan' in ('unsure','elsewhere') then v_text else '' end,asked_by=pid,asked_at=now(),
   estimate_given=coalesce((p_payload->>'estimate_given')::boolean,estimate_given),after_birth=coalesce(p_payload->>'after_birth',after_birth)
   where sandbox_id=sid and patient_id=p_payload->>'patient_id' and public.cc_assigned(sid,pid,patient_id) and p_payload->>'plan' in ('here','unsure','elsewhere');
  if not found then raise exception 'Not found'; end if;
  perform public.cc_log(sid,pid,'birth_plan_recorded','stays',p_payload->>'patient_id');
 else
  if p_action in ('visit_confirm','visit_rebook') and role_name='coordinator' and exists(select 1 from public.cc_appointments x where x.sandbox_id=sid and x.id=p_payload->>'id' and x.child_id is null
    and (p_payload->>'date')::date>public.cc_book_by(sid,x.patient_id,case when p_action='visit_confirm' then (x.requested_for at time zone 'Asia/Kolkata')::date end))
   then raise exception 'A doctor must decide'; end if;
  result := public.cc_health(p_token,p_action,p_payload);
 end if;
 if result is null then result := public.cc_health(p_token,'read','{}'::jsonb); end if;

 v_day := (now() at time zone 'Asia/Kolkata')::date; if extract(isodow from v_day)=7 then v_day := v_day+1; end if;
 if role_name in ('coordinator','admin','clinician') then
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'kind',x.kind,'name',x.name,'staff_id',x.staff_id,'place_id',x.place_id,'state',x.state,
    'from',to_char(x.from_time,'HH24:MI'),'until',to_char(x.until_time,'HH24:MI'),'theatre_id',x.theatre_id,'note',x.note,'updated_by',x.updated_by,'updated_at',x.updated_at) order by x.position),'[]'::jsonb) into stat
   from public.cc_day_status x where x.sandbox_id=sid;
 else
  -- A mother needs only the names of the doctors she can be offered.
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'kind',x.kind,'name',x.name,'staff_id',null,'place_id',null,'state','','from',null,'until',null,'theatre_id',null,'note','','updated_by',null,'updated_at',null) order by x.position),'[]'::jsonb) into stat
   from public.cc_day_status x where x.sandbox_id=sid and x.kind='doctor' and role_name='patient';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'patient_id',x.patient_id,'name',x.name,'phone_only',x.phone_only,'kind',x.kind,'doctor_id',x.doctor_id,
   'time',to_char(x.at_time,'HH24:MI'),'first_time',to_char(x.first_time,'HH24:MI'),'state',x.state,'offers',x.offers,'reason',x.reason,'calls',x.calls,'offered_at',x.offered_at,'asked_at',x.asked_at,'later_on',x.later_on,'later_time',to_char(x.later_time,'HH24:MI'),
   'decided_by',(select full_name from public.cc_profiles p where p.sandbox_id=sid and p.id=x.decided_by),
   'see_today',case when role_name='patient' then '' else public.cc_see_today(sid,x.id) end,'move_by',case when role_name<>'patient' then public.cc_move_by(sid,x.id) end) order by x.at_time,x.id),'[]'::jsonb) into part
  from public.cc_day_visits x left join public.cc_day_status d on d.sandbox_id=x.sandbox_id and d.id=x.doctor_id where x.sandbox_id=sid
   and (role_name in ('coordinator','admin') or (role_name='clinician' and (d.staff_id=pid or x.state='asked')) or (role_name='patient' and x.patient_id=pid));
 result := result || jsonb_build_object('day',jsonb_build_object('date',to_char(v_day,'YYYY-MM-DD'),'status',stat,'visits',part,
   -- For the mother: every free time after her own today, so two offers are never her only choice.
   'free',case when role_name='patient' then (select coalesce(jsonb_agg(jsonb_build_object('doctor_id',d.id,'time',to_char(t.at::time,'HH24:MI')) order by t.at,d.id<>x.doctor_id,d.position),'[]'::jsonb)
     from public.cc_day_visits x join public.cc_day_status d on d.sandbox_id=x.sandbox_id and d.kind='doctor' cross join generate_series(timestamp '2000-01-01 09:00',timestamp '2000-01-01 16:30',interval '30 minutes') t(at)
     where x.sandbox_id=sid and x.patient_id=pid and x.state in ('booked','offered','moved') and t.at::time>x.at_time and public.cc_day_free(sid,d.id,t.at::time,x.id)) else '[]'::jsonb end,
   'cover',case when role_name in ('coordinator','admin','clinician') then (select jsonb_build_object('kind',c.kind,'name',c.name) from public.cc_day_cover c where c.sandbox_id=sid) end,
   'rules',(select jsonb_build_object('version',k.version,'status',k.status,'approved_by',k.approved_by,'approved_on',k.approved_on,'doctor_minutes',k.doctor_minutes) from public.cc_visit_rules k order by k.version desc limit 1)));
 if role_name='coordinator' then
  -- The last day each open visit can be booked for without a doctor.
  select coalesce(jsonb_agg(case when x->>'child_id' is null and x->>'status' in ('missed','requested','sent_to_scheduling') then
     x||jsonb_build_object('book_by',public.cc_book_by(sid,x->>'patient_id',case when x->>'status'<>'missed' then ((x->>'requested_for')::timestamptz at time zone 'Asia/Kolkata')::date end)) else x end order by i),'[]'::jsonb) into part
   from jsonb_array_elements(coalesce(result->'appointments','[]'::jsonb)) with ordinality q(x,i);
  result := result || jsonb_build_object('appointments',part);
  -- Weeks and her answer only. No readings, reports or replies.
  select coalesce(jsonb_agg(jsonb_build_object('patient_id',x.patient_id,'name',p.full_name,'phone_only',p.has_smartphone is false,'due_date',g.due_date,
    'plan',x.plan,'reason',x.reason,'asked_at',x.asked_at,'estimate_given',x.estimate_given,'after_birth',x.after_birth)),'[]'::jsonb) into part
   from public.cc_stays x join public.cc_profiles p on p.sandbox_id=x.sandbox_id and p.id=x.patient_id
   join public.cc_pregnancies g on g.sandbox_id=x.sandbox_id and g.patient_id=x.patient_id and g.status='active'
   where x.sandbox_id=sid and public.cc_assigned(sid,pid,x.patient_id);
  result := result || jsonb_build_object('stays',part);
 end if;
 return result;
end $function$;
