-- Moving a visit is a medical decision when a mother is near birth, newly delivered or unwell. The care coordinator is not a clinician,
-- so the hospital's rule sorts every visit first: "see today", or free to move up to a set date. Beyond that, only a doctor decides.
-- The weeks and days below are starting proposals. The hospital's own doctors must approve them before real use.
alter table public.cc_day_visits
 add column asked_at timestamptz, add column later_on date, add column decided_by text, add column unwell boolean not null default false,
 drop constraint cc_day_visits_state_check,
 -- asked: waiting for a doctor. come_now, can_wait: the doctor's answer, not passed on yet. coming, later: she has been told.
 add constraint cc_day_visits_state_check check (state in ('booked','arrived','cancelled','offered','moved','asked','come_now','can_wait','coming','later')),
 add constraint cc_day_visits_later_check check (state not in ('can_wait','later') or later_on is not null);

create function public.cc_day_date() returns date language sql stable set search_path=public as
$$select case when extract(isodow from d)=7 then d+1 else d end from (select (now() at time zone 'Asia/Kolkata')::date d) x$$;
-- Weeks from her record; for a visit without one, from its name ("36-week visit"). Unknown stays unknown.
create function public.cc_visit_weeks(p_sid uuid,p_patient text,p_kind text) returns integer language sql stable security definer set search_path=public as
$$select coalesce((select 40-ceil((g.due_date-public.cc_day_date())/7.0)::int from public.cc_pregnancies g where g.sandbox_id=p_sid and g.patient_id=p_patient and g.status='active' and g.due_date is not null limit 1),
  substring(p_kind from '(\d+)-week')::int)$$;
-- Why this visit can't be moved to another day without a doctor, or ''. The coordinator learns that a doctor must decide, not the medical reason.
create function public.cc_see_today(p_sid uuid,p_visit text) returns text language sql stable security definer set search_path=public as
$$select case
   when v.unwell then 'She said she feels unwell'
   when exists(select 1 from public.cc_children c where c.sandbox_id=p_sid and c.mother_id=v.patient_id and c.birth_date>=public.cc_day_date()-14) then 'First two weeks after birth'
   when w>=36 then '36 weeks or more'
   when exists(select 1 from public.cc_alerts a join public.cc_symptom_reports r on r.sandbox_id=a.sandbox_id and r.id=a.report_id
     where a.sandbox_id=p_sid and r.patient_id=v.patient_id and a.urgency in ('urgent','same_day') and a.status in ('saved','seen'))
    or exists(select 1 from public.cc_plan_changes c where c.sandbox_id=p_sid and c.patient_id=v.patient_id and c.status='approved') then 'A doctor is watching her closely'
   when w is null then 'We don’t know how many weeks she is'
   else '' end
  from (select x.*,public.cc_visit_weeks(p_sid,x.patient_id,x.kind) w from public.cc_day_visits x where x.sandbox_id=p_sid and x.id=p_visit) v$$;
-- The last day the coordinator can agree on her own: 7 days before 28 weeks, 3 days from 28 to 35 weeks.
create function public.cc_move_by(p_sid uuid,p_visit text) returns date language sql stable security definer set search_path=public as
$$select case when public.cc_see_today(p_sid,p_visit)='' then public.cc_day_date()+case when public.cc_visit_weeks(p_sid,v.patient_id,v.kind)<28 then 7 else 3 end end
  from public.cc_day_visits v where v.sandbox_id=p_sid and v.id=p_visit$$;
revoke all on function public.cc_day_date(),public.cc_visit_weeks(uuid,text,text),public.cc_see_today(uuid,text),public.cc_move_by(uuid,text) from public,anon,authenticated;

