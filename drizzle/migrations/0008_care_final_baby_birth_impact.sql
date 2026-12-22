-- Final build: baby record, birth handover, impact totals and the article list. cc_more is the single entry
-- point: it runs the new actions itself, passes every other action to cc_care, then adds the new read data.
do $$ declare c text; begin
 select conname into c from pg_constraint where conrelid='public.cc_children'::regclass and contype='c' and pg_get_constraintdef(oid) like '%sex%';
 if c is not null then execute format('alter table public.cc_children drop constraint %I', c); end if;
end $$;
-- A birth is recorded with date, type, outcome and number of babies only, so sex may be unrecorded.
alter table public.cc_children add constraint cc_children_sex_check check (sex in ('girl','boy','not_recorded'));

create function public.cc_more(p_token text, p_action text default 'read', p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; pid text; role_name text; result jsonb; part jsonb; today date; n integer; i integer; due timestamptz;
 v_key text; v_child text; v_text text; v_date date; v_type text; v_out text; v_pat text; v_last text; v_first text; v_cid text; v_staff text; v_plan text;
 v_preg public.cc_pregnancies; v_task public.cc_tasks;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,0));
 select s.sandbox_id,s.active_profile_id into sid,pid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 select r.role into role_name from public.cc_user_roles r where r.sandbox_id=sid and r.profile_id=pid;
 today := (now() at time zone 'Asia/Kolkata')::date;
 due := ((today + 1) + time '17:00') at time zone 'Asia/Kolkata';

 if p_action not in ('log_feed','mark_milestone','record_birth','accept_handover') then
  result := public.cc_care(p_token,p_action,p_payload);
 else
  v_key := p_payload->>'request_key';
  if p_action in ('log_feed','mark_milestone') then
   -- Only the mother writes to her own child's record.
   if role_name is distinct from 'patient' then raise exception 'Not allowed for this role'; end if;
   v_child := p_payload->>'child_id';
   if not exists(select 1 from public.cc_children where sandbox_id=sid and id=v_child and mother_id=pid) then raise exception 'Child not found'; end if;
   if p_action='log_feed' then
    v_type := p_payload->>'kind';
    if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
    if v_type is null or v_type not in ('feed','wet_nappy') then raise exception 'Invalid entry'; end if;
    insert into public.cc_feeding_logs(id,sandbox_id,child_id,logged_at,feed_type,wet_nappies,recorded_by)
     values('feed-'||v_key,sid,v_child,now(),case v_type when 'feed' then 'feed' else 'wet nappy' end,case when v_type='wet_nappy' then 1 end,pid) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then perform public.cc_log(sid,pid,'baby_entry_added','feeding_logs','feed-'||v_key); end if;
   else
    v_text := p_payload->>'milestone';
    if not exists(select 1 from public.cc_milestones where id=v_text) then raise exception 'Unknown milestone'; end if;
    insert into public.cc_milestone_observations(id,sandbox_id,child_id,milestone_code,observed,observed_on,recorded_by)
     values(v_child||'-'||v_text,sid,v_child,v_text,true,today,pid) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then perform public.cc_log(sid,pid,'milestone_seen','milestone_observations',v_child||'-'||v_text); end if;
   end if;

  elsif p_action='record_birth' then
   if role_name is distinct from 'clinician' then raise exception 'Not allowed for this role'; end if;
   if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
   select * into v_preg from public.cc_pregnancies where sandbox_id=sid and patient_id=p_payload->>'patient_id' for update;
   if not found or not public.cc_assigned(sid,pid,v_preg.patient_id) then raise exception 'Not your patient'; end if;
   -- request_key makes a double tap one birth record.
   if not exists(select 1 from public.cc_birth_events where sandbox_id=sid and id='birth-'||v_key) then
    if v_preg.status<>'active' or v_preg.due_date is null then raise exception 'No active pregnancy'; end if;
    if coalesce(p_payload->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid date'; end if;
    v_date := (p_payload->>'date')::date; v_type := p_payload->>'type'; v_out := p_payload->>'outcome';
    if v_date > today or v_date < today - 14 then raise exception 'Date out of range'; end if;
    if v_type is null or v_type not in ('vaginal','caesarean','unspecified') then raise exception 'Invalid birth type'; end if;
    if v_out is null or v_out not in ('live_birth','loss') then raise exception 'Invalid outcome'; end if;
    if coalesce(p_payload->>'babies','') !~ '^[1-3]$' then raise exception 'Invalid number of babies'; end if;
    n := (p_payload->>'babies')::integer; v_pat := v_preg.patient_id;
    select full_name into v_text from public.cc_profiles where sandbox_id=sid and id=v_pat;
    v_first := split_part(v_text,' ',1); v_last := regexp_replace(v_text,'^\S+\s*','');
    insert into public.cc_birth_events(id,sandbox_id,pregnancy_id,occurred_at,delivery_type,outcome,recorded_by,handover_status)
     values('birth-'||v_key,sid,v_preg.id,(v_date + time '12:00') at time zone 'Asia/Kolkata',v_type,v_out,pid,case when v_out='live_birth' then 'waiting' else 'not_applicable' end);
    perform public.cc_log(sid,pid,case when v_out='live_birth' then 'birth_recorded' else 'loss_recorded' end,'birth_events','birth-'||v_key);
    update public.cc_pregnancies set status=case when v_out='live_birth' then 'postpartum' else 'loss' end where sandbox_id=sid and id=v_preg.id;
    -- Pregnancy steps stop either way: no longer needed after a birth, cancelled after a loss.
    update public.cc_care_steps set status=case when v_out='live_birth' then 'not_applicable' else 'cancelled' end
     where sandbox_id=sid and status not in ('done','cancelled','not_applicable')
      and plan_id in (select id from public.cc_care_plans where sandbox_id=sid and patient_id=v_pat);
    if v_out='live_birth' then
     select id into v_plan from public.cc_care_plans where sandbox_id=sid and patient_id=v_pat and child_id is null and status='published' limit 1;
     if v_plan is not null then
      insert into public.cc_care_steps(id,sandbox_id,plan_id,template_code,title,reason,due_start,due_end,owner_id,status)
       select 'step-'||v_key||'-'||t.id,sid,v_plan,t.id,t.title,t.reason,v_date+t.due_start_day,v_date+t.due_end_day,pid,'upcoming'
       from public.cc_care_step_templates t where t.stage='mother_after_birth';
     end if;
     for i in 1..n loop
      v_cid := 'baby-'||v_key||'-'||i;
      insert into public.cc_children(id,sandbox_id,mother_id,birth_event_id,name,birth_date,sex,birth_order,gestation_at_birth_weeks)
       values(v_cid,sid,v_pat,'birth-'||v_key,case when n=1 then 'Baby '||v_last when n=2 then 'Twin '||chr(64+i)||' '||v_last else 'Baby '||chr(64+i)||' '||v_last end,
        v_date,'not_recorded',i,greatest(20,floor(40 - (v_preg.due_date - v_date)/7.0)));
      insert into public.cc_child_vaccinations(id,sandbox_id,child_id,vaccine_code,status)
       select v_cid||'-'||k.vaccine_code,sid,v_cid,k.vaccine_code,'not_given' from public.cc_vaccine_schedule k;
      insert into public.cc_care_assignments(id,sandbox_id,child_id,staff_id,assignment_role,active)
       select v_cid||'-'||a.assignment_role,sid,v_cid,a.staff_id,a.assignment_role,true from public.cc_care_assignments a
       where a.sandbox_id=sid and a.patient_id=v_pat and a.active;
     end loop;
     select staff_id into v_staff from public.cc_care_assignments where sandbox_id=sid and patient_id=v_pat and assignment_role='coordinator' and active limit 1;
     if v_staff is null then raise exception 'No coordinator'; end if;
     insert into public.cc_tasks(id,sandbox_id,patient_id,title,owner_id,due_at,status) values('handover-'||v_key,sid,v_pat,'Confirm '||v_first||'’s birth handover',v_staff,due,'to_do');
     perform public.cc_log(sid,pid,'handover_task_created','tasks','handover-'||v_key);
    else
     -- Loss: routine visits, calls and queued messages stop; one personal call is planned.
     update public.cc_appointments set status='cancelled',status_reason='Routine visits paused'
      where sandbox_id=sid and patient_id=v_pat and status in ('requested','sent_to_scheduling','confirmed') and coalesce(confirmed_for,requested_for)>now();
     update public.cc_tasks set status='done',outcome='Stopped: routine contact paused' where sandbox_id=sid and patient_id=v_pat and status<>'done';
     delete from public.cc_notifications where sandbox_id=sid and profile_id=v_pat and sent_at is null;
     insert into public.cc_tasks(id,sandbox_id,patient_id,title,owner_id,due_at,status) values('call-'||v_key,sid,v_pat,'Personal call to '||v_first,pid,due,'to_do');
     perform public.cc_log(sid,pid,'personal_call_planned','tasks','call-'||v_key);
    end if;
   end if;

  else
   if role_name is distinct from 'coordinator' then raise exception 'Not allowed for this role'; end if;
   select * into v_task from public.cc_tasks where sandbox_id=sid and id=p_payload->>'id' for update;
   if not found or not public.cc_assigned(sid,pid,v_task.patient_id) or v_task.title not ilike '%handover%' or v_task.status='done' then raise exception 'Task not found'; end if;
   update public.cc_birth_events b set handover_status='accepted',accepted_by=pid from public.cc_pregnancies g
    where b.sandbox_id=sid and g.sandbox_id=sid and g.id=b.pregnancy_id and g.patient_id=v_task.patient_id and b.handover_status='waiting';
   if not found then raise exception 'No handover is waiting'; end if;
   update public.cc_tasks set status='done',outcome='Handover accepted' where sandbox_id=sid and id=v_task.id;
   perform public.cc_log(sid,pid,'handover_accepted','tasks',v_task.id);
  end if;
  result := public.cc_care(p_token,'read','{}'::jsonb);
 end if;

 if role_name='patient' then
  -- Articles for this person's stage only: 1-6 pregnancy, 7-8 after birth, 9-12 once there is a baby.
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'body',x.body) order by x.n),'[]'::jsonb) into part
   from (select a.*, (substring(a.id from '\d+'))::integer n from public.cc_articles a where a.published_in_demo) x where
    (x.n between 1 and 6 and exists(select 1 from public.cc_pregnancies g where g.sandbox_id=sid and g.patient_id=pid and g.status='active'))
    or (x.n in (7,8) and exists(select 1 from public.cc_pregnancies g where g.sandbox_id=sid and g.patient_id=pid and g.status='postpartum'))
    or (x.n between 9 and 12 and exists(select 1 from public.cc_children c where c.sandbox_id=sid and c.mother_id=pid));
  result := result || jsonb_build_object('articles',part);
  select coalesce(jsonb_agg(jsonb_build_object('child_id',v.child_id,'code',v.vaccine_code,'status',v.status,'given_on',v.given_on,'source',v.source,
    'due_start',c.birth_date+k.due_start_day,'due_end',c.birth_date+k.due_end_day,'where_applicable',k.where_applicable) order by k.due_start_day,k.id),'[]'::jsonb) into part
   from public.cc_child_vaccinations v join public.cc_children c on c.sandbox_id=v.sandbox_id and c.id=v.child_id
   join public.cc_vaccine_schedule k on k.vaccine_code=v.vaccine_code where v.sandbox_id=sid and c.mother_id=pid;
  result := result || jsonb_build_object('baby_vaccines',part);
  select coalesce(jsonb_agg(jsonb_build_object('child_id',g.child_id,'measured_on',g.measured_on,'weight_kg',g.weight_kg,'source',g.source) order by g.measured_on desc),'[]'::jsonb) into part
   from public.cc_growth_entries g join public.cc_children c on c.sandbox_id=g.sandbox_id and c.id=g.child_id where g.sandbox_id=sid and c.mother_id=pid;
  result := result || jsonb_build_object('baby_growth',part);
  select coalesce(jsonb_agg(f.v),'[]'::jsonb) into part from (
   select jsonb_build_object('id',l.id,'child_id',l.child_id,'logged_at',l.logged_at,'feed_type',l.feed_type) v
   from public.cc_feeding_logs l join public.cc_children c on c.sandbox_id=l.sandbox_id and c.id=l.child_id where l.sandbox_id=sid and c.mother_id=pid order by l.logged_at desc limit 60) f;
  result := result || jsonb_build_object('baby_feeds',part);
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'age_months',m.age_months,'description',m.description) order by m.age_months),'[]'::jsonb) into part from public.cc_milestones m;
  result := result || jsonb_build_object('milestones',part);
  select coalesce(jsonb_agg(jsonb_build_object('child_id',o.child_id,'milestone',o.milestone_code,'observed_on',o.observed_on)),'[]'::jsonb) into part
   from public.cc_milestone_observations o join public.cc_children c on c.sandbox_id=o.sandbox_id and c.id=o.child_id where o.sandbox_id=sid and c.mother_id=pid and o.observed;
  result := result || jsonb_build_object('milestones_seen',part);
 end if;
 return result;
