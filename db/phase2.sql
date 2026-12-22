-- Phase 2: patient and caregiver actions. One capability endpoint; no table, space or owner argument.
create function public.cc_care(p_token text, p_action text default 'read', p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; pid text; role_name text; result jsonb; part jsonb; part2 jsonb; today date;
 v_key text; v_date date; v_type text; v_child text; v_cat text; v_grantee text; v_on boolean; v_text text; v_id text; n integer;
 v_consent public.cc_consents; v_before text;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 if p_action not in ('read','request_visit','cancel_visit','set_sharing','save_question','set_contact') then raise exception 'Invalid action'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,0));
 select s.sandbox_id,s.active_profile_id into sid,pid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 select r.role into role_name from public.cc_user_roles r where r.sandbox_id=sid and r.profile_id=pid;
 today := (now() at time zone 'Asia/Kolkata')::date;
 -- Every write below belongs to the active patient only; the identity comes from the session, never the payload.
 if p_action <> 'read' and role_name is distinct from 'patient' then raise exception 'Not allowed for this role'; end if;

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

  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'symptom',replace(r.symptom_code,'_',' '),'severity',r.severity,'reported_at',r.created_at,'status',a.status,'reply',a.outcome) order by r.created_at desc),'[]'::jsonb) into part
   from public.cc_symptom_reports r join public.cc_alerts a on a.sandbox_id=r.sandbox_id and a.report_id=r.id
   where r.sandbox_id=sid and r.patient_id=pid;
  result := result || jsonb_build_object('my_reports',part);

  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'patient_id',pid,'title',x.title,'body',x.body) order by x.id),'[]'::jsonb) into part
   from public.cc_articles x where x.published_in_demo and (
    (x.id='article-3' and exists(select 1 from public.cc_pregnancies g where g.sandbox_id=sid and g.patient_id=pid and g.status='active'))
    or (x.id='article-7' and exists(select 1 from public.cc_pregnancies g where g.sandbox_id=sid and g.patient_id=pid and g.status='postpartum'))
    or (x.id='article-11' and exists(select 1 from public.cc_children c where c.sandbox_id=sid and c.mother_id=pid)));
  result := result || jsonb_build_object('warning_signs',part);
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

 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'message_key',x.message_key,'channel',x.channel,'status',x.status,'sent_at',x.sent_at) order by x.created_at desc),'[]'::jsonb) into part
  from public.cc_notifications x where x.sandbox_id=sid and x.profile_id=pid;
 result := result || jsonb_build_object('notifications',part);

 select coalesce(jsonb_object_agg(t.id,jsonb_build_object('title',t.title,'body',btrim(t.body))),'{}'::jsonb) into part from public.cc_message_templates t;
 result := result || jsonb_build_object('templates',part,'today',to_char(today,'YYYY-MM-DD'));
 return result;
end $$;
revoke all on function public.cc_care(text,text,jsonb) from public;
grant execute on function public.cc_care(text,text,jsonb) to anon,authenticated,service_role;
comment on function public.cc_care(text,text,jsonb) is 'Guest capability endpoint for patient and caregiver screens: the active profile comes from the visitor session; writes are patient-only; caregiver content is consent-checked on every read.';