do $$
declare f record; src text; a text[]; begin
 for f in select * from (values
  ('public.cc_ops(text,text,jsonb)'::regprocedure, array[
   'elsif p_action in (''day_offer'',''day_settle'',''day_cancel'',''day_no_answer'') then',
   'elsif p_action in (''day_offer'',''day_settle'',''day_cancel'',''day_no_answer'',''day_later'',''day_ask'',''day_decide'',''day_told'') then',
   'if not found or not (role_name=''coordinator'' or (role_name=''patient''',
   'if not found or not (role_name=''coordinator'' or (role_name=''clinician'' and p_action=''day_decide'') or (role_name=''patient''',
   '  if p_action=''day_no_answer'' then', '  -- Once a doctor has been asked, nobody can book around the doctor.
  if v_visit.state in (''asked'',''come_now'',''can_wait'',''coming'') and p_action not in (''day_decide'',''day_told'',''day_no_answer'') then raise exception ''A doctor is deciding''; end if;
  if p_action=''day_ask'' then
   if role_name<>''coordinator'' then raise exception ''Not allowed for this role''; end if;
   if v_text='''' then raise exception ''Reason is required''; end if;
   update public.cc_day_visits set state=''asked'',asked_at=now(),offers=''[]'',reason=v_text,unwell=unwell or coalesce((p_payload->>''unwell'')::boolean,false),handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,''visit_doctor_asked'',''day_visits'',v_visit.id);
  elsif p_action=''day_decide'' then
   if role_name<>''clinician'' then raise exception ''Not allowed for this role''; end if;
   if v_visit.state<>''asked'' then raise exception ''Already decided''; end if;
   if p_payload->>''decision''=''now'' then
    update public.cc_day_visits set state=''come_now'',decided_by=pid,later_on=null,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   elsif p_payload->>''decision''=''wait'' then
    v_day := (p_payload->>''date'')::date;
    if v_day is null or v_day not between public.cc_day_date()+1 and public.cc_day_date()+7 or extract(isodow from v_day)=7 then raise exception ''Choose a day in the next week''; end if;
    update public.cc_day_visits set state=''can_wait'',decided_by=pid,later_on=v_day,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   else raise exception ''Invalid decision''; end if;
   perform public.cc_log(sid,pid,''visit_doctor_decided'',''day_visits'',v_visit.id);
  elsif p_action=''day_told'' then
   -- Before a doctor answers, the only thing she can be told is to come in.
   if role_name<>''coordinator'' or v_visit.state not in (''asked'',''come_now'',''can_wait'') then raise exception ''Not allowed''; end if;
   update public.cc_day_visits set state=case when state=''can_wait'' then ''later'' else ''coming'' end,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,''visit_mother_told'',''day_visits'',v_visit.id);
  elsif p_action=''day_later'' then
   if role_name<>''coordinator'' then raise exception ''Not allowed for this role''; end if;
   v_day := (p_payload->>''date'')::date;
   if v_day is null or public.cc_move_by(sid,v_visit.id) is null or v_day not between public.cc_day_date()+1 and public.cc_move_by(sid,v_visit.id) or extract(isodow from v_day)=7
    then raise exception ''A doctor must decide''; end if;
   update public.cc_day_visits set state=''later'',later_on=v_day,decided_by=null,offers=''[]'',reason=case when v_text<>'''' then v_text else reason end,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,''visit_moved_later'',''day_visits'',v_visit.id);
  elsif p_action=''day_no_answer'' then',
   'set state=''cancelled'',offers=''[]'',reason=v_text,updated_at=now()',
   'set state=case when v_text=''I’m not well'' then ''asked'' else ''cancelled'' end,unwell=v_text=''I’m not well'',asked_at=case when v_text=''I’m not well'' then now() end,offers=''[]'',reason=v_text,updated_at=now()',
   ' elsif p_action=''stay_save'' then', '  -- A visit on another day leaves a task for that day, so she is missed at once if she doesn''t come.
  if p_action in (''day_later'',''day_told'') then
   insert into public.cc_tasks(id,sandbox_id,patient_id,title,owner_id,due_at,status)
    select ''later-''||x.id,sid,x.patient_id,''Check that ''||split_part(x.name,'' '',1)||'' came for her moved visit'',pid,(x.later_on+time ''12:00'') at time zone ''Asia/Kolkata'',''to_do''
    from public.cc_day_visits x where x.sandbox_id=sid and x.id=v_visit.id and x.state=''later'' and x.patient_id is not null
    on conflict (sandbox_id,id) do update set due_at=excluded.due_at,status=''to_do'',updated_at=now();
   result := null;
  end if;
 elsif p_action=''stay_save'' then',
   '''offered_at'',x.offered_at)', '''offered_at'',x.offered_at,''asked_at'',x.asked_at,''later_on'',x.later_on,
   ''decided_by'',(select full_name from public.cc_profiles p where p.sandbox_id=sid and p.id=x.decided_by),
   ''see_today'',case when role_name=''patient'' then '''' else public.cc_see_today(sid,x.id) end,''move_by'',case when role_name<>''patient'' then public.cc_move_by(sid,x.id) end)',
   '(role_name=''clinician'' and d.staff_id=pid)', '(role_name=''clinician'' and (d.staff_id=pid or x.state=''asked''))']),
  ('public.cc_results(text)'::regprocedure, array[
   'where sandbox_id=sid and state=''moved'')', 'where sandbox_id=sid and state in (''moved'',''later'',''coming''))',
   'v.state in (''moved'',''offered'',''cancelled'')', 'v.state not in (''booked'',''arrived'')'])) v(fn,pairs)
 loop
  src := pg_get_functiondef(f.fn); a := f.pairs;
  for i in 1..array_length(a,1)/2 loop
   if position(a[2*i-1] in src)=0 then raise exception 'Expected line % not found in %', i, f.fn; end if;
   src := replace(src,a[2*i-1],a[2*i]);
  end loop;
  execute src;
 end loop;
end $$;

-- On-time care, counted by mother first. The later in pregnancy, the less late is allowed, and a scan or test with a window fails when the window closes.
-- A mother with no approved plan a week after registering counts as not up to date, so skipping the plan can't improve the number.
create function public.cc_late_after(p_title text,p_due_end date,p_due_date date) returns date language sql immutable set search_path=public as
$$select case
  when p_due_date is not null and p_title='Early scan' then greatest(p_due_end,p_due_date-183)
  when p_due_date is not null and p_title='Mid-pregnancy scan' then greatest(p_due_end,p_due_date-126)
  when p_due_date is not null and p_title='Glucose test' then greatest(p_due_end,p_due_date-84)
  when p_title like '%follow-up: days%' then p_due_end
  when p_title like '%follow-up: day%' then p_due_end+1
  when p_due_date is null or p_due_end<p_due_date-84 then p_due_end+7
  when p_due_end<p_due_date-28 then p_due_end+3
  else p_due_end+2 end$$;
revoke all on function public.cc_late_after(text,date,date) from public,anon,authenticated;
create or replace function public.cc_impact(p_token text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; today date; r jsonb; m jsonb;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 select s.sandbox_id into sid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 today := (now() at time zone 'Asia/Kolkata')::date;
 with care as (
  select p.patient_id, g.due_date, s.status in ('cancelled','not_applicable') removed, l.late_after<today or s.status='missed' closed,
    coalesce(s.status='done' and (s.completed_at at time zone 'Asia/Kolkata')::date<=l.late_after,false) on_time,
    s.status not in ('done','cancelled','not_applicable') and (l.late_after<today or s.status='missed') behind
   from public.cc_care_steps s join public.cc_care_plans p on p.sandbox_id=s.sandbox_id and p.id=s.plan_id
   left join public.cc_pregnancies g on g.sandbox_id=p.sandbox_id and g.patient_id=p.patient_id
   cross join lateral (select public.cc_late_after(s.title,s.due_end,g.due_date) late_after) l
   where s.sandbox_id=sid and p.status='published' and s.title not in ('Pack your hospital bag','Birth plan talk')),
 mothers as (
  select g.patient_id, g.status='loss' loss,
    exists(select 1 from public.cc_stays y where y.sandbox_id=sid and y.patient_id=g.patient_id and y.plan='elsewhere' and y.reason='Her doctor advised a bigger hospital') referred,
    exists(select 1 from public.cc_care_plans p where p.sandbox_id=sid and p.patient_id=g.patient_id and p.child_id is null and p.status='published') planned,
    coalesce((select min(s.due_start) from public.cc_care_plans p join public.cc_care_steps s on s.sandbox_id=p.sandbox_id and s.plan_id=p.id where p.sandbox_id=sid and p.patient_id=g.patient_id),
     (g.created_at at time zone 'Asia/Kolkata')::date)+7<today plan_late,
    exists(select 1 from care c where c.patient_id=g.patient_id and c.behind) behind, g.due_date<=today+28 near_birth
   from public.cc_pregnancies g where g.sandbox_id=sid)
 select (select jsonb_build_object('steps_due',count(*) filter (where closed and not removed),'steps_on_time',count(*) filter (where closed and not removed and on_time),
    'steps_removed',count(*) filter (where removed)) from care),
  jsonb_build_object('mothers_planned',count(*) filter (where planned and not loss and not referred),'mothers_overdue',count(*) filter (where planned and behind and not loss and not referred),
   'mothers_counted',count(*) filter (where not loss and not referred),
   'mothers_current',count(*) filter (where not loss and not referred and case when planned then not behind else not plan_late end),
   'mothers_behind_late',count(*) filter (where planned and behind and near_birth and not loss and not referred),
   'mothers_no_plan',count(*) filter (where not planned and plan_late and not loss and not referred),
   'exits_referred',count(*) filter (where referred and not loss),'exits_loss',count(*) filter (where loss)) into r,m from mothers;
 return r || m || jsonb_build_object(
  'urgent_count',(select count(*) from public.cc_alerts where sandbox_id=sid and urgency='urgent' and acknowledged_at is not null),
  'urgent_median_minutes',(select round((percentile_cont(0.5) within group (order by extract(epoch from (acknowledged_at-created_at))/60))::numeric,1)
    from public.cc_alerts where sandbox_id=sid and urgency='urgent' and acknowledged_at is not null),
  'tasks_open',(select count(*) from public.cc_tasks where sandbox_id=sid and status<>'done'),
  'tasks_overdue',(select count(*) from public.cc_tasks where sandbox_id=sid and status<>'done' and due_at<now()),
  'visits_total',(select count(*) from public.cc_appointments where sandbox_id=sid),
  'visits_waiting',(select count(*) from public.cc_appointments where sandbox_id=sid and status in ('requested','sent_to_scheduling')));
end $$;
revoke all on function public.cc_impact(text) from public;
grant execute on function public.cc_impact(text) to anon, authenticated, service_role;
