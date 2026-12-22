-- 1. The limits for moving a visit are kept as numbered versions with an approver, and every recorded action keeps the version in force.
create table public.cc_visit_rules (
 version integer primary key, same_day_weeks integer not null, late_weeks integer not null, early_days integer not null, late_days integer not null,
 after_birth_days integer not null, doctor_minutes integer not null, status text not null check (status in ('draft','approved')),
 approved_by text, approved_on date, check (status='draft' or (approved_by is not null and approved_on is not null)));
alter table public.cc_visit_rules enable row level security;
revoke all on public.cc_visit_rules from anon,authenticated;
insert into public.cc_visit_rules values (1,36,28,7,3,14,15,'draft',null,null);
create function public.cc_rule_version() returns integer language sql stable security definer set search_path=public as
$$select max(version) from public.cc_visit_rules$$;
revoke all on function public.cc_rule_version() from public,anon,authenticated;
alter table public.cc_audit_log add column rule_version integer;
alter table public.cc_audit_log alter column rule_version set default public.cc_rule_version();

-- 2. Who checks a mother when no doctor is free that day: another doctor, a nurse or midwife, or a partner hospital.
create table public.cc_day_cover (
 sandbox_id uuid primary key references public.cc_sandboxes(id) on delete cascade, kind text not null check (kind in ('doctor','nurse','partner')),
 name text not null check (char_length(name) between 2 and 80), set_by text, set_at timestamptz);
alter table public.cc_day_cover enable row level security;
revoke all on public.cc_day_cover from anon,authenticated;
insert into public.cc_day_cover(sandbox_id,kind,name) values ('00000000-0000-0000-0000-000000000001','nurse','Sister Mary Thomas');
insert into public.cc_day_cover(sandbox_id,kind,name) select id,'nurse','Sister Mary Thomas' from public.cc_sandboxes where not is_template on conflict do nothing;

-- 3. A risk counts whatever the week, and without anyone having to remember it: the last reading of each kind matches a reading rule marked see_today,
-- a doctor has proposed or approved a risk, she had a caesarean before, or an urgent or same-day report is still open.
-- Mild anaemia is left out: it is so common that marking it would mark almost everyone, and then the mark means nothing.
alter table public.cc_reading_rules add column see_today boolean not null default false;
update public.cc_reading_rules set see_today=true where risk_code is not null and id<>'hb-mild';
create function public.cc_at_risk(p_sid uuid,p_patient text) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from (select distinct on (r.kind) r.* from public.cc_readings r where r.sandbox_id=p_sid and r.patient_id=p_patient order by r.kind,r.taken_at desc) r
   join public.cc_reading_rules k on k.kind=r.kind and k.see_today
   where case when r.kind='blood_pressure' then coalesce(r.systolic>=k.min_systolic,false) or coalesce(r.diastolic>=k.min_diastolic,false)
    else (k.min_value is not null or k.below_value is not null) and coalesce(r.value>=k.min_value,true) and coalesce(r.value<k.below_value,true) end)
  or exists(select 1 from public.cc_plan_changes c where c.sandbox_id=p_sid and c.patient_id=p_patient and c.status in ('proposed','approved'))
  or exists(select 1 from public.cc_health_facts f where f.sandbox_id=p_sid and f.patient_id=p_patient and f.history ilike '%caesarean%')
  or exists(select 1 from public.cc_alerts a join public.cc_symptom_reports r on r.sandbox_id=a.sandbox_id and r.id=a.report_id
    where a.sandbox_id=p_sid and r.patient_id=p_patient and a.urgency in ('urgent','same_day') and a.status in ('saved','seen'))$$;
create or replace function public.cc_see_today(p_sid uuid,p_visit text) returns text language sql stable security definer set search_path=public as
$$select case
   when v.unwell then 'She has a warning sign'
   when exists(select 1 from public.cc_children c where c.sandbox_id=p_sid and c.mother_id=v.patient_id and c.birth_date>=public.cc_day_date()-k.after_birth_days) then 'First two weeks after birth'
   when w>=k.same_day_weeks then k.same_day_weeks||' weeks or more'
   when public.cc_at_risk(p_sid,v.patient_id) then 'A risk is on her record'
   when w is null then 'We don’t know how many weeks she is'
   else '' end
  from (select x.*,public.cc_visit_weeks(p_sid,x.patient_id,x.kind) w from public.cc_day_visits x where x.sandbox_id=p_sid and x.id=p_visit) v,
   (select * from public.cc_visit_rules order by version desc limit 1) k$$;
