-- Phase 3: symptom check with fixed rules, clinician queue actions, coordinator board actions, and data fixes.
create function public.cc_log(p_sid uuid,p_actor text,p_action text,p_entity text,p_id text) returns void language sql security definer set search_path=public as
$$insert into public.cc_audit_log(id,sandbox_id,actor_id,action,entity,entity_id,occurred_at) values(gen_random_uuid()::text,p_sid,p_actor,p_action,p_entity,p_id,clock_timestamp())$$;
revoke all on function public.cc_log(uuid,text,text,text,text) from public,anon,authenticated;
-- Clinic visits never fall on a Sunday: past ones move to Saturday, coming ones to Monday.
create function public.cc_after_clone(p_sid uuid) returns void language sql security definer set search_path=public as
$$update public.cc_appointments a set requested_for=a.requested_for+x.d, confirmed_for=a.confirmed_for+x.d
 from (select id, case when coalesce(confirmed_for,requested_for)<now() then interval '-1 day' else interval '1 day' end d from public.cc_appointments
  where sandbox_id=p_sid and extract(isodow from (coalesce(confirmed_for,requested_for) at time zone 'Asia/Kolkata'))=7) x
 where a.sandbox_id=p_sid and a.id=x.id$$;
revoke all on function public.cc_after_clone(uuid) from public,anon,authenticated;
-- Owner-supplied reasons replace the generic one, in the starting records and every open space.
update public.cc_care_steps set reason='Confirms your dates and checks early development' where title='Early scan';
update public.cc_care_steps set reason='Checks your health and prepares you for labour' where title='38-week visit';
update public.cc_care_steps set reason='Reviews your health and next steps for birth' where title='40-week visit';
update public.cc_care_steps set reason='Checks your recovery, feeding and mood' where title like 'Mother follow-up%';
update public.cc_care_steps set reason='Checks feeding, weight and general health' where title like 'Baby follow-up%';
update public.cc_care_step_templates set reason='Confirms your dates and checks early development' where title='Early scan';
update public.cc_care_step_templates set reason='Checks your health and prepares you for labour' where title='38-week visit';
update public.cc_care_step_templates set reason='Reviews your health and next steps for birth' where title='40-week visit';
update public.cc_care_step_templates set reason='Checks your recovery, feeding and mood' where title like 'Mother follow-up%';
update public.cc_care_step_templates set reason='Checks feeding, weight and general health' where title like 'Baby follow-up%';
select public.cc_after_clone(id) from public.cc_sandboxes where not is_template;
create or replace function public.cc_care(p_token text, p_action text default 'read', p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; pid text; role_name text; result jsonb; part jsonb; part2 jsonb; today date;
 v_key text; v_date date; v_type text; v_child text; v_cat text; v_grantee text; v_on boolean; v_text text; v_id text; n integer;
 v_consent public.cc_consents; v_before text; v_urg text; v_rule text; v_owner text; v_backup text; v_pat text; v_ts timestamptz; v_alert public.cc_alerts; v_appt public.cc_appointments; v_task public.cc_tasks; v_clinic public.cc_clinic_settings;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 if p_action not in ('read','request_visit','cancel_visit','set_sharing','save_question','set_contact','report_symptom','ack_alert','answer_alert','close_alert','visit_send','visit_confirm','visit_decline','visit_rebook','task_call','task_next','task_done') then raise exception 'Invalid action'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,0));
 select s.sandbox_id,s.active_profile_id into sid,pid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 select r.role into role_name from public.cc_user_roles r where r.sandbox_id=sid and r.profile_id=pid;
 today := (now() at time zone 'Asia/Kolkata')::date;
 -- Every write below belongs to the active patient only; the identity comes from the session, never the payload.
 if p_action in ('request_visit','cancel_visit','set_sharing','save_question','set_contact','report_symptom') and role_name is distinct from 'patient' then raise exception 'Not allowed for this role'; end if;
 if p_action in ('ack_alert','answer_alert','close_alert') and role_name is distinct from 'clinician' then raise exception 'Not allowed for this role'; end if;
 if p_action in ('visit_send','visit_confirm','visit_decline','visit_rebook','task_call','task_next','task_done') and role_name is distinct from 'coordinator' then raise exception 'Not allowed for this role'; end if;
 select * into v_clinic from public.cc_clinic_settings where id='clinic';
 -- An urgent report nobody has acknowledged in time moves to the backup clinician, with an event.
 for v_alert in select a.* from public.cc_alerts a where a.sandbox_id=sid and a.urgency='urgent' and a.status='saved' and a.due_at<now() and a.owner_id<>a.backup_id loop
  update public.cc_alerts set owner_id=backup_id where sandbox_id=sid and id=v_alert.id;
  insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,v_alert.id,'escalated',null,now());
  perform public.cc_log(sid,null,'alert_moved_to_backup','alerts',v_alert.id);
 end loop;

 if p_action='request_visit' then
  v_key := p_payload->>'request_key'; v_type := p_payload->>'type'; v_child := nullif(p_payload->>'child_id','');
  if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
  if v_type is null or v_type not in ('routine visit','follow-up') then raise exception 'Invalid visit type'; end if;
  if coalesce(p_payload->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid date'; end if;
  v_date := (p_payload->>'date')::date;
  if v_date <= today or v_date > today + 180 then raise exception 'Date out of range'; end if;
  if extract(isodow from v_date) = 7 then raise exception 'Clinic closed'; end if;
  if exists(select 1 from public.cc_pregnancies where sandbox_id=sid and patient_id=pid and status='loss') then raise exception 'Routine requests are paused'; end if;
  if v_child is not null and not exists(select 1 from public.cc_children where sandbox_id=sid and id=v_child and mother_id=pid) then raise exception 'Child not found'; end if;
  -- request_key is unique per space, so a double tap creates one record.
  insert into public.cc_appointments(id,sandbox_id,patient_id,child_id,type,requested_for,status,request_key)
   values('visit-'||v_key,sid,pid,v_child,v_type,(v_date + time '09:00') at time zone 'Asia/Kolkata','requested',v_key)
   on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then insert into public.cc_audit_log(id,sandbox_id,actor_id,action,entity,entity_id,after_data,occurred_at)
   values(gen_random_uuid()::text,sid,pid,'visit_requested','appointments','visit-'||v_key,jsonb_build_object('status','requested'),now()); end if;

 elsif p_action='cancel_visit' then
  v_id := p_payload->>'id';
  update public.cc_appointments set status='cancelled', status_reason='Cancelled by patient'
   where sandbox_id=sid and id=v_id and patient_id=pid and status='requested';
  if not found then raise exception 'Only a waiting request can be cancelled'; end if;
  insert into public.cc_audit_log(id,sandbox_id,actor_id,action,entity,entity_id,before_data,after_data,occurred_at)
   values(gen_random_uuid()::text,sid,pid,'visit_request_cancelled','appointments',v_id,jsonb_build_object('status','requested'),jsonb_build_object('status','cancelled'),now());

 elsif p_action='set_sharing' then
  v_cat := p_payload->>'category'; v_grantee := p_payload->>'grantee_id';
  if v_cat is null or v_cat not in ('visits','care_plan','warning_signs') then raise exception 'This category cannot be shared'; end if;
  if jsonb_typeof(p_payload->'granted') is distinct from 'boolean' then raise exception 'Invalid choice'; end if;
  v_on := (p_payload->>'granted')::boolean;
  if not exists(select 1 from public.cc_care_links where sandbox_id=sid and patient_id=pid and caregiver_id=v_grantee and status='active') then raise exception 'No linked caregiver'; end if;
  select * into v_consent from public.cc_consents where sandbox_id=sid and patient_id=pid and grantee_id=v_grantee and category=v_cat for update;
  if not found then raise exception 'Consent record not found'; end if;
  if (v_consent.status='granted') is distinct from v_on then
   -- Each change is a new consent version; the earlier state stays in the audit trail.
   update public.cc_consents set status=case when v_on then 'granted' else 'withdrawn' end, version=version+1,
    granted_at=case when v_on then now() else granted_at end, withdrawn_at=case when v_on then null else now() end
    where sandbox_id=sid and id=v_consent.id;
   insert into public.cc_audit_log(id,sandbox_id,actor_id,action,entity,entity_id,before_data,after_data,occurred_at)
    values(gen_random_uuid()::text,sid,pid,case when v_on then 'consent_granted' else 'consent_withdrawn' end,'consents',v_consent.id,
     jsonb_build_object('status',v_consent.status,'version',v_consent.version),
     jsonb_build_object('status',case when v_on then 'granted' else 'withdrawn' end,'version',v_consent.version+1),now());
  end if;

 elsif p_action='save_question' then
  v_key := p_payload->>'request_key'; v_text := btrim(coalesce(p_payload->>'question',''));
  if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
  if char_length(v_text) < 1 or char_length(v_text) > 500 then raise exception 'Question must be 1 to 500 characters'; end if;
  insert into public.cc_saved_questions(id,sandbox_id,patient_id,question,status) values('question-'||v_key,sid,pid,v_text,'saved') on conflict do nothing;
  get diagnostics n = row_count;
  -- The audit entry records that a question was saved, never its words.
  if n > 0 then insert into public.cc_audit_log(id,sandbox_id,actor_id,action,entity,entity_id,after_data,occurred_at)
   values(gen_random_uuid()::text,sid,pid,'question_saved','saved_questions','question-'||v_key,jsonb_build_object('status','saved'),now()); end if;

 elsif p_action='set_contact' then
  v_text := p_payload->>'value';
  if v_text is null or v_text not in ('app','sms','phone') then raise exception 'Invalid contact choice'; end if;
  select contact_preference into v_before from public.cc_profiles where sandbox_id=sid and id=pid for update;
  if v_before is distinct from v_text then
   update public.cc_profiles set contact_preference=v_text where sandbox_id=sid and id=pid;
   insert into public.cc_audit_log(id,sandbox_id,actor_id,action,entity,entity_id,before_data,after_data,occurred_at)
    values(gen_random_uuid()::text,sid,pid,'contact_preference_changed','profiles',pid,jsonb_build_object('contact_preference',v_before),jsonb_build_object('contact_preference',v_text),now());
  end if;

 elsif p_action='report_symptom' then
  v_key := p_payload->>'request_key'; v_cat := p_payload->>'symptom'; v_text := p_payload->>'severity'; v_child := nullif(p_payload->>'child_id','');
  if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
  if v_text is null or v_text not in ('mild','moderate','severe') then raise exception 'Invalid severity'; end if;
  if not exists(select 1 from public.cc_symptom_catalog where id=v_cat) then raise exception 'Unknown symptom'; end if;
  v_ts := (p_payload->>'started_at')::timestamptz;
  if v_ts is null or v_ts > now() + interval '5 minutes' or v_ts < now() - interval '60 days' then raise exception 'Invalid start time'; end if;
  if v_child is not null and not exists(select 1 from public.cc_children where sandbox_id=sid and id=v_child and mother_id=pid) then raise exception 'Child not found'; end if;
  -- Fixed rules decide urgency. If more than one matches, the highest urgency wins.
  select r.id,r.urgency into v_rule,v_urg from public.cc_safety_rules r where r.symptom_code=v_cat and (r.severity='any' or v_text = any(string_to_array(r.severity,',')))
   order by case r.urgency when 'urgent' then 1 when 'same_day' then 2 else 3 end limit 1;
  if v_urg is null then v_urg := 'same_day'; end if;
  select staff_id into v_owner from public.cc_care_assignments where sandbox_id=sid and patient_id=pid and assignment_role='owner' and active limit 1;
  select staff_id into v_backup from public.cc_care_assignments where sandbox_id=sid and patient_id=pid and assignment_role='backup' and active limit 1;
  if v_owner is null then raise exception 'No care owner'; end if;
  insert into public.cc_symptom_reports(id,sandbox_id,patient_id,child_id,reported_by,symptom_code,severity,started_at,note,matched_rule_id,request_key)
   values('report-'||v_key,sid,pid,v_child,pid,regexp_replace(v_cat,'^(mother|newborn|both)-',''),v_text,v_ts,nullif(left(btrim(coalesce(p_payload->>'note','')),500),''),v_rule,v_key) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then
   insert into public.cc_alerts(id,sandbox_id,report_id,urgency,status,owner_id,backup_id,due_at) values('alert-'||v_key,sid,'report-'||v_key,v_urg,'saved',v_owner,coalesce(v_backup,v_owner),
    now() + make_interval(mins => case v_urg when 'urgent' then v_clinic.urgent_minutes when 'same_day' then v_clinic.same_day_minutes else v_clinic.routine_minutes end));
   insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,'alert-'||v_key,'created',pid,now());
   perform public.cc_log(sid,pid,'symptom_reported','symptom_reports','report-'||v_key);
  end if;

 elsif p_action in ('ack_alert','answer_alert','close_alert') then
  select a.* into v_alert from public.cc_alerts a where a.sandbox_id=sid and a.id=p_payload->>'id' for update;
  if not found then raise exception 'Report not found'; end if;
  select r.patient_id into v_pat from public.cc_symptom_reports r where r.sandbox_id=sid and r.id=v_alert.report_id;
  if not public.cc_assigned(sid,pid,v_pat) then raise exception 'Not your patient'; end if;
  if v_alert.status='closed' then raise exception 'Already closed'; end if;
  v_text := btrim(coalesce(p_payload->>'text',''));
  if p_action='ack_alert' then
   if v_alert.status<>'saved' then raise exception 'Already acknowledged'; end if;
   update public.cc_alerts set status='seen',acknowledged_at=now() where sandbox_id=sid and id=v_alert.id;
   insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,v_alert.id,'acknowledged',pid,now());
   perform public.cc_log(sid,pid,'alert_acknowledged','alerts',v_alert.id);
  else
   if char_length(v_text)<1 or char_length(v_text)>500 then raise exception 'Text must be 1 to 500 characters'; end if;
   if v_alert.acknowledged_at is null then
    insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,v_alert.id,'acknowledged',pid,now());
   end if;
   if p_action='answer_alert' then
    update public.cc_alerts set status='answered',outcome=v_text,acknowledged_at=coalesce(acknowledged_at,now()) where sandbox_id=sid and id=v_alert.id;
    insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,v_alert.id,'answered',pid,clock_timestamp());
    perform public.cc_log(sid,pid,'alert_answered','alerts',v_alert.id);
    if nullif(btrim(coalesce(p_payload->>'follow_up','')),'') is not null then
     v_key := p_payload->>'request_key';
     if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
     if char_length(btrim(p_payload->>'follow_up'))>120 then raise exception 'Follow-up title too long'; end if;
     v_date := (p_payload->>'follow_up_date')::date;
     if v_date is null or v_date < today or v_date > today + 60 then raise exception 'Invalid follow-up date'; end if;
     select staff_id into v_owner from public.cc_care_assignments where sandbox_id=sid and patient_id=v_pat and assignment_role='coordinator' and active limit 1;
     if v_owner is null then raise exception 'No coordinator'; end if;
     insert into public.cc_tasks(id,sandbox_id,patient_id,title,owner_id,due_at,status) values('task-'||v_key,sid,v_pat,btrim(p_payload->>'follow_up'),v_owner,(v_date + time '17:00') at time zone 'Asia/Kolkata','to_do') on conflict do nothing;
     get diagnostics n = row_count;
     if n > 0 then
      insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,v_alert.id,'assigned',pid,clock_timestamp());
      perform public.cc_log(sid,pid,'follow_up_assigned','tasks','task-'||v_key);
     end if;
    end if;
   else
    update public.cc_alerts set status='closed',closed_at=now(),acknowledged_at=coalesce(acknowledged_at,now()),outcome=coalesce(outcome||' ','')||'Closed: '||v_text where sandbox_id=sid and id=v_alert.id;
    insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,v_alert.id,'closed',pid,clock_timestamp());
    perform public.cc_log(sid,pid,'alert_closed','alerts',v_alert.id);
   end if;
  end if;

 elsif p_action in ('visit_send','visit_confirm','visit_decline','visit_rebook') then
  select * into v_appt from public.cc_appointments where sandbox_id=sid and id=p_payload->>'id' for update;
  if not found or not public.cc_assigned(sid,pid,v_appt.patient_id) then raise exception 'Visit not found'; end if;
  v_text := btrim(coalesce(p_payload->>'text',''));
  if p_action in ('visit_confirm','visit_rebook') then
   if coalesce(p_payload->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(p_payload->>'time','') !~ '^\d{2}:\d{2}$' then raise exception 'Invalid date or time'; end if;
   v_date := (p_payload->>'date')::date;
   if v_date < today or v_date > today + 300 then raise exception 'Date out of range'; end if;
   if extract(isodow from v_date)=7 then raise exception 'Clinic closed'; end if;
   if (p_payload->>'time')::time < v_clinic.opening_time or (p_payload->>'time')::time > v_clinic.closing_time then raise exception 'Outside clinic hours'; end if;
   if char_length(v_text)<1 or char_length(v_text)>120 then raise exception 'Place is required'; end if;
   v_ts := (v_date + (p_payload->>'time')::time) at time zone 'Asia/Kolkata';
  end if;
  if p_action='visit_send' then
   if v_appt.status<>'requested' then raise exception 'Not a waiting request'; end if;
   update public.cc_appointments set status='sent_to_scheduling',handled_by=pid where sandbox_id=sid and id=v_appt.id;
  elsif p_action='visit_confirm' then
   if v_appt.status not in ('requested','sent_to_scheduling') then raise exception 'Not a waiting request'; end if;
   update public.cc_appointments set status='confirmed',confirmed_for=v_ts,location=v_text,handled_by=pid where sandbox_id=sid and id=v_appt.id;
  elsif p_action='visit_decline' then
   if v_appt.status not in ('requested','sent_to_scheduling') then raise exception 'Not a waiting request'; end if;
   if char_length(v_text)<1 or char_length(v_text)>300 then raise exception 'Reason is required'; end if;
   update public.cc_appointments set status='declined',status_reason=v_text,handled_by=pid where sandbox_id=sid and id=v_appt.id;
  else
   if v_appt.status not in ('missed','declined','cancelled') then raise exception 'Only a missed or closed visit can be rebooked'; end if;
   v_key := p_payload->>'request_key';
   if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
   insert into public.cc_appointments(id,sandbox_id,patient_id,child_id,type,requested_for,confirmed_for,location,status,handled_by,request_key)
    values('visit-'||v_key,sid,v_appt.patient_id,v_appt.child_id,v_appt.type,v_ts,v_ts,v_text,'confirmed',pid,v_key) on conflict do nothing;
  end if;
  perform public.cc_log(sid,pid,p_action,'appointments',v_appt.id);

 elsif p_action in ('task_call','task_next','task_done') then
  select * into v_task from public.cc_tasks where sandbox_id=sid and id=p_payload->>'id' for update;
  if not found or not public.cc_assigned(sid,pid,v_task.patient_id) then raise exception 'Task not found'; end if;
  if v_task.status='done' then raise exception 'Task already done'; end if;
  v_text := btrim(coalesce(p_payload->>'text',''));
  if p_action='task_call' then
   if coalesce(p_payload->>'result','') not in ('answered','no_answer') then raise exception 'Invalid call result'; end if;
   if char_length(v_text)>300 then raise exception 'Note too long'; end if;
   insert into public.cc_contact_attempts(id,sandbox_id,task_id,channel,result,note,actor_id) values(gen_random_uuid()::text,sid,v_task.id,'phone',p_payload->>'result',nullif(v_text,''),pid);
  elsif p_action='task_next' then
   if coalesce(p_payload->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid date'; end if;
   v_date := (p_payload->>'date')::date;
   if v_date < today or v_date > today + 120 then raise exception 'Date out of range'; end if;
   update public.cc_tasks set due_at=(v_date + time '17:00') at time zone 'Asia/Kolkata' where sandbox_id=sid and id=v_task.id;
  else
   if char_length(v_text)<1 or char_length(v_text)>300 then raise exception 'Outcome is required'; end if;
   update public.cc_tasks set status='done',outcome=v_text where sandbox_id=sid and id=v_task.id;
  end if;
  perform public.cc_log(sid,pid,p_action,'tasks',v_task.id);
 end if;

 result := public.cc_demo(p_token,'read');

 if role_name='patient' then
  -- A plan reaches the patient only after a second clinician has approved and published it.
  select coalesce(jsonb_agg(p),'[]'::jsonb) into part from jsonb_array_elements(result->'care_plans') p where p->>'status'='published';
  select coalesce(jsonb_agg(s),'[]'::jsonb) into part2 from jsonb_array_elements(result->'care_steps') s
   where exists(select 1 from jsonb_array_elements(part) p where p->>'id'=s->>'plan_id');
  result := result || jsonb_build_object('care_plans',part,'care_steps',part2);

  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',p.full_name,'assignment_role',a.assignment_role)
    order by case a.assignment_role when 'owner' then 1 when 'backup' then 2 else 3 end),'[]'::jsonb) into part
   from public.cc_care_assignments a join public.cc_profiles p on p.sandbox_id=a.sandbox_id and p.id=a.staff_id
   where a.sandbox_id=sid and a.patient_id=pid and a.active;
  result := result || jsonb_build_object('care_team',part);

  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'question',q.question,'status',q.status,'answer',q.answer,'created_at',q.created_at) order by q.created_at desc),'[]'::jsonb) into part
   from public.cc_saved_questions q where q.sandbox_id=sid and q.patient_id=pid;
  result := result || jsonb_build_object('saved_questions',part);

  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'symptom',replace(r.symptom_code,'_',' '),'severity',r.severity,'reported_at',r.created_at,'status',a.status,'urgency',a.urgency,'reply',a.outcome) order by r.created_at desc),'[]'::jsonb) into part
   from public.cc_symptom_reports r join public.cc_alerts a on a.sandbox_id=r.sandbox_id and a.report_id=r.id
   where r.sandbox_id=sid and r.patient_id=pid;
  result := result || jsonb_build_object('my_reports',part);

  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'patient_id',pid,'title',x.title,'body',x.body) order by x.id),'[]'::jsonb) into part
   from public.cc_articles x where x.published_in_demo and (
    (x.id='article-3' and exists(select 1 from public.cc_pregnancies g where g.sandbox_id=sid and g.patient_id=pid and g.status='active'))
    or (x.id='article-7' and exists(select 1 from public.cc_pregnancies g where g.sandbox_id=sid and g.patient_id=pid and g.status='postpartum'))
    or (x.id='article-11' and exists(select 1 from public.cc_children c where c.sandbox_id=sid and c.mother_id=pid)));
  result := result || jsonb_build_object('warning_signs',part);
  -- The symptom list and its fixed rules travel with the page, so guidance still shows if the network fails.
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'label',c.label,'population',c.population,'rules',
    (select coalesce(jsonb_agg(jsonb_build_object('severity',r.severity,'urgency',r.urgency)),'[]'::jsonb) from public.cc_safety_rules r where r.symptom_code=c.id)) order by c.population,c.label),'[]'::jsonb) into part
   from public.cc_symptom_catalog c;
  result := result || jsonb_build_object('symptoms',part);
 elsif role_name='caregiver' then
  -- Warning signs follow the same consent check as plans and visits: withdrawn means absent, not hidden.
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'patient_id',l.patient_id,'title',x.title,'body',x.body) order by x.id),'[]'::jsonb) into part
   from public.cc_care_links l join public.cc_pregnancies g on g.sandbox_id=l.sandbox_id and g.patient_id=l.patient_id
   join public.cc_articles x on x.published_in_demo and ((x.id='article-3' and g.status='active') or (x.id='article-7' and g.status='postpartum'))
   where l.sandbox_id=sid and l.caregiver_id=pid and l.status='active' and public.cc_shared(sid,pid,l.patient_id,'warning_signs');
  result := result || jsonb_build_object('warning_signs',part);
 end if;

 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'patient_id',l.patient_id,'caregiver_id',l.caregiver_id,'patient_name',pp.full_name,'caregiver_name',cp.full_name,'relationship',l.relationship,'status',l.status) order by l.id),'[]'::jsonb) into part
  from public.cc_care_links l join public.cc_profiles pp on pp.sandbox_id=l.sandbox_id and pp.id=l.patient_id join public.cc_profiles cp on cp.sandbox_id=l.sandbox_id and cp.id=l.caregiver_id
  where l.sandbox_id=sid and ((role_name='patient' and l.patient_id=pid) or (role_name='caregiver' and l.caregiver_id=pid and l.status='active'));
 result := result || jsonb_build_object('care_links',part);

 if role_name in ('clinician','coordinator') then
  select coalesce(jsonb_agg(x.v),'[]'::jsonb) into part from (
   select coalesce(a.patient_id,a.child_id) v from public.cc_care_assignments a where a.sandbox_id=sid and a.staff_id=pid and a.active) x;
  select coalesce(jsonb_object_agg(c.id,c.name),'{}'::jsonb) into part2 from public.cc_children c where c.sandbox_id=sid and public.cc_assigned(sid,pid,c.mother_id);
  result := result || jsonb_build_object('assigned_ids',part,'child_names',part2);
  select coalesce(jsonb_agg(jsonb_build_object('id',k.id,'task_id',k.task_id,'result',k.result,'note',k.note,'created_at',k.created_at) order by k.created_at),'[]'::jsonb) into part
   from public.cc_contact_attempts k join public.cc_tasks t on t.sandbox_id=k.sandbox_id and t.id=k.task_id where k.sandbox_id=sid and public.cc_assigned(sid,pid,t.patient_id);
  result := result || jsonb_build_object('calls',part);
 end if;
 if role_name='clinician' then
  -- Clinicians see the report and its outcome; this list never reaches coordinators or admins.
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'patient_id',r.patient_id,'child_id',r.child_id,'symptom',replace(r.symptom_code,'_',' '),'severity',r.severity,'note',r.note,
    'urgency',a.urgency,'status',a.status,'created_at',a.created_at,'due_at',a.due_at,'owner_id',a.owner_id,'backup_id',a.backup_id,'outcome',a.outcome,
    'moved',exists(select 1 from public.cc_alert_events e where e.sandbox_id=sid and e.alert_id=a.id and e.event='escalated')) order by a.created_at),'[]'::jsonb) into part
   from public.cc_alerts a join public.cc_symptom_reports r on r.sandbox_id=a.sandbox_id and r.id=a.report_id where a.sandbox_id=sid and public.cc_assigned(sid,pid,r.patient_id);
  result := result || jsonb_build_object('queue',part);
 end if;
 if role_name='admin' then
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'symptom',c.label,'population',c.population,'severity',r.severity,'urgency',r.urgency,'version',r.version,'review_status',r.review_status) order by c.population,c.label,r.id),'[]'::jsonb) into part
   from public.cc_safety_rules r join public.cc_symptom_catalog c on c.id=r.symptom_code;
  select coalesce(jsonb_agg(x.v),'[]'::jsonb) into part2 from (
   select jsonb_build_object('id',id,'kind','Article','title',title,'version',version,'review_status',review_status) v from public.cc_articles
   union all select jsonb_build_object('id',id,'kind','Vaccine','title',vaccine_code,'version',version,'review_status',review_status) from public.cc_vaccine_schedule
   union all select jsonb_build_object('id',id,'kind','Milestone','title',description,'version',version,'review_status',review_status) from public.cc_milestones) x;
  result := result || jsonb_build_object('rules',part,'content',part2);
 end if;

 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'message_key',x.message_key,'channel',x.channel,'status',x.status,'sent_at',x.sent_at) order by x.created_at desc),'[]'::jsonb) into part
  from public.cc_notifications x where x.sandbox_id=sid and x.profile_id=pid;
 result := result || jsonb_build_object('notifications',part);

 select coalesce(jsonb_object_agg(t.id,jsonb_build_object('title',t.title,'body',btrim(t.body))),'{}'::jsonb) into part from public.cc_message_templates t;
 result := result || jsonb_build_object('templates',part,'today',to_char(today,'YYYY-MM-DD'));
 return result;
