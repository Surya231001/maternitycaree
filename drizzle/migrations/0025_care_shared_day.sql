-- One shared day: what each person did, in order, and the numbers for today and the past two weeks.
create table public.cc_day_totals (
 days_ago integer primary key check (days_ago between 1 and 20), visits integer not null, affected integer not null, sorted integer not null,
 reports integer not null, reports_on_time integer not null, home_readings integer not null, booked_by_mothers integer not null,
 check (affected<=visits and sorted<=affected and reports_on_time<=reports));
comment on table public.cc_day_totals is 'Fictional. Past days for the demo hospital: visits, how many could not go ahead, and how many of those mothers were given a new time.';
alter table public.cc_day_totals enable row level security;
revoke all on public.cc_day_totals from anon,authenticated;
insert into public.cc_day_totals values
 (1,9,3,3,4,4,5,3),(2,8,2,2,3,3,4,2),(3,7,1,1,2,2,3,2),(4,10,4,3,5,4,4,3),(5,8,2,2,3,3,3,1),(6,9,3,2,4,3,3,2),(7,6,1,1,2,2,2,1),
 (8,9,4,3,4,3,2,1),(9,8,3,2,5,4,2,1),(10,10,5,3,4,3,1,0),(11,7,2,1,3,2,1,1),(12,9,4,2,5,3,1,0),(13,8,3,1,4,2,0,0),(14,9,4,1,3,2,0,0);

-- What happened today, for whoever is signed in. Staff see who and what, never a reading or a symptom. A mother sees only her own day.
create function public.cc_day_log(p_sid uuid,p_pid text,p_role text) returns jsonb language sql stable security definer set search_path=public as $$
 with e as (
  select l.id,l.occurred_at,l.actor_id,l.action,l.entity,l.entity_id,
   case l.entity when 'readings' then (select patient_id from public.cc_readings r where r.sandbox_id=p_sid and r.id=l.entity_id)
    when 'symptom_reports' then (select patient_id from public.cc_symptom_reports r where r.sandbox_id=p_sid and r.id=l.entity_id)
    when 'alerts' then (select r.patient_id from public.cc_alerts a join public.cc_symptom_reports r on r.sandbox_id=a.sandbox_id and r.id=a.report_id where a.sandbox_id=p_sid and a.id=l.entity_id)
    when 'day_visits' then (select patient_id from public.cc_day_visits v where v.sandbox_id=p_sid and v.id=l.entity_id)
    when 'appointments' then (select patient_id from public.cc_appointments v where v.sandbox_id=p_sid and v.id=l.entity_id)
    when 'saved_questions' then (select patient_id from public.cc_saved_questions q where q.sandbox_id=p_sid and q.id=l.entity_id)
    when 'tasks' then (select patient_id from public.cc_tasks t where t.sandbox_id=p_sid and t.id=l.entity_id) end patient_id
  from public.cc_audit_log l where l.sandbox_id=p_sid and (l.occurred_at at time zone 'Asia/Kolkata')::date=(now() at time zone 'Asia/Kolkata')::date
   and l.action in ('reading_added','symptom_reported','alert_answered','day_status_changed','visit_times_offered','visit_moved','visit_other_day_asked','visit_cancelled','visit_moved_later','visit_doctor_asked','visit_doctor_decided',
    'visit_mother_told','visit_call_no_answer','visit_booked_by_mother','visit_changed_by_mother','visit_cancelled_by_mother','visit_rebook','question_saved','question_answered','task_done','plan_change_approved'))
 select coalesce(jsonb_agg(x order by x->>'at'),'[]'::jsonb) from (
  select jsonb_build_object('id',max(e.id),'at',min(e.occurred_at),'actor',max(a.full_name),'role',max(r.role),'action',e.action,'count',count(*),
   'about',coalesce(max(p.full_name),max(v.name),max(d.name),''),
   'detail',case when e.action='day_status_changed' then max(d.state)||coalesce('|'||to_char(max(d.from_time),'HH24:MI'),'|')||coalesce('|'||to_char(max(d.until_time),'HH24:MI'),'|')
     when e.action='visit_moved' then coalesce(to_char(max(v.at_time),'HH24:MI'),'') else '' end) x
  from e join public.cc_profiles a on a.sandbox_id=p_sid and a.id=e.actor_id join public.cc_user_roles r on r.sandbox_id=p_sid and r.profile_id=e.actor_id
   left join public.cc_profiles p on p.sandbox_id=p_sid and p.id=e.patient_id
   left join public.cc_day_visits v on e.entity='day_visits' and v.sandbox_id=p_sid and v.id=e.entity_id
   left join public.cc_day_status d on e.entity='day_status' and d.sandbox_id=p_sid and d.id=e.entity_id
  where p_role in ('admin','coordinator') or (p_role='patient' and e.patient_id=p_pid)
   or (p_role='clinician' and (e.actor_id=p_pid or e.entity='day_status' or public.cc_assigned(p_sid,p_pid,e.patient_id)))
  -- One check-up is several readings. It shows as one line.
  group by e.actor_id,e.action,e.entity,e.patient_id,case when e.action='reading_added' then date_trunc('minute',e.occurred_at)::text else e.id end) q $$;
