-- Health record, follow-up questions, reading rules and plans that change with a person's risks.
-- cc_health is the server's entry point: it runs the new actions, passes every other action to cc_more,
-- then adds the health data allowed for the acting role. All rules are Draft and need clinical approval.

-- Shared reference content -------------------------------------------------------------------------
create table public.cc_reading_rules (
 id text primary key, kind text not null, stage text not null check (stage in ('pregnancy','any')), level text not null,
 min_systolic integer, min_diastolic integer, below_systolic integer, min_value numeric, below_value numeric,
 urgency text not null check (urgency in ('urgent','same_day','routine')), risk_code text,
 title text not null, body text not null, source text not null, source_url text, version integer not null default 1,
 review_status text not null default 'Draft' check (review_status in ('Draft','Approved')));
create table public.cc_symptom_questions (
 id text primary key, symptom_code text not null references public.cc_symptom_catalog(id), position integer not null,
 stage text not null default 'any' check (stage in ('pregnancy','any')), question text not null, short_label text not null,
 if_yes text not null check (if_yes in ('urgent','same_day')), self_harm boolean not null default false,
 source text not null, version integer not null default 1,
 review_status text not null default 'Draft' check (review_status in ('Draft','Approved')));
create table public.cc_risk_catalog (
 code text primary key, label text not null, patient_text text not null, source text not null, source_url text,
 version integer not null default 1, review_status text not null default 'Draft' check (review_status in ('Draft','Approved')));
create table public.cc_risk_steps (
 id text primary key, risk_code text not null references public.cc_risk_catalog(code), position integer not null,
 title text not null, reason text not null, from_day integer not null, to_day integer not null check (to_day >= from_day));

-- Each visitor's records ---------------------------------------------------------------------------
create table public.cc_health_facts (
 sandbox_id uuid not null references public.cc_sandboxes(id) on delete cascade, patient_id text not null,
 age integer, gravida integer, para integer, blood_group text, height_cm integer,
 conditions text, history text, medicines text, allergies text,
 primary key (sandbox_id,patient_id), foreign key (sandbox_id,patient_id) references public.cc_profiles(sandbox_id,id));
create table public.cc_readings (
 id text not null, sandbox_id uuid not null references public.cc_sandboxes(id) on delete cascade, created_at timestamptz not null default now(),
 patient_id text not null, kind text not null check (kind in ('blood_pressure','haemoglobin','glucose_2h','weight','urine_protein')),
 systolic integer, diastolic integer, value numeric, taken_at timestamptz not null,
 source text not null check (source in ('home','clinic','lab')), recorded_by text not null,
 primary key (sandbox_id,id), foreign key (sandbox_id,patient_id) references public.cc_profiles(sandbox_id,id),
 foreign key (sandbox_id,recorded_by) references public.cc_profiles(sandbox_id,id),
 check ((kind='blood_pressure' and systolic is not null and diastolic is not null and value is null and systolic>diastolic)
  or (kind<>'blood_pressure' and value is not null and systolic is null and diastolic is null)));
create index cc_readings_patient_idx on public.cc_readings(sandbox_id,patient_id,taken_at desc);
create index cc_readings_recorded_by_idx on public.cc_readings(sandbox_id,recorded_by);
create table public.cc_symptom_checks (
 sandbox_id uuid not null, report_id text not null, answers jsonb not null default '{}'::jsonb, reading_id text, reasons text[] not null default '{}',
 primary key (sandbox_id,report_id), foreign key (sandbox_id,report_id) references public.cc_symptom_reports(sandbox_id,id) on delete cascade);
create table public.cc_plan_changes (
 id text not null, sandbox_id uuid not null references public.cc_sandboxes(id) on delete cascade, created_at timestamptz not null default now(),
 patient_id text not null, risk_code text not null references public.cc_risk_catalog(code), status text not null check (status in ('proposed','approved','declined')),
 note text, proposed_by text not null, decided_by text, decided_at timestamptz,
 primary key (sandbox_id,id), foreign key (sandbox_id,patient_id) references public.cc_profiles(sandbox_id,id),
 foreign key (sandbox_id,proposed_by) references public.cc_profiles(sandbox_id,id), foreign key (sandbox_id,decided_by) references public.cc_profiles(sandbox_id,id),
 -- The clinician who proposes a change can never approve it.
 check (status='proposed' or (decided_by is not null and decided_at is not null)), check (status<>'approved' or decided_by<>proposed_by));
create unique index cc_plan_changes_one_open on public.cc_plan_changes(sandbox_id,patient_id,risk_code) where status in ('proposed','approved');
create index cc_plan_changes_proposed_by_idx on public.cc_plan_changes(sandbox_id,proposed_by);
create index cc_plan_changes_decided_by_idx on public.cc_plan_changes(sandbox_id,decided_by);

