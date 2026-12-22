-- On-time care, defined so that it can't look good while mothers are being lost.
-- One unit is one planned visit, scan or test for one mother. On time means done within 7 days of the date in her plan.
-- A unit counts once those 7 days are over, or at once if it was missed, so a perfect score can't hide a mother who just missed a visit.
-- Beside it: how many mothers have something overdue today, and how much care was taken off the list.
create or replace function public.cc_impact(p_token text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; today date; r jsonb;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 select s.sandbox_id into sid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 today := (now() at time zone 'Asia/Kolkata')::date;
 with care as (
  select p.patient_id, s.status, s.status in ('cancelled','not_applicable') removed, s.due_end+7<today or s.status='missed' closed,
    s.due_end<today and s.status not in ('done','cancelled','not_applicable') overdue,
    coalesce(s.status='done' and (s.completed_at at time zone 'Asia/Kolkata')::date<=s.due_end+7,false) on_time
   from public.cc_care_steps s join public.cc_care_plans p on p.sandbox_id=s.sandbox_id and p.id=s.plan_id
   where s.sandbox_id=sid and p.status<>'draft' and s.title not in ('Pack your hospital bag','Birth plan talk'))
 select jsonb_build_object(
  'steps_due',count(*) filter (where closed and not removed),
  'steps_on_time',count(*) filter (where closed and not removed and on_time),
  'steps_removed',count(*) filter (where removed),
  'mothers_planned',count(distinct patient_id),
  'mothers_overdue',count(distinct patient_id) filter (where overdue)) into r from care;
 return r || jsonb_build_object(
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

-- Offered times are held for 30 minutes. After that anyone can take them; she can still choose one if it is free.
alter table public.cc_day_visits add column offered_at timestamptz;
create or replace function public.cc_day_free(p_sid uuid,p_doctor text,p_time time,p_visit text) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from public.cc_day_status d join public.cc_day_status c on c.sandbox_id=d.sandbox_id and c.id=d.place_id
   where d.sandbox_id=p_sid and d.id=p_doctor and d.kind='doctor' and c.state='open' and p_time between '09:00' and '16:30' and extract(minute from p_time) in (0,30) and extract(second from p_time)=0
    and (d.state='available' or (d.state in ('in_theatre','running_late') and p_time>=d.until_time)))
  and not exists(select 1 from public.cc_day_visits v where v.sandbox_id=p_sid and v.id<>p_visit
    and ((v.doctor_id=p_doctor and v.at_time=p_time and v.state in ('booked','arrived','moved'))
      or (v.state='offered' and coalesce(v.offered_at,now())>now()-interval '30 minutes' and v.offers @> jsonb_build_array(jsonb_build_object('doctor_id',p_doctor,'time',to_char(p_time,'HH24:MI'))))))$$;
revoke all on function public.cc_day_free(uuid,text,time,text) from public,anon,authenticated;
do $$
declare src text := pg_get_functiondef('public.cc_ops(text,text,jsonb)'::regprocedure); a text[] := array[
  'state=''offered'',offers=v_offers,', 'state=''offered'',offered_at=now(),offers=v_offers,',
  '''calls'',x.calls)', '''calls'',x.calls,''offered_at'',x.offered_at)'];
begin
 for i in 1..array_length(a,1)/2 loop
  if position(a[2*i-1] in src)=0 then raise exception 'Expected line not found'; end if;
  src := replace(src,a[2*i-1],a[2*i]);
 end loop;
 execute src;
end $$;