revoke all on function public.cc_day_log(uuid,text,text) from public,anon,authenticated;

-- Today from the live records, the past from the table above. Counts only.
create function public.cc_day_numbers(p_sid uuid) returns jsonb language sql stable security definer set search_path=public as $$
 with day as (select public.cc_day_date() d),
 live as (select 0 days_ago,count(*)::int visits,
   (count(*) filter (where v.state not in ('booked','arrived') or not (v.state='arrived' or public.cc_day_free(p_sid,v.doctor_id,v.at_time,v.id))))::int affected,
   (count(*) filter (where v.state in ('moved','later','coming')))::int sorted from public.cc_day_visits v where v.sandbox_id=p_sid),
 rep as (select count(*)::int reports,(count(*) filter (where a.status in ('answered','closed')))::int done from public.cc_alerts a where a.sandbox_id=p_sid and a.urgency in ('urgent','same_day') and (a.created_at at time zone 'Asia/Kolkata')::date=(select d from day)),
 home as (select count(*)::int n from public.cc_readings r where r.sandbox_id=p_sid and r.source='home' and (r.taken_at at time zone 'Asia/Kolkata')::date=(select d from day)),
 own as (select count(*)::int n from public.cc_appointments a where a.sandbox_id=p_sid and a.handled_by=a.patient_id and a.status='confirmed' and (a.updated_at at time zone 'Asia/Kolkata')::date=(select d from day))
 select jsonb_agg(x order by (x->>'days_ago')::int) from (
  select jsonb_build_object('days_ago',0,'date',(select d from day),'visits',visits,'affected',affected,'sorted',sorted,'reports',reports,'reports_on_time',done,'home_readings',home.n,'booked_by_mothers',own.n) x from live,rep,home,own
  union all select jsonb_build_object('days_ago',t.days_ago,'date',(select d from day)-t.days_ago,'visits',visits,'affected',affected,'sorted',sorted,'reports',reports,'reports_on_time',reports_on_time,'home_readings',home_readings,'booked_by_mothers',booked_by_mothers)
   from public.cc_day_totals t where extract(isodow from (select d from day)-t.days_ago)<>7) q $$;
revoke all on function public.cc_day_numbers(uuid) from public,anon,authenticated;

do $mig$
declare src text; a text := $a$   'cover',case when$a$; b text := $b$   'log',public.cc_day_log(sid,pid,role_name),
   'numbers',case when role_name in ('admin','coordinator') then public.cc_day_numbers(sid) else '[]'::jsonb end,
   'cover',case when$b$;
begin
 src := pg_get_functiondef('public.cc_ops(text,text,jsonb)'::regprocedure);
 if position(a in src)=0 then raise exception 'Expected line not found'; end if;
 execute replace(src,a,b);
end $mig$;