do $$ declare t text; begin
 foreach t in array array['cc_reading_rules','cc_symptom_questions','cc_risk_catalog','cc_risk_steps','cc_health_facts','cc_readings','cc_symptom_checks','cc_plan_changes'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;

-- Reference rows -----------------------------------------------------------------------------------
insert into public.cc_reading_rules(id,kind,stage,level,min_systolic,min_diastolic,below_systolic,min_value,below_value,urgency,risk_code,title,body,source,source_url) values
 ('bp-severe','blood_pressure','any','Very high',160,110,null,null,null,'urgent','high_bp','This reading is very high.','It can be dangerous even if you feel well.','FOGSI hypertension in pregnancy, 2026','https://www.fogsi.org/wp-content/uploads/2026/01/Hypertensive-Disorders-in-Pregnancy-Final-pdf.pdf'),
 ('bp-high','blood_pressure','any','High',140,90,null,null,null,'same_day','high_bp','This reading is high.','It needs checking today. Rest for 5 minutes and measure again while you arrange this.','FOGSI hypertension in pregnancy, 2026','https://www.fogsi.org/wp-content/uploads/2026/01/Hypertensive-Disorders-in-Pregnancy-Final-pdf.pdf'),
 ('bp-low','blood_pressure','any','Low',null,null,90,null,null,'same_day',null,'This reading is low.','Sit or lie down, then measure again. Speak to the clinic today.','Cautious default, no guideline cited',null),
 ('hb-critical','haemoglobin','pregnancy','Very low',null,null,null,null,5,'urgent','anaemia','Your haemoglobin is very low.','This needs hospital care now.','Delhi anaemia in pregnancy SOP, 2024','https://hfw.delhi.gov.in/sites/default/files/FW/circulars-orders/anaemia_sop_2024.pdf'),
 ('hb-severe','haemoglobin','pregnancy','Severe anaemia',null,null,null,5,7,'same_day','anaemia','Your haemoglobin is low.','You need to be seen at the hospital. Speak to the clinic today.','Delhi anaemia in pregnancy SOP, 2024','https://hfw.delhi.gov.in/sites/default/files/FW/circulars-orders/anaemia_sop_2024.pdf'),
 ('hb-moderate','haemoglobin','pregnancy','Moderate anaemia',null,null,null,7,10,'routine','anaemia','Your haemoglobin is lower than it should be.','This is common and can be treated. Your care team will talk to you about it.','Delhi anaemia in pregnancy SOP, 2024','https://hfw.delhi.gov.in/sites/default/files/FW/circulars-orders/anaemia_sop_2024.pdf'),
 ('hb-mild','haemoglobin','pregnancy','Mild anaemia',null,null,null,10,11,'routine','anaemia','Your haemoglobin is a little low.','This is common and can be treated. Your care team will talk to you about it.','Delhi anaemia in pregnancy SOP, 2024','https://hfw.delhi.gov.in/sites/default/files/FW/circulars-orders/anaemia_sop_2024.pdf'),
 ('glucose-high','glucose_2h','pregnancy','High',null,null,null,140,null,'routine','gdm','Your sugar test was high.','This can mean diabetes in pregnancy. Your care team will explain the next steps.','National GDM guidelines, Ministry of Health','https://nhm.gov.in/New_Updates_2018/NHM_Components/RMNCH_MH_Guidelines/Gestational-Diabetes-Mellitus.pdf'),
 ('urine-protein','urine_protein','any','Protein found',null,null,null,1,null,'routine',null,'Protein was found in your urine.','Your care team will look at this together with your blood pressure.','FOGSI hypertension in pregnancy, 2026','https://www.fogsi.org/wp-content/uploads/2026/01/Hypertensive-Disorders-in-Pregnancy-Final-pdf.pdf');

insert into public.cc_symptom_questions(id,symptom_code,position,stage,question,short_label,if_yes,self_harm,source) values
 ('headache-vision','mother-headache',1,'any','Is your sight blurred, or do you see flashing lights or spots?','Vision changes','urgent',false,'FOGSI 2026'),
 ('headache-belly','mother-headache',2,'any','Do you have pain high in your belly, just under your ribs?','Upper belly pain','urgent',false,'FOGSI 2026'),
 ('headache-swelling','mother-headache',3,'any','Have your face or hands swollen suddenly?','Sudden swelling','urgent',false,'FOGSI 2026'),
 ('headache-lasting','mother-headache',4,'any','Has it stayed or got worse even after rest?','Not easing with rest','same_day',false,'FOGSI 2026'),
 ('vision-headache','mother-vision_changes',1,'any','Do you also have a bad headache?','Bad headache','urgent',false,'WHO danger signs'),
 ('vision-belly','mother-vision_changes',2,'any','Do you have pain high in your belly, just under your ribs?','Upper belly pain','urgent',false,'FOGSI 2026'),
 ('swelling-headache','mother-sudden_swelling_of_face_or_hands',1,'any','Do you have a bad headache or changes in your sight?','Headache or vision changes','urgent',false,'FOGSI 2026'),
 ('swelling-breath','mother-sudden_swelling_of_face_or_hands',2,'any','Is it hard to breathe, or worse when you lie down?','Trouble breathing','urgent',false,'FOGSI 2026'),
 ('heartburn-ribs','mother-heartburn',1,'any','Is it a strong pain under your ribs, more than a burning feeling?','Upper belly pain','urgent',false,'FOGSI 2026'),
 ('heartburn-headache','mother-heartburn',2,'any','Do you have a bad headache or changes in your sight?','Headache or vision changes','urgent',false,'FOGSI 2026'),
 ('nausea-fluids','mother-nausea',1,'any','Are you unable to keep water down?','Cannot keep fluids down','same_day',false,'Draft, no guideline cited'),
 ('nausea-headache','mother-nausea',2,'any','Do you have a bad headache or pain under your ribs?','Headache or upper belly pain','urgent',false,'FOGSI 2026'),
 ('vomiting-urine','mother-constant_vomiting',1,'any','Are you passing very little urine, or feeling faint?','Little urine or faint','urgent',false,'Draft, no guideline cited'),
 ('vomiting-headache','mother-constant_vomiting',2,'any','Do you have a bad headache or pain under your ribs?','Headache or upper belly pain','urgent',false,'FOGSI 2026'),
 ('belly-bleeding','mother-belly_pain',1,'any','Is there any bleeding or fluid from your vagina?','Bleeding or fluid','urgent',false,'WHO danger signs'),
 ('belly-constant','mother-belly_pain',2,'any','Is the pain constant, or is your belly hard all the time?','Constant pain or hard belly','urgent',false,'Draft, no guideline cited'),
 ('belly-waves','mother-belly_pain',3,'pregnancy','Does it come and go in a regular pattern?','Regular tightening','urgent',false,'Draft, no guideline cited'),
 ('back-waves','mother-backache',1,'pregnancy','Does it come and go in a regular pattern?','Regular tightening','urgent',false,'Draft, no guideline cited'),
 ('back-bleeding','mother-backache',2,'any','Is there any bleeding or fluid from your vagina?','Bleeding or fluid','urgent',false,'WHO danger signs'),
 ('back-fever','mother-backache',3,'any','Do you have a fever, or burning when you pass urine?','Fever or burning urine','same_day',false,'Draft, no guideline cited'),
 ('urine-fever','mother-burning_when_passing_urine',1,'any','Do you have a fever or shivering?','Fever or shivering','urgent',false,'Draft, no guideline cited'),
 ('urine-back','mother-burning_when_passing_urine',2,'any','Do you have pain in your side or back?','Side or back pain','same_day',false,'Draft, no guideline cited'),
 ('tired-breath','mother-tiredness',1,'any','Are you short of breath while resting?','Breathless at rest','urgent',false,'Draft, no guideline cited'),
 ('tired-faint','mother-tiredness',2,'any','Have you fainted, or is your heart racing while you rest?','Fainting or racing heart','urgent',false,'Draft, no guideline cited'),
 ('tired-bleeding','mother-tiredness',3,'any','Is there heavy bleeding?','Heavy bleeding','urgent',false,'WHO danger signs'),
 ('cramp-leg','mother-leg_cramps',1,'any','Is one leg swollen, red, warm or painful to touch?','One leg swollen or red','urgent',false,'Draft, no guideline cited'),
 ('bleeding-soak','mother-light_bleeding',1,'any','Is it soaking a pad, or are there clots?','Soaking pads or clots','urgent',false,'WHO danger signs'),
 ('bleeding-pain','mother-light_bleeding',2,'any','Do you have belly pain with it?','Belly pain','urgent',false,'Draft, no guideline cited'),
 ('bleeding-baby','mother-light_bleeding',3,'pregnancy','Is your baby moving less than usual?','Baby moving less','urgent',false,'Draft, no guideline cited'),
 ('moving-none','mother-baby_moving_less',1,'pregnancy','Have you felt no movement at all today?','No movement today','urgent',false,'Draft, no guideline cited'),
 ('moving-bleeding','mother-baby_moving_less',2,'pregnancy','Is there any bleeding, fluid or belly pain?','Bleeding, fluid or pain','urgent',false,'WHO danger signs'),
 ('fever-weak','mother-fever',1,'any','Are you too weak to get out of bed?','Too weak to get up','urgent',false,'WHO danger signs'),
 ('fever-breath','mother-fever',2,'any','Is it hard to breathe?','Trouble breathing','urgent',false,'Draft, no guideline cited'),
 ('mood-harm','mother-low_mood',1,'any','Have you had thoughts of harming yourself or your baby?','Thoughts of harm','urgent',true,'Draft, no guideline cited'),
 ('mood-weeks','mother-low_mood',2,'any','Have you felt this way most days for two weeks or more?','Most days for two weeks','same_day',false,'Draft, no guideline cited'),
 ('sleep-harm','mother-trouble_sleeping',1,'any','Have you had thoughts of harming yourself or your baby?','Thoughts of harm','urgent',true,'Draft, no guideline cited'),
 ('sleep-low','mother-trouble_sleeping',2,'any','Do you feel sad, hopeless or very worried most of the day?','Low or very worried','same_day',false,'Draft, no guideline cited');

insert into public.cc_risk_catalog(code,label,patient_text,source,source_url) values
 ('high_bp','High blood pressure','Your blood pressure has been high, so it will be checked more often.','FOGSI hypertension in pregnancy, 2026','https://www.fogsi.org/wp-content/uploads/2026/01/Hypertensive-Disorders-in-Pregnancy-Final-pdf.pdf'),
 ('anaemia','Anaemia','Your haemoglobin is low, so you have extra support and a repeat test.','Delhi anaemia in pregnancy SOP, 2024','https://hfw.delhi.gov.in/sites/default/files/FW/circulars-orders/anaemia_sop_2024.pdf'),
 ('gdm','Diabetes in pregnancy','Your sugar test was high, so you have food advice and repeat tests.','National GDM guidelines, Ministry of Health','https://nhm.gov.in/New_Updates_2018/NHM_Components/RMNCH_MH_Guidelines/Gestational-Diabetes-Mellitus.pdf'),
 ('previous_caesarean','Previous caesarean','You had a caesarean before, so you will plan this birth early with your doctor.','Draft, no guideline cited',null);
insert into public.cc_risk_steps(id,risk_code,position,title,reason,from_day,to_day) values
 ('high_bp-1','high_bp',1,'Blood and urine tests','Checks how your body is coping with high blood pressure',0,1),
 ('high_bp-2','high_bp',2,'Baby growth scan','Checks your baby’s growth and blood flow',0,5),
 ('high_bp-3','high_bp',3,'Blood pressure and urine check: week 1','High blood pressure is checked at least once a week',5,7),
 ('high_bp-4','high_bp',4,'Blood pressure and urine check: week 2','High blood pressure is checked at least once a week',12,14),
 ('high_bp-5','high_bp',5,'Blood pressure and urine check: week 3','High blood pressure is checked at least once a week',19,21),
 ('anaemia-1','anaemia',1,'Talk about iron and food','Explains your treatment and the foods that help',0,7),
 ('anaemia-2','anaemia',2,'Repeat haemoglobin test','Shows whether treatment is working after four weeks',26,30),
 ('gdm-1','gdm',1,'Food and activity advice','The first step in keeping your sugar steady',0,3),
 ('gdm-2','gdm',2,'Sugar test after a meal','Shows whether two weeks of food changes are enough',13,15),
 ('gdm-3','gdm',3,'Monthly sugar test','Keeps your treatment right as your pregnancy goes on',41,45),
 ('previous_caesarean-1','previous_caesarean',1,'Birth planning with your doctor','Agrees the safest way and place for this birth',0,10);

-- Starting records: relative to the template's own clock, so copies shift the same way as every other record.
do $$ declare tid uuid := '00000000-0000-0000-0000-000000000001'; t0 timestamptz; d0 date; r record; begin
 select last_reset_at into t0 from public.cc_sandboxes where id=tid;
 d0 := (t0 at time zone 'Asia/Kolkata')::date;
 insert into public.cc_health_facts(sandbox_id,patient_id,age,gravida,para,blood_group,height_cm,conditions,history,medicines,allergies) values
  (tid,'asha',27,1,0,'B+',158,null,'First pregnancy','Iron and folic acid, calcium',null),
  (tid,'farah',34,1,0,'O+',160,null,'First pregnancy. Mother has high blood pressure','Iron and folic acid, calcium',null),
  (tid,'kavya',31,2,1,'A+',155,null,'Caesarean birth in 2023','Iron and folic acid','Penicillin'),
  (tid,'sunita',23,2,1,'B+',149,null,'Normal birth in 2024','Iron and folic acid',null),
  (tid,'meenakshi',29,1,0,'AB+',162,null,'First pregnancy','Folic acid',null),
  (tid,'ritu',35,2,1,'O-',157,null,'Normal birth in 2021. Father has diabetes','Iron and folic acid',null),
  (tid,'lakshmi',30,1,1,'A+',159,null,'Birth on record in this app','Iron and folic acid',null),
  (tid,'grace',33,1,1,'B-',163,null,'Twin birth on record in this app','Iron and folic acid',null),
  (tid,'anjali',32,2,0,'O+',156,null,null,null,null);
 -- days before today, kind, systolic, diastolic, value, source, clinic time
 for r in select * from (values
  ('asha',126,'blood_pressure',108,70,null::numeric,'clinic'),('asha',56,'blood_pressure',112,72,null,'clinic'),('asha',14,'blood_pressure',114,74,null,'clinic'),
  ('asha',126,'haemoglobin',null,null,11.4,'lab'),('asha',56,'haemoglobin',null,null,10.6,'lab'),('asha',14,'glucose_2h',null,null,118,'lab'),
  ('asha',126,'weight',null,null,54.0,'clinic'),('asha',56,'weight',null,null,57.5,'clinic'),('asha',14,'weight',null,null,60.2,'clinic'),
  ('farah',168,'blood_pressure',112,72,null,'clinic'),('farah',98,'blood_pressure',118,76,null,'clinic'),('farah',42,'blood_pressure',126,82,null,'clinic'),('farah',14,'blood_pressure',136,86,null,'clinic'),
  ('farah',168,'haemoglobin',null,null,12.1,'lab'),('farah',42,'haemoglobin',null,null,11.3,'lab'),('farah',42,'glucose_2h',null,null,124,'lab'),
  ('farah',42,'urine_protein',null,null,0,'clinic'),('farah',14,'urine_protein',null,null,0,'clinic'),
  ('farah',168,'weight',null,null,61.0,'clinic'),('farah',42,'weight',null,null,68.4,'clinic'),('farah',14,'weight',null,null,72.1,'clinic'),
  ('kavya',160,'blood_pressure',110,70,null,'clinic'),('kavya',20,'blood_pressure',116,74,null,'clinic'),('kavya',60,'haemoglobin',null,null,11.2,'lab'),('kavya',70,'glucose_2h',null,null,112,'lab'),('kavya',20,'weight',null,null,66.3,'clinic'),
  ('sunita',30,'blood_pressure',104,66,null,'clinic'),('sunita',30,'haemoglobin',null,null,8.6,'lab'),('sunita',30,'weight',null,null,46.2,'clinic'),
  ('meenakshi',7,'blood_pressure',110,72,null,'clinic'),('meenakshi',7,'weight',null,null,58.0,'clinic'),
  ('ritu',90,'blood_pressure',118,76,null,'clinic'),('ritu',10,'blood_pressure',122,78,null,'clinic'),('ritu',10,'glucose_2h',null,null,162,'lab'),('ritu',10,'haemoglobin',null,null,11.6,'lab'),('ritu',10,'weight',null,null,71.5,'clinic'),
  ('lakshmi',34,'blood_pressure',118,76,null,'clinic'),('lakshmi',21,'blood_pressure',114,74,null,'clinic'),
  ('grace',9,'blood_pressure',122,80,null,'clinic'),('grace',4,'blood_pressure',118,76,null,'clinic')
  ) v(pat,days,kind,s,d,val,src) loop
  insert into public.cc_readings(id,sandbox_id,created_at,patient_id,kind,systolic,diastolic,value,taken_at,source,recorded_by)
   values('reading-'||r.pat||'-'||r.kind||'-'||r.days,tid,t0,r.pat,r.kind,r.s,r.d,r.val,((d0-r.days)+time '10:40') at time zone 'Asia/Kolkata',r.src,'meera');
 end loop;
 -- Farah's urgent report: her own reading and answers, taken minutes before she sent it.
 insert into public.cc_readings(id,sandbox_id,created_at,patient_id,kind,systolic,diastolic,taken_at,source,recorded_by)
  select 'reading-farah-home',tid,rep.created_at,'farah','blood_pressure',156,102,rep.created_at-interval '6 minutes','home','farah' from public.cc_symptom_reports rep where rep.sandbox_id=tid and rep.id='report-farah';
 insert into public.cc_symptom_checks(sandbox_id,report_id,answers,reading_id,reasons) values
  (tid,'report-farah','{"headache-vision":"yes","headache-belly":"no","headache-swelling":"unsure","headache-lasting":"yes"}','reading-farah-home',array['Vision changes','Not easing with rest','Blood pressure 156/102']),
  (tid,'report-ritu','{"heartburn-ribs":"no","heartburn-headache":"no"}',null,'{}'),
  (tid,'report-asha','{"back-waves":"no","back-bleeding":"no","back-fever":"no"}',null,'{}'),
  (tid,'report-lakshmi','{"tired-breath":"no","tired-faint":"no","tired-bleeding":"no"}',null,'{}');
end $$;

-- Copies the health records into a visitor's space. Home readings from the last day keep their "minutes ago";
-- everything else moves by whole days so clinic times stay the same.
create function public.cc_clone_health(p_sid uuid) returns void language plpgsql security definer set search_path=public as $$
declare tid uuid := '00000000-0000-0000-0000-000000000001'; t0 timestamptz; days integer; begin
 if p_sid=tid then return; end if;
 select last_reset_at into t0 from public.cc_sandboxes where id=tid;
 days := (now() at time zone 'Asia/Kolkata')::date-(t0 at time zone 'Asia/Kolkata')::date;
 delete from public.cc_plan_changes where sandbox_id=p_sid; delete from public.cc_symptom_checks where sandbox_id=p_sid;
 delete from public.cc_readings where sandbox_id=p_sid; delete from public.cc_health_facts where sandbox_id=p_sid;
 insert into public.cc_health_facts select p_sid,patient_id,age,gravida,para,blood_group,height_cm,conditions,history,medicines,allergies from public.cc_health_facts where sandbox_id=tid;
 insert into public.cc_readings(id,sandbox_id,patient_id,kind,systolic,diastolic,value,taken_at,source,recorded_by)
  select id,p_sid,patient_id,kind,systolic,diastolic,value,taken_at+case when taken_at>t0-interval '1 day' then now()-t0 else make_interval(days=>days) end,source,recorded_by
  from public.cc_readings where sandbox_id=tid;
 insert into public.cc_symptom_checks(sandbox_id,report_id,answers,reading_id,reasons)
  select p_sid,c.report_id,c.answers,c.reading_id,c.reasons from public.cc_symptom_checks c
  where c.sandbox_id=tid and exists(select 1 from public.cc_symptom_reports r where r.sandbox_id=p_sid and r.id=c.report_id);
end $$;
revoke all on function public.cc_clone_health(uuid) from public,anon,authenticated;
-- cc_demo calls this after every create and reset.
create or replace function public.cc_after_clone(p_sid uuid) returns void language sql security definer set search_path=public as
$$update public.cc_appointments a set requested_for=a.requested_for+x.d, confirmed_for=a.confirmed_for+x.d
 from (select id, case when coalesce(confirmed_for,requested_for)<now() then interval '-1 day' else interval '1 day' end d from public.cc_appointments
  where sandbox_id=p_sid and extract(isodow from (coalesce(confirmed_for,requested_for) at time zone 'Asia/Kolkata'))=7) x
 where a.sandbox_id=p_sid and a.id=x.id;
 select public.cc_clone_health(p_sid)$$;
revoke all on function public.cc_after_clone(uuid) from public,anon,authenticated;
select public.cc_clone_health(id) from public.cc_sandboxes where not is_template;

-- Fixed rules --------------------------------------------------------------------------------------
create function public.cc_urgency_rank(u text) returns integer language sql immutable as
$$select case u when 'urgent' then 1 when 'same_day' then 2 when 'routine' then 3 else 4 end$$;
-- The most urgent rule a reading meets, or nothing.
create function public.cc_match_reading(p_kind text,p_sys integer,p_dia integer,p_val numeric,p_pregnant boolean) returns public.cc_reading_rules language sql stable security definer set search_path=public as
$$select r.* from public.cc_reading_rules r where r.kind=p_kind and (r.stage='any' or p_pregnant) and
  case when p_kind='blood_pressure' then coalesce(p_sys>=r.min_systolic,false) or coalesce(p_dia>=r.min_diastolic,false) or coalesce(p_sys<r.below_systolic,false)
  else (r.min_value is null or p_val>=r.min_value) and (r.below_value is null or p_val<r.below_value) end
  order by public.cc_urgency_rank(r.urgency),r.id limit 1$$;
revoke all on function public.cc_match_reading(text,integer,integer,numeric,boolean) from public,anon,authenticated;
revoke all on function public.cc_urgency_rank(text) from public,anon,authenticated;

create function public.cc_health(p_token text, p_action text default 'read', p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; pid text; role_name text; result jsonb; part jsonb; today date; n integer; pregnant boolean;
 v_key text; v_pat text; v_kind text; v_src text; v_sys integer; v_dia integer; v_val numeric; v_ts timestamptz; v_text text; v_id text;
 v_urg text; v_owner text; v_backup text; v_reasons text[] := '{}'; v_reading text; v_answers jsonb; v_code text; v_first text; v_plan text;
 v_rule public.cc_reading_rules; v_alert public.cc_alerts; v_clinic public.cc_clinic_settings; v_change public.cc_plan_changes; q record;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid visitor session'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,0));
 select s.sandbox_id,s.active_profile_id into sid,pid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now();
 if sid is null then raise exception 'Visitor session expired'; end if;
 select r.role into role_name from public.cc_user_roles r where r.sandbox_id=sid and r.profile_id=pid;
 today := (now() at time zone 'Asia/Kolkata')::date;
 select * into v_clinic from public.cc_clinic_settings where id='clinic';

 if p_action in ('add_reading','report_check') then
  v_key := p_payload->>'request_key';
  if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
  if p_action='report_check' then
   if role_name is distinct from 'patient' then raise exception 'Not allowed for this role'; end if;
   v_pat := pid; v_src := 'home'; v_ts := now();
   v_kind := case when p_payload ? 'systolic' then 'blood_pressure' end;
   if v_kind is not null and nullif(p_payload->>'child_id','') is not null then raise exception 'Invalid reading'; end if;
  else
   v_kind := p_payload->>'kind';
   v_ts := (p_payload->>'taken_at')::timestamptz;
   if role_name='patient' then
    v_pat := pid; v_src := 'home';
    if v_kind is null or v_kind not in ('blood_pressure','weight') then raise exception 'Invalid reading'; end if;
   elsif role_name='clinician' then
    v_pat := p_payload->>'patient_id';
    if v_pat is null or not public.cc_assigned(sid,pid,v_pat) then raise exception 'Not your patient'; end if;
    v_src := case when v_kind in ('haemoglobin','glucose_2h') then 'lab' else 'clinic' end;
   else raise exception 'Not allowed for this role'; end if;
   if v_ts is null or v_ts > now()+interval '5 minutes' or v_ts < now()-interval '300 days' then raise exception 'Invalid time'; end if;
  end if;
  pregnant := exists(select 1 from public.cc_pregnancies where sandbox_id=sid and patient_id=v_pat and status='active');
  if v_kind is not null then
   if v_kind='blood_pressure' then
    v_sys := (p_payload->>'systolic')::integer; v_dia := (p_payload->>'diastolic')::integer;
    if v_sys is null or v_dia is null or v_sys not between 60 and 260 or v_dia not between 30 and 160 or v_sys<=v_dia then raise exception 'Reading out of range'; end if;
   else
    v_val := (p_payload->>'value')::numeric;
    if v_val is null or not (case v_kind when 'haemoglobin' then v_val between 3 and 20 when 'glucose_2h' then v_val between 40 and 500
     when 'weight' then v_val between 30 and 200 when 'urine_protein' then v_val in (0,1,2,3,4) else false end) then raise exception 'Reading out of range'; end if;
   end if;
   v_reading := 'reading-'||v_key;
   insert into public.cc_readings(id,sandbox_id,patient_id,kind,systolic,diastolic,value,taken_at,source,recorded_by)
    values(v_reading,sid,v_pat,v_kind,v_sys,v_dia,v_val,v_ts,v_src,pid) on conflict do nothing;
   get diagnostics n = row_count;
   if n > 0 then perform public.cc_log(sid,pid,'reading_added','readings',v_reading); end if;
   v_rule := public.cc_match_reading(v_kind,v_sys,v_dia,v_val,pregnant);
  end if;

  if p_action='add_reading' then
   -- A worrying home reading reaches the care team like any other report. One open report per level is enough.
   if n > 0 and role_name='patient' and v_rule.urgency in ('urgent','same_day') and v_ts > now()-interval '24 hours'
    and not exists(select 1 from public.cc_alerts a join public.cc_symptom_reports r on r.sandbox_id=a.sandbox_id and r.id=a.report_id
     where a.sandbox_id=sid and r.patient_id=pid and r.symptom_code like '%blood_pressure_reading' and a.status in ('saved','seen') and public.cc_urgency_rank(a.urgency)<=public.cc_urgency_rank(v_rule.urgency)) then
    select staff_id into v_owner from public.cc_care_assignments where sandbox_id=sid and patient_id=pid and assignment_role='owner' and active limit 1;
    select staff_id into v_backup from public.cc_care_assignments where sandbox_id=sid and patient_id=pid and assignment_role='backup' and active limit 1;
    if v_owner is null then raise exception 'No care owner'; end if;
    insert into public.cc_symptom_reports(id,sandbox_id,patient_id,reported_by,symptom_code,severity,started_at,matched_rule_id,request_key)
     values('report-'||v_key,sid,pid,pid,case when v_rule.id='bp-low' then 'low' else 'high' end||'_blood_pressure_reading',case when v_rule.urgency='urgent' then 'severe' else 'moderate' end,v_ts,v_rule.id,v_key);
    insert into public.cc_alerts(id,sandbox_id,report_id,urgency,status,owner_id,backup_id,due_at) values('alert-'||v_key,sid,'report-'||v_key,v_rule.urgency,'saved',v_owner,coalesce(v_backup,v_owner),
     now()+make_interval(mins=>case v_rule.urgency when 'urgent' then v_clinic.urgent_minutes else v_clinic.same_day_minutes end));
    insert into public.cc_alert_events(id,sandbox_id,alert_id,event,actor_id,occurred_at) values(gen_random_uuid()::text,sid,'alert-'||v_key,'created',pid,now());
    insert into public.cc_symptom_checks(sandbox_id,report_id,reading_id,reasons) values(sid,'report-'||v_key,v_reading,array['Blood pressure '||v_sys||'/'||v_dia]);
    perform public.cc_log(sid,pid,'symptom_reported','symptom_reports','report-'||v_key);
   end if;
  else
   v_answers := coalesce(p_payload->'answers','{}'::jsonb);
   if jsonb_typeof(v_answers)<>'object' then raise exception 'Invalid answers'; end if;
   if exists(select 1 from jsonb_each_text(v_answers) a where a.value not in ('yes','no','unsure')
     or not exists(select 1 from public.cc_symptom_questions x where x.id=a.key and x.symptom_code=p_payload->>'symptom')) then raise exception 'Invalid answers'; end if;
   -- The existing symptom rules run first and create the report; answers and readings can only raise urgency, never lower it.
   perform public.cc_more(p_token,'report_symptom',p_payload-'answers'-'systolic'-'diastolic');
   -- An urgent report is sent before the questions are answered, so answers may follow once under the same key.
   if not exists(select 1 from public.cc_symptom_checks where sandbox_id=sid and report_id='report-'||v_key and (answers<>'{}'::jsonb or reading_id is not null)) then
    select * into v_alert from public.cc_alerts where sandbox_id=sid and id='alert-'||v_key for update;
    if not found then raise exception 'Report not found'; end if;
    v_urg := v_alert.urgency;
    for q in select x.*,v_answers->>x.id answer from public.cc_symptom_questions x where v_answers ? x.id order by x.position loop
     if q.answer='yes' then
      v_reasons := v_reasons||q.short_label;
      if public.cc_urgency_rank(q.if_yes)<public.cc_urgency_rank(v_urg) then v_urg := q.if_yes; end if;
     elsif q.answer='unsure' and public.cc_urgency_rank(v_urg)>2 then v_urg := 'same_day'; end if;
    end loop;
    if v_kind is not null then
     if v_rule.urgency is not null then
      v_reasons := v_reasons||('Blood pressure '||v_sys||'/'||v_dia);
      if public.cc_urgency_rank(v_rule.urgency)<public.cc_urgency_rank(v_urg) then v_urg := v_rule.urgency; end if;
     end if;
     -- High blood pressure together with one of its warning symptoms is urgent.
     if (v_sys>=140 or v_dia>=90) and (p_payload->>'symptom' in ('mother-headache','mother-vision_changes','mother-sudden_swelling_of_face_or_hands','mother-belly_pain','mother-trouble_breathing')
       or exists(select 1 from public.cc_symptom_questions x where v_answers->>x.id='yes' and x.source='FOGSI 2026')) then v_urg := 'urgent'; end if;
    end if;
    insert into public.cc_symptom_checks(sandbox_id,report_id,answers,reading_id,reasons) values(sid,'report-'||v_key,v_answers,v_reading,v_reasons)
     on conflict (sandbox_id,report_id) do update set answers=excluded.answers,reading_id=excluded.reading_id,reasons=excluded.reasons;
    if v_urg<>v_alert.urgency then
     update public.cc_alerts set urgency=v_urg,due_at=now()+make_interval(mins=>case v_urg when 'urgent' then v_clinic.urgent_minutes else v_clinic.same_day_minutes end) where sandbox_id=sid and id=v_alert.id;
     perform public.cc_log(sid,pid,'urgency_raised_by_answers','alerts',v_alert.id);
    end if;
   end if;
  end if;
  result := public.cc_more(p_token,'read','{}'::jsonb);

 elsif p_action in ('propose_change','decide_change','answer_question') then
  if role_name is distinct from 'clinician' then raise exception 'Not allowed for this role'; end if;
  v_text := btrim(coalesce(p_payload->>'text',''));
  if char_length(v_text)>500 then raise exception 'Text too long'; end if;
  if p_action='propose_change' then
   v_key := p_payload->>'request_key'; v_pat := p_payload->>'patient_id'; v_code := p_payload->>'risk_code';
   if v_key is null or v_key !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid request'; end if;
   if v_pat is null or not public.cc_assigned(sid,pid,v_pat) then raise exception 'Not your patient'; end if;
   if not exists(select 1 from public.cc_risk_catalog where code=v_code) then raise exception 'Unknown risk'; end if;
   if not exists(select 1 from public.cc_pregnancies where sandbox_id=sid and patient_id=v_pat and status='active' and due_date is not null) then raise exception 'No active pregnancy'; end if;
   if not exists(select 1 from public.cc_care_plans where sandbox_id=sid and patient_id=v_pat and child_id is null and status='published') then raise exception 'No published plan'; end if;
   insert into public.cc_plan_changes(id,sandbox_id,patient_id,risk_code,status,note,proposed_by) values('change-'||v_key,sid,v_pat,v_code,'proposed',nullif(v_text,''),pid) on conflict (sandbox_id,id) do nothing;
   get diagnostics n = row_count;
   if n > 0 then perform public.cc_log(sid,pid,'plan_change_proposed','plan_changes','change-'||v_key); end if;
  elsif p_action='decide_change' then
   select * into v_change from public.cc_plan_changes where sandbox_id=sid and id=p_payload->>'id' for update;
   if not found or not public.cc_assigned(sid,pid,v_change.patient_id) then raise exception 'Change not found'; end if;
   if v_change.status<>'proposed' then raise exception 'Already decided'; end if;
   if v_change.proposed_by=pid then raise exception 'A second clinician must decide'; end if;
   if (p_payload->>'approve')::boolean is null then raise exception 'Invalid decision'; end if;
   if (p_payload->>'approve')::boolean then
    select p.id into v_plan from public.cc_care_plans p join public.cc_pregnancies g on g.sandbox_id=p.sandbox_id and g.patient_id=p.patient_id and g.status='active'
     where p.sandbox_id=sid and p.patient_id=v_change.patient_id and p.child_id is null and p.status='published' limit 1;
    if v_plan is null then raise exception 'No published plan'; end if;
    update public.cc_plan_changes set status='approved',decided_by=pid,decided_at=now() where sandbox_id=sid and id=v_change.id;
    insert into public.cc_care_steps(id,sandbox_id,plan_id,template_code,title,reason,due_start,due_end,owner_id,status)
     select 'step-'||v_change.id||'-'||k.position,sid,v_plan,'risk-'||k.id,k.title,k.reason,today+k.from_day,today+k.to_day,v_change.proposed_by,'upcoming'
     from public.cc_risk_steps k where k.risk_code=v_change.risk_code
      and today+k.to_day <= (select due_date from public.cc_pregnancies where sandbox_id=sid and patient_id=v_change.patient_id and status='active' limit 1);
    select staff_id into v_owner from public.cc_care_assignments where sandbox_id=sid and patient_id=v_change.patient_id and assignment_role='coordinator' and active limit 1;
    if v_owner is null then raise exception 'No coordinator'; end if;
    select split_part(full_name,' ',1) into v_first from public.cc_profiles where sandbox_id=sid and id=v_change.patient_id;
    -- The coordinator learns that visits need booking, not why.
    insert into public.cc_tasks(id,sandbox_id,patient_id,title,owner_id,due_at,status) values('book-'||v_change.id,sid,v_change.patient_id,'Book '||v_first||'’s extra checks',v_owner,
     greatest(now()+interval '2 hours',(today+time '17:00') at time zone 'Asia/Kolkata'),'to_do');
    perform public.cc_log(sid,pid,'plan_change_approved','plan_changes',v_change.id);
   else
    if v_text='' then raise exception 'Reason is required'; end if;
    update public.cc_plan_changes set status='declined',decided_by=pid,decided_at=now(),note=concat_ws(' ',note,'Declined: '||v_text) where sandbox_id=sid and id=v_change.id;
    perform public.cc_log(sid,pid,'plan_change_declined','plan_changes',v_change.id);
   end if;
  else
   if v_text='' then raise exception 'Answer is required'; end if;
   update public.cc_saved_questions q1 set status='answered',answer=v_text,answered_by=pid
    where q1.sandbox_id=sid and q1.id=p_payload->>'id' and q1.status='saved' and public.cc_assigned(sid,pid,q1.patient_id);
   if not found then raise exception 'Question not found'; end if;
   perform public.cc_log(sid,pid,'question_answered','saved_questions',p_payload->>'id');
  end if;
  result := public.cc_more(p_token,'read','{}'::jsonb);
 else
  result := public.cc_more(p_token,p_action,p_payload);
 end if;

 -- Health data goes to the person and to assigned clinicians only. Caregivers, coordinators and admins never receive it.
 if role_name in ('patient','clinician') then
  select coalesce(jsonb_agg(to_jsonb(x)-'sandbox_id'-'created_at' order by x.taken_at desc,x.id),'[]'::jsonb) into part from public.cc_readings x
   where x.sandbox_id=sid and (x.patient_id=pid or (role_name='clinician' and public.cc_assigned(sid,pid,x.patient_id)));
  result := result || jsonb_build_object('readings',part);
  select coalesce(jsonb_agg(to_jsonb(x)-'sandbox_id'),'[]'::jsonb) into part from public.cc_health_facts x
   where x.sandbox_id=sid and (x.patient_id=pid or (role_name='clinician' and public.cc_assigned(sid,pid,x.patient_id)));
  result := result || jsonb_build_object('health_facts',part);
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'patient_id',c.patient_id,'risk_code',c.risk_code,'label',k.label,'patient_text',k.patient_text,'status',c.status,'created_at',c.created_at)
    || case when role_name='clinician' then jsonb_build_object('note',c.note,'proposed_by',c.proposed_by,'decided_by',c.decided_by) else '{}'::jsonb end order by c.created_at),'[]'::jsonb) into part
   from public.cc_plan_changes c join public.cc_risk_catalog k on k.code=c.risk_code where c.sandbox_id=sid
   and ((c.patient_id=pid and c.status='approved') or (role_name='clinician' and public.cc_assigned(sid,pid,c.patient_id)));
  result := result || jsonb_build_object('plan_changes',part);
 end if;
 if role_name in ('patient','clinician','admin') then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.kind,public.cc_urgency_rank(x.urgency),x.id),'[]'::jsonb) into part from public.cc_reading_rules x;
  result := result || jsonb_build_object('reading_rules',part);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.symptom_code,x.position),'[]'::jsonb) into part from public.cc_symptom_questions x;
  result := result || jsonb_build_object('symptom_questions',part);
 end if;
 if role_name='clinician' then
  select coalesce(jsonb_agg(jsonb_build_object('alert_id',a.id,'answers',c.answers,'reading_id',c.reading_id,'reasons',to_jsonb(c.reasons))),'[]'::jsonb) into part
   from public.cc_symptom_checks c join public.cc_alerts a on a.sandbox_id=c.sandbox_id and a.report_id=c.report_id join public.cc_symptom_reports r on r.sandbox_id=c.sandbox_id and r.id=c.report_id
   where c.sandbox_id=sid and public.cc_assigned(sid,pid,r.patient_id);
  result := result || jsonb_build_object('checks',part);
  select coalesce(jsonb_agg(to_jsonb(k)||jsonb_build_object('steps',(select coalesce(jsonb_agg(s.title order by s.position),'[]'::jsonb) from public.cc_risk_steps s where s.risk_code=k.code)) order by k.code),'[]'::jsonb) into part from public.cc_risk_catalog k;
  result := result || jsonb_build_object('risks',part);
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'patient_id',x.patient_id,'question',x.question,'status',x.status,'answer',x.answer,'created_at',x.created_at) order by x.created_at),'[]'::jsonb) into part
   from public.cc_saved_questions x where x.sandbox_id=sid and public.cc_assigned(sid,pid,x.patient_id);
  result := result || jsonb_build_object('patient_questions',part);
 end if;
 return result;
end $$;
revoke all on function public.cc_health(text,text,jsonb) from public;
grant execute on function public.cc_health(text,text,jsonb) to anon, authenticated, service_role;