end $$;
revoke all on function public.cc_more(text,text,jsonb) from public;
grant execute on function public.cc_more(text,text,jsonb) to anon, authenticated, service_role;

-- Totals for the Impact page: counts only, never a name or a record.
create function public.cc_impact(p_token text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; today date; r jsonb;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 select s.sandbox_id into sid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 today := (now() at time zone 'Asia/Kolkata')::date;
 select jsonb_build_object(
  'steps_due',(select count(*) from public.cc_care_steps s join public.cc_care_plans p on p.sandbox_id=s.sandbox_id and p.id=s.plan_id
    where s.sandbox_id=sid and p.status<>'draft' and s.status not in ('cancelled','not_applicable') and s.due_end<=today),
  'steps_on_time',(select count(*) from public.cc_care_steps s join public.cc_care_plans p on p.sandbox_id=s.sandbox_id and p.id=s.plan_id
    where s.sandbox_id=sid and p.status<>'draft' and s.status='done' and s.due_end<=today and (s.completed_at at time zone 'Asia/Kolkata')::date<=s.due_end),
  'urgent_count',(select count(*) from public.cc_alerts where sandbox_id=sid and urgency='urgent' and acknowledged_at is not null),
  'urgent_median_minutes',(select round((percentile_cont(0.5) within group (order by extract(epoch from (acknowledged_at-created_at))/60))::numeric,1)
    from public.cc_alerts where sandbox_id=sid and urgency='urgent' and acknowledged_at is not null),
  'tasks_open',(select count(*) from public.cc_tasks where sandbox_id=sid and status<>'done'),
  'tasks_overdue',(select count(*) from public.cc_tasks where sandbox_id=sid and status<>'done' and due_at<now()),
  'visits_total',(select count(*) from public.cc_appointments where sandbox_id=sid),
  'visits_waiting',(select count(*) from public.cc_appointments where sandbox_id=sid and status in ('requested','sent_to_scheduling'))) into r;
 return r;
end $$;
revoke all on function public.cc_impact(text) from public;
grant execute on function public.cc_impact(text) to anon, authenticated, service_role;