create or replace function public.cc_move_by(p_sid uuid,p_visit text) returns date language sql stable security definer set search_path=public as
$$select case when public.cc_see_today(p_sid,p_visit)='' then public.cc_day_date()+case when public.cc_visit_weeks(p_sid,v.patient_id,v.kind)<k.late_weeks then k.early_days else k.late_days end end
  from public.cc_day_visits v,(select * from public.cc_visit_rules order by version desc limit 1) k where v.sandbox_id=p_sid and v.id=p_visit$$;
create or replace function public.cc_book_by(p_sid uuid,p_patient text,p_from date) returns date language sql stable security definer set search_path=public as
$$select case when extract(isodow from d)=7 then d+1 else d end from (select greatest(p_from,(now() at time zone 'Asia/Kolkata')::date)+case
   when w>=k.same_day_weeks or public.cc_at_risk(p_sid,p_patient)
    or exists(select 1 from public.cc_children c where c.sandbox_id=p_sid and c.mother_id=p_patient and c.birth_date>=public.cc_day_date()-k.after_birth_days) then 1
   when w<k.late_weeks then k.early_days else k.late_days end d
   from (select public.cc_visit_weeks(p_sid,p_patient,'') w) x,(select * from public.cc_visit_rules order by version desc limit 1) k) y$$;
revoke all on function public.cc_at_risk(uuid,text),public.cc_see_today(uuid,text),public.cc_move_by(uuid,text),public.cc_book_by(uuid,text,date) from public,anon,authenticated;

-- 4. On a call the coordinator must ask the warning signs before anything is saved.
do $$
declare f record; src text; a text[]; begin
 for f in select * from (values
  ('public.cc_clone_day(uuid)'::regprocedure, array[
   'delete from public.cc_day_visits where sandbox_id=p_sid;', 'delete from public.cc_day_cover where sandbox_id=p_sid;
 insert into public.cc_day_cover(sandbox_id,kind,name) select p_sid,kind,name from public.cc_day_cover where sandbox_id=tid;
 delete from public.cc_day_visits where sandbox_id=p_sid;']),
  ('public.cc_ops(text,text,jsonb)'::regprocedure, array[
   ' elsif p_action in (''day_offer'',', ' elsif p_action=''day_cover'' then
  if role_name is null or role_name not in (''coordinator'',''admin'') then raise exception ''Not allowed for this role''; end if;
  insert into public.cc_day_cover(sandbox_id,kind,name,set_by,set_at) values(sid,p_payload->>''kind'',v_text,pid,now())
   on conflict (sandbox_id) do update set kind=excluded.kind,name=excluded.name,set_by=pid,set_at=now();
  perform public.cc_log(sid,pid,''day_backup_set'',''day_cover'',p_payload->>''kind'');
 elsif p_action in (''day_offer'',',
   '  if p_action=''day_ask'' then', '  if role_name=''coordinator'' and p_action in (''day_settle'',''day_later'') and p_payload->>''signs'' is distinct from ''none'' then raise exception ''Ask the warning signs first''; end if;
  if p_action=''day_ask'' then',
   '''status'',stat,''visits'',part)', '''status'',stat,''visits'',part,
   ''cover'',case when role_name in (''coordinator'',''admin'',''clinician'') then (select jsonb_build_object(''kind'',c.kind,''name'',c.name) from public.cc_day_cover c where c.sandbox_id=sid) end,
   ''rules'',(select jsonb_build_object(''version'',k.version,''status'',k.status,''approved_by'',k.approved_by,''approved_on'',k.approved_on,''doctor_minutes'',k.doctor_minutes) from public.cc_visit_rules k order by k.version desc limit 1))'])) v(fn,pairs)
 loop
  src := pg_get_functiondef(f.fn); a := f.pairs;
  for i in 1..array_length(a,1)/2 loop
   if position(a[2*i-1] in src)=0 then raise exception 'Expected line % not found in %', i, f.fn; end if;
   src := replace(src,a[2*i-1],a[2*i]);
  end loop;
  execute src;
 end loop;
end $$;