end $$;

create or replace function public.cc_demo(p_token text,p_action text default 'read',p_profile text default null) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; pid text; role_name text; part jsonb; result jsonb:='{}'; counts jsonb:='{}'; n bigint; shift_days integer; shift_time interval;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 if p_action not in ('create','read','switch','reset') then raise exception 'Invalid action'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,0));
 delete from public.cc_sandboxes where not is_template and expires_at<=now();
 select s.sandbox_id,s.active_profile_id into sid,pid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then
  if p_action <> 'create' then raise exception 'Visitor session expired'; end if;
  insert into public.cc_sandboxes default values returning id into sid;
  select ((now() at time zone 'Asia/Kolkata')::date-(last_reset_at at time zone 'Asia/Kolkata')::date),now()-last_reset_at into shift_days,shift_time from public.cc_sandboxes where id='00000000-0000-0000-0000-000000000001'::uuid;
  insert into public.cc_profiles (id,sandbox_id,created_at,updated_at,full_name,phone,language,contact_preference,has_smartphone) select x.id,sid,x.created_at + shift_time,now(),x.full_name,x.phone,x.language,x.contact_preference,x.has_smartphone from public.cc_profiles x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_user_roles (id,sandbox_id,created_at,updated_at,profile_id,role) select x.id,sid,x.created_at + shift_time,now(),x.profile_id,x.role from public.cc_user_roles x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_pregnancies (id,sandbox_id,created_at,updated_at,patient_id,due_date,dating_source,dating_status,confirmed_by,status,risk_level,risk_set_by) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.due_date + shift_days,x.dating_source,x.dating_status,x.confirmed_by,x.status,x.risk_level,x.risk_set_by from public.cc_pregnancies x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_birth_events (id,sandbox_id,created_at,updated_at,pregnancy_id,occurred_at,delivery_type,outcome,recorded_by,handover_status,accepted_by) select x.id,sid,x.created_at + shift_time,now(),x.pregnancy_id,x.occurred_at + shift_days * interval '1 day',x.delivery_type,x.outcome,x.recorded_by,x.handover_status,x.accepted_by from public.cc_birth_events x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_children (id,sandbox_id,created_at,updated_at,mother_id,birth_event_id,name,birth_date,sex,birth_order,gestation_at_birth_weeks,care_path) select x.id,sid,x.created_at + shift_time,now(),x.mother_id,x.birth_event_id,x.name,x.birth_date + shift_days,x.sex,x.birth_order,x.gestation_at_birth_weeks,x.care_path from public.cc_children x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_assignments (id,sandbox_id,created_at,updated_at,patient_id,child_id,staff_id,assignment_role,active) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.staff_id,x.assignment_role,x.active from public.cc_care_assignments x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_links (id,sandbox_id,created_at,updated_at,patient_id,caregiver_id,relationship,status) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.caregiver_id,x.relationship,x.status from public.cc_care_links x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_consents (id,sandbox_id,created_at,updated_at,patient_id,grantee_id,category,status,version,granted_at,withdrawn_at) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.grantee_id,x.category,x.status,x.version,x.granted_at + shift_days * interval '1 day',x.withdrawn_at + shift_days * interval '1 day' from public.cc_consents x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_plans (id,sandbox_id,created_at,updated_at,patient_id,child_id,version,status,author_id,approver_id,published_at) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.version,x.status,x.author_id,x.approver_id,x.published_at + shift_days * interval '1 day' from public.cc_care_plans x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_steps (id,sandbox_id,created_at,updated_at,plan_id,template_code,title,reason,due_start,due_end,owner_id,status,completed_at,confirmed_by,confirmation_source) select x.id,sid,x.created_at + shift_time,now(),x.plan_id,x.template_code,x.title,x.reason,x.due_start + shift_days,x.due_end + shift_days,x.owner_id,x.status,x.completed_at + shift_days * interval '1 day',x.confirmed_by,x.confirmation_source from public.cc_care_steps x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_appointments (id,sandbox_id,created_at,updated_at,patient_id,child_id,type,requested_for,confirmed_for,location,status,status_reason,handled_by,request_key) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.type,x.requested_for + shift_days * interval '1 day',x.confirmed_for + shift_days * interval '1 day',x.location,x.status,x.status_reason,x.handled_by,x.request_key from public.cc_appointments x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_results (id,sandbox_id,created_at,updated_at,patient_id,title,resulted_on,source,review_status,reviewed_by) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.title,x.resulted_on + shift_days,x.source,x.review_status,x.reviewed_by from public.cc_results x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_saved_questions (id,sandbox_id,created_at,updated_at,patient_id,question,status,answered_by,answer) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.question,x.status,x.answered_by,x.answer from public.cc_saved_questions x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_symptom_reports (id,sandbox_id,created_at,updated_at,patient_id,child_id,reported_by,symptom_code,severity,started_at,note,matched_rule_id,request_key) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.reported_by,x.symptom_code,x.severity,x.started_at + shift_time,x.note,x.matched_rule_id,x.request_key from public.cc_symptom_reports x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_alerts (id,sandbox_id,created_at,updated_at,report_id,urgency,status,owner_id,backup_id,due_at,acknowledged_at,outcome,closed_at) select x.id,sid,x.created_at + shift_time,now(),x.report_id,x.urgency,x.status,x.owner_id,x.backup_id,x.due_at + shift_time,x.acknowledged_at + shift_time,x.outcome,x.closed_at + shift_time from public.cc_alerts x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_alert_events (id,sandbox_id,created_at,updated_at,alert_id,event,actor_id,occurred_at) select x.id,sid,x.created_at + shift_time,now(),x.alert_id,x.event,x.actor_id,x.occurred_at + shift_time from public.cc_alert_events x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_tasks (id,sandbox_id,created_at,updated_at,patient_id,child_id,title,owner_id,due_at,status,outcome) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.title,x.owner_id,x.due_at + shift_days * interval '1 day',x.status,x.outcome from public.cc_tasks x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_contact_attempts (id,sandbox_id,created_at,updated_at,task_id,channel,result,note,actor_id) select x.id,sid,x.created_at + shift_time,now(),x.task_id,x.channel,x.result,x.note,x.actor_id from public.cc_contact_attempts x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_notifications (id,sandbox_id,created_at,updated_at,profile_id,message_key,channel,status,sent_at,delivered_at,read_at) select x.id,sid,x.created_at + shift_time,now(),x.profile_id,x.message_key,x.channel,x.status,x.sent_at + shift_time,x.delivered_at + shift_time,x.read_at + shift_time from public.cc_notifications x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_child_vaccinations (id,sandbox_id,created_at,updated_at,child_id,vaccine_code,status,given_on,source,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.vaccine_code,x.status,x.given_on + shift_days,x.source,x.recorded_by from public.cc_child_vaccinations x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_growth_entries (id,sandbox_id,created_at,updated_at,child_id,measured_on,weight_kg,length_cm,head_cm,source,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.measured_on + shift_days,x.weight_kg,x.length_cm,x.head_cm,x.source,x.recorded_by from public.cc_growth_entries x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_feeding_logs (id,sandbox_id,created_at,updated_at,child_id,logged_at,feed_type,duration_min,amount_ml,wet_nappies,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.logged_at + shift_time,x.feed_type,x.duration_min,x.amount_ml,x.wet_nappies,x.recorded_by from public.cc_feeding_logs x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_milestone_observations (id,sandbox_id,created_at,updated_at,child_id,milestone_code,observed,observed_on,note,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.milestone_code,x.observed,x.observed_on + shift_days,x.note,x.recorded_by from public.cc_milestone_observations x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_ai_messages (id,sandbox_id,created_at,updated_at,profile_id,role,content,article_ids,safety_rule_id) select x.id,sid,x.created_at + shift_time,now(),x.profile_id,x.role,x.content,x.article_ids,x.safety_rule_id from public.cc_ai_messages x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_audit_log (id,sandbox_id,created_at,updated_at,actor_id,action,entity,entity_id,before_data,after_data,occurred_at) select x.id,sid,x.created_at + shift_time,now(),x.actor_id,x.action,x.entity,x.entity_id,x.before_data,x.after_data,x.occurred_at + shift_time from public.cc_audit_log x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_product_events (id,sandbox_id,created_at,updated_at,name,user_role,properties,occurred_at) select x.id,sid,x.created_at + shift_time,now(),x.name,x.user_role,x.properties,x.occurred_at + shift_time from public.cc_product_events x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;
  perform public.cc_after_clone(sid); pid:='asha'; insert into public.cc_demo_sessions(sandbox_id,token_hash,active_profile_id) values(sid,encode(digest(p_token,'sha256'),'hex'),pid);
 elsif p_action='reset' then
  -- Delete in reverse dependency order; preserve the session's own capability.
  update public.cc_demo_sessions set active_profile_id='asha' where sandbox_id=sid;
  delete from public.cc_product_events where sandbox_id=sid;delete from public.cc_audit_log where sandbox_id=sid;delete from public.cc_ai_messages where sandbox_id=sid;delete from public.cc_milestone_observations where sandbox_id=sid;delete from public.cc_feeding_logs where sandbox_id=sid;delete from public.cc_growth_entries where sandbox_id=sid;delete from public.cc_child_vaccinations where sandbox_id=sid;delete from public.cc_notifications where sandbox_id=sid;delete from public.cc_contact_attempts where sandbox_id=sid;delete from public.cc_tasks where sandbox_id=sid;delete from public.cc_alert_events where sandbox_id=sid;delete from public.cc_alerts where sandbox_id=sid;delete from public.cc_symptom_reports where sandbox_id=sid;delete from public.cc_saved_questions where sandbox_id=sid;delete from public.cc_results where sandbox_id=sid;delete from public.cc_appointments where sandbox_id=sid;delete from public.cc_care_steps where sandbox_id=sid;delete from public.cc_care_plans where sandbox_id=sid;delete from public.cc_consents where sandbox_id=sid;delete from public.cc_care_links where sandbox_id=sid;delete from public.cc_care_assignments where sandbox_id=sid;delete from public.cc_children where sandbox_id=sid;delete from public.cc_birth_events where sandbox_id=sid;delete from public.cc_pregnancies where sandbox_id=sid;delete from public.cc_user_roles where sandbox_id=sid;
  -- Profiles cannot be removed while the session references them; reset their seed attributes below.
  select ((now() at time zone 'Asia/Kolkata')::date-(last_reset_at at time zone 'Asia/Kolkata')::date),now()-last_reset_at into shift_days,shift_time from public.cc_sandboxes where id='00000000-0000-0000-0000-000000000001'::uuid;
  insert into public.cc_user_roles (id,sandbox_id,created_at,updated_at,profile_id,role) select x.id,sid,x.created_at + shift_time,now(),x.profile_id,x.role from public.cc_user_roles x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_pregnancies (id,sandbox_id,created_at,updated_at,patient_id,due_date,dating_source,dating_status,confirmed_by,status,risk_level,risk_set_by) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.due_date + shift_days,x.dating_source,x.dating_status,x.confirmed_by,x.status,x.risk_level,x.risk_set_by from public.cc_pregnancies x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_birth_events (id,sandbox_id,created_at,updated_at,pregnancy_id,occurred_at,delivery_type,outcome,recorded_by,handover_status,accepted_by) select x.id,sid,x.created_at + shift_time,now(),x.pregnancy_id,x.occurred_at + shift_days * interval '1 day',x.delivery_type,x.outcome,x.recorded_by,x.handover_status,x.accepted_by from public.cc_birth_events x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_children (id,sandbox_id,created_at,updated_at,mother_id,birth_event_id,name,birth_date,sex,birth_order,gestation_at_birth_weeks,care_path) select x.id,sid,x.created_at + shift_time,now(),x.mother_id,x.birth_event_id,x.name,x.birth_date + shift_days,x.sex,x.birth_order,x.gestation_at_birth_weeks,x.care_path from public.cc_children x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_assignments (id,sandbox_id,created_at,updated_at,patient_id,child_id,staff_id,assignment_role,active) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.staff_id,x.assignment_role,x.active from public.cc_care_assignments x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_links (id,sandbox_id,created_at,updated_at,patient_id,caregiver_id,relationship,status) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.caregiver_id,x.relationship,x.status from public.cc_care_links x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_consents (id,sandbox_id,created_at,updated_at,patient_id,grantee_id,category,status,version,granted_at,withdrawn_at) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.grantee_id,x.category,x.status,x.version,x.granted_at + shift_days * interval '1 day',x.withdrawn_at + shift_days * interval '1 day' from public.cc_consents x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_plans (id,sandbox_id,created_at,updated_at,patient_id,child_id,version,status,author_id,approver_id,published_at) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.version,x.status,x.author_id,x.approver_id,x.published_at + shift_days * interval '1 day' from public.cc_care_plans x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_care_steps (id,sandbox_id,created_at,updated_at,plan_id,template_code,title,reason,due_start,due_end,owner_id,status,completed_at,confirmed_by,confirmation_source) select x.id,sid,x.created_at + shift_time,now(),x.plan_id,x.template_code,x.title,x.reason,x.due_start + shift_days,x.due_end + shift_days,x.owner_id,x.status,x.completed_at + shift_days * interval '1 day',x.confirmed_by,x.confirmation_source from public.cc_care_steps x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_appointments (id,sandbox_id,created_at,updated_at,patient_id,child_id,type,requested_for,confirmed_for,location,status,status_reason,handled_by,request_key) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.type,x.requested_for + shift_days * interval '1 day',x.confirmed_for + shift_days * interval '1 day',x.location,x.status,x.status_reason,x.handled_by,x.request_key from public.cc_appointments x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_results (id,sandbox_id,created_at,updated_at,patient_id,title,resulted_on,source,review_status,reviewed_by) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.title,x.resulted_on + shift_days,x.source,x.review_status,x.reviewed_by from public.cc_results x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_saved_questions (id,sandbox_id,created_at,updated_at,patient_id,question,status,answered_by,answer) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.question,x.status,x.answered_by,x.answer from public.cc_saved_questions x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_symptom_reports (id,sandbox_id,created_at,updated_at,patient_id,child_id,reported_by,symptom_code,severity,started_at,note,matched_rule_id,request_key) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.reported_by,x.symptom_code,x.severity,x.started_at + shift_time,x.note,x.matched_rule_id,x.request_key from public.cc_symptom_reports x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_alerts (id,sandbox_id,created_at,updated_at,report_id,urgency,status,owner_id,backup_id,due_at,acknowledged_at,outcome,closed_at) select x.id,sid,x.created_at + shift_time,now(),x.report_id,x.urgency,x.status,x.owner_id,x.backup_id,x.due_at + shift_time,x.acknowledged_at + shift_time,x.outcome,x.closed_at + shift_time from public.cc_alerts x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_alert_events (id,sandbox_id,created_at,updated_at,alert_id,event,actor_id,occurred_at) select x.id,sid,x.created_at + shift_time,now(),x.alert_id,x.event,x.actor_id,x.occurred_at + shift_time from public.cc_alert_events x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_tasks (id,sandbox_id,created_at,updated_at,patient_id,child_id,title,owner_id,due_at,status,outcome) select x.id,sid,x.created_at + shift_time,now(),x.patient_id,x.child_id,x.title,x.owner_id,x.due_at + shift_days * interval '1 day',x.status,x.outcome from public.cc_tasks x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_contact_attempts (id,sandbox_id,created_at,updated_at,task_id,channel,result,note,actor_id) select x.id,sid,x.created_at + shift_time,now(),x.task_id,x.channel,x.result,x.note,x.actor_id from public.cc_contact_attempts x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_notifications (id,sandbox_id,created_at,updated_at,profile_id,message_key,channel,status,sent_at,delivered_at,read_at) select x.id,sid,x.created_at + shift_time,now(),x.profile_id,x.message_key,x.channel,x.status,x.sent_at + shift_time,x.delivered_at + shift_time,x.read_at + shift_time from public.cc_notifications x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_child_vaccinations (id,sandbox_id,created_at,updated_at,child_id,vaccine_code,status,given_on,source,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.vaccine_code,x.status,x.given_on + shift_days,x.source,x.recorded_by from public.cc_child_vaccinations x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_growth_entries (id,sandbox_id,created_at,updated_at,child_id,measured_on,weight_kg,length_cm,head_cm,source,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.measured_on + shift_days,x.weight_kg,x.length_cm,x.head_cm,x.source,x.recorded_by from public.cc_growth_entries x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_feeding_logs (id,sandbox_id,created_at,updated_at,child_id,logged_at,feed_type,duration_min,amount_ml,wet_nappies,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.logged_at + shift_time,x.feed_type,x.duration_min,x.amount_ml,x.wet_nappies,x.recorded_by from public.cc_feeding_logs x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_milestone_observations (id,sandbox_id,created_at,updated_at,child_id,milestone_code,observed,observed_on,note,recorded_by) select x.id,sid,x.created_at + shift_time,now(),x.child_id,x.milestone_code,x.observed,x.observed_on + shift_days,x.note,x.recorded_by from public.cc_milestone_observations x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_ai_messages (id,sandbox_id,created_at,updated_at,profile_id,role,content,article_ids,safety_rule_id) select x.id,sid,x.created_at + shift_time,now(),x.profile_id,x.role,x.content,x.article_ids,x.safety_rule_id from public.cc_ai_messages x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_audit_log (id,sandbox_id,created_at,updated_at,actor_id,action,entity,entity_id,before_data,after_data,occurred_at) select x.id,sid,x.created_at + shift_time,now(),x.actor_id,x.action,x.entity,x.entity_id,x.before_data,x.after_data,x.occurred_at + shift_time from public.cc_audit_log x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;insert into public.cc_product_events (id,sandbox_id,created_at,updated_at,name,user_role,properties,occurred_at) select x.id,sid,x.created_at + shift_time,now(),x.name,x.user_role,x.properties,x.occurred_at + shift_time from public.cc_product_events x where x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid;
  -- Phase 2: a patient can now change how they are contacted, so reset restores profile details too.
  update public.cc_profiles p set full_name=x.full_name, phone=x.phone, language=x.language, contact_preference=x.contact_preference, has_smartphone=x.has_smartphone
   from public.cc_profiles x where p.sandbox_id=sid and x.sandbox_id='00000000-0000-0000-0000-000000000001'::uuid and x.id=p.id;
  perform public.cc_after_clone(sid); update public.cc_sandboxes set last_reset_at=now() where id=sid; pid:='asha';
 end if;
 if p_action='switch' then
  if not exists(select 1 from public.cc_profiles where sandbox_id=sid and id=p_profile) then raise exception 'Profile not in your visitor space'; end if;
  pid:=p_profile; update public.cc_demo_sessions set active_profile_id=pid where sandbox_id=sid;
  insert into public.cc_audit_log(id,sandbox_id,actor_id,action,entity,entity_id,occurred_at) values(gen_random_uuid()::text,sid,pid,'persona_switched','profiles',pid,now());
 end if;
 select r.role into role_name from public.cc_user_roles r where r.sandbox_id=sid and r.profile_id=pid;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'role',r.role) order by p.id),'[]') into part from public.cc_profiles p join public.cc_user_roles r on r.sandbox_id=p.sandbox_id and r.profile_id=p.id where p.sandbox_id=sid;
 result:=jsonb_build_object('personas',part,'activeId',pid,'role',role_name,'expiresAt',(select expires_at from public.cc_sandboxes where id=sid));
 select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_profiles x where x.sandbox_id=sid and (x.id=pid or role_name in ('clinician','coordinator','admin') or (role_name='caregiver' and exists(select 1 from public.cc_care_links l where l.sandbox_id=sid and l.patient_id=x.id and l.caregiver_id=pid and l.status='active'))); result:=result || jsonb_build_object('profiles',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_pregnancies x where x.sandbox_id=sid and (x.patient_id=pid or (role_name='clinician' and public.cc_assigned(sid,pid,x.patient_id))); result:=result || jsonb_build_object('pregnancies',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_children x where x.sandbox_id=sid and (x.mother_id=pid or (role_name='clinician' and public.cc_assigned(sid,pid,x.mother_id))); result:=result || jsonb_build_object('children',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_care_plans x where x.sandbox_id=sid and (x.patient_id=pid or (role_name='clinician' and public.cc_assigned(sid,pid,x.patient_id)) or (role_name='caregiver' and x.status='published' and public.cc_shared(sid,pid,x.patient_id,'care_plan'))); result:=result || jsonb_build_object('care_plans',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_care_steps x where x.sandbox_id=sid and (exists(select 1 from public.cc_care_plans p where p.sandbox_id=sid and p.id=x.plan_id and (p.patient_id=pid or (role_name='clinician' and public.cc_assigned(sid,pid,p.patient_id)) or (role_name='caregiver' and p.status='published' and public.cc_shared(sid,pid,p.patient_id,'care_plan'))))); result:=result || jsonb_build_object('care_steps',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_appointments x where x.sandbox_id=sid and (x.patient_id=pid or (role_name in ('clinician','coordinator') and public.cc_assigned(sid,pid,x.patient_id)) or (role_name='caregiver' and public.cc_shared(sid,pid,x.patient_id,'visits'))); result:=result || jsonb_build_object('appointments',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_symptom_reports x where x.sandbox_id=sid and (x.patient_id=pid or (role_name='clinician' and public.cc_assigned(sid,pid,x.patient_id))); result:=result || jsonb_build_object('symptom_reports',part);select coalesce(jsonb_agg(to_jsonb(x) - ARRAY['sandbox_id','outcome'] order by x.id),'[]'::jsonb) into part from public.cc_alerts x where x.sandbox_id=sid and (exists(select 1 from public.cc_symptom_reports r where r.sandbox_id=sid and r.id=x.report_id and (r.patient_id=pid or (role_name in ('clinician','coordinator') and public.cc_assigned(sid,pid,r.patient_id))))); result:=result || jsonb_build_object('alerts',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_tasks x where x.sandbox_id=sid and ((x.patient_id=pid and role_name='patient') or (role_name in ('clinician','coordinator') and public.cc_assigned(sid,pid,x.patient_id))); result:=result || jsonb_build_object('tasks',part);select coalesce(jsonb_agg(to_jsonb(x) - 'sandbox_id' order by x.id),'[]'::jsonb) into part from public.cc_consents x where x.sandbox_id=sid and (x.patient_id=pid or x.grantee_id=pid or role_name='admin'); result:=result || jsonb_build_object('consents',part);select coalesce(jsonb_agg(to_jsonb(x) - ARRAY['sandbox_id','before_data','after_data'] order by x.id),'[]'::jsonb) into part from public.cc_audit_log x where x.sandbox_id=sid and (role_name='admin'); result:=result || jsonb_build_object('audit_log',part);
 select count(*) into n from public.cc_profiles where sandbox_id=sid; counts:=counts || jsonb_build_object('profiles',n);select count(*) into n from public.cc_user_roles where sandbox_id=sid; counts:=counts || jsonb_build_object('user_roles',n);select count(*) into n from public.cc_pregnancies where sandbox_id=sid; counts:=counts || jsonb_build_object('pregnancies',n);select count(*) into n from public.cc_birth_events where sandbox_id=sid; counts:=counts || jsonb_build_object('birth_events',n);select count(*) into n from public.cc_children where sandbox_id=sid; counts:=counts || jsonb_build_object('children',n);select count(*) into n from public.cc_care_assignments where sandbox_id=sid; counts:=counts || jsonb_build_object('care_assignments',n);select count(*) into n from public.cc_care_links where sandbox_id=sid; counts:=counts || jsonb_build_object('care_links',n);select count(*) into n from public.cc_consents where sandbox_id=sid; counts:=counts || jsonb_build_object('consents',n);select count(*) into n from public.cc_care_plans where sandbox_id=sid; counts:=counts || jsonb_build_object('care_plans',n);select count(*) into n from public.cc_care_steps where sandbox_id=sid; counts:=counts || jsonb_build_object('care_steps',n);select count(*) into n from public.cc_appointments where sandbox_id=sid; counts:=counts || jsonb_build_object('appointments',n);select count(*) into n from public.cc_results where sandbox_id=sid; counts:=counts || jsonb_build_object('results',n);select count(*) into n from public.cc_saved_questions where sandbox_id=sid; counts:=counts || jsonb_build_object('saved_questions',n);select count(*) into n from public.cc_symptom_reports where sandbox_id=sid; counts:=counts || jsonb_build_object('symptom_reports',n);select count(*) into n from public.cc_alerts where sandbox_id=sid; counts:=counts || jsonb_build_object('alerts',n);select count(*) into n from public.cc_alert_events where sandbox_id=sid; counts:=counts || jsonb_build_object('alert_events',n);select count(*) into n from public.cc_tasks where sandbox_id=sid; counts:=counts || jsonb_build_object('tasks',n);select count(*) into n from public.cc_contact_attempts where sandbox_id=sid; counts:=counts || jsonb_build_object('contact_attempts',n);select count(*) into n from public.cc_notifications where sandbox_id=sid; counts:=counts || jsonb_build_object('notifications',n);select count(*) into n from public.cc_child_vaccinations where sandbox_id=sid; counts:=counts || jsonb_build_object('child_vaccinations',n);select count(*) into n from public.cc_growth_entries where sandbox_id=sid; counts:=counts || jsonb_build_object('growth_entries',n);select count(*) into n from public.cc_feeding_logs where sandbox_id=sid; counts:=counts || jsonb_build_object('feeding_logs',n);select count(*) into n from public.cc_milestone_observations where sandbox_id=sid; counts:=counts || jsonb_build_object('milestone_observations',n);select count(*) into n from public.cc_ai_messages where sandbox_id=sid; counts:=counts || jsonb_build_object('ai_messages',n);select count(*) into n from public.cc_audit_log where sandbox_id=sid; counts:=counts || jsonb_build_object('audit_log',n);select count(*) into n from public.cc_product_events where sandbox_id=sid; counts:=counts || jsonb_build_object('product_events',n);select count(*) into n from public.cc_care_step_templates; counts:=counts || jsonb_build_object('care_step_templates',n);select count(*) into n from public.cc_symptom_catalog; counts:=counts || jsonb_build_object('symptom_catalog',n);select count(*) into n from public.cc_safety_rules; counts:=counts || jsonb_build_object('safety_rules',n);select count(*) into n from public.cc_vaccine_schedule; counts:=counts || jsonb_build_object('vaccine_schedule',n);select count(*) into n from public.cc_milestones; counts:=counts || jsonb_build_object('milestones',n);select count(*) into n from public.cc_articles; counts:=counts || jsonb_build_object('articles',n);select count(*) into n from public.cc_message_templates; counts:=counts || jsonb_build_object('message_templates',n);select count(*) into n from public.cc_clinic_settings; counts:=counts || jsonb_build_object('clinic_settings',n);
 counts:=counts || jsonb_build_object('sandboxes',1,'demo_sessions',1);
 result:=result || jsonb_build_object('counts',counts);
 select to_jsonb(c) into part from public.cc_clinic_settings c where id='clinic'; result:=result || jsonb_build_object('clinic',part);
 return result;
end $$;
