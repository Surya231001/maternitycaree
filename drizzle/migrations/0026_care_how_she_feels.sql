-- Triage from what she feels. No machine or number is needed, and she can report more than one thing at once.
-- Every rule stays Draft until the hospital's doctors approve it.
insert into public.cc_symptom_catalog(id,label,population) values
 ('mother-dizziness','feeling dizzy','mother'),
 ('mother-racing_heart','racing heart','mother'),
 ('mother-labour_pains','labour pains','mother'),
 ('mother-fall_or_knock','a fall or knock','mother'),
 ('mother-itchy_palms_or_soles','itchy palms or soles','mother'),
 ('mother-bad_smelling_discharge','bad-smelling discharge','mother'),
 ('mother-swollen_feet','swollen feet','mother'),
 ('mother-worry_or_panic','worry or panic','mother');

insert into public.cc_safety_rules(id,symptom_code,severity,urgency,active,version,source_url,review_status) values
 ('rule-49','mother-dizziness','severe','urgent',false,1,'https://www.cdc.gov/hearher/maternal-warning-signs/','Draft'),
 ('rule-50','mother-dizziness','mild,moderate','same_day',false,1,'https://www.cdc.gov/hearher/maternal-warning-signs/','Draft'),
 ('rule-51','mother-racing_heart','any','urgent',false,1,'https://www.cdc.gov/hearher/maternal-warning-signs/','Draft'),
 ('rule-52','mother-labour_pains','any','urgent',false,1,null,'Draft'),
 ('rule-53','mother-fall_or_knock','any','urgent',false,1,null,'Draft'),
 ('rule-54','mother-itchy_palms_or_soles','any','same_day',false,1,'https://www.nhstayside.scot.nhs.uk/OurServicesA-Z/MaternityServices/PROD_271495','Draft'),
 ('rule-55','mother-bad_smelling_discharge','any','same_day',false,1,'https://www.cdc.gov/hearher/maternal-warning-signs/','Draft'),
 ('rule-56','mother-swollen_feet','mild,moderate','routine',false,1,null,'Draft'),
 ('rule-57','mother-swollen_feet','severe','same_day',false,1,null,'Draft'),
 ('rule-58','mother-worry_or_panic','mild','routine',false,1,null,'Draft'),
 ('rule-59','mother-worry_or_panic','moderate,severe','same_day',false,1,'https://www.cdc.gov/hearher/maternal-warning-signs/','Draft'),
 ('rule-60','both-Something_else','severe','urgent',false,1,null,'Draft');

insert into public.cc_symptom_questions(id,symptom_code,position,stage,question,short_label,if_yes,self_harm,source) values
 ('dizzy-faint','mother-dizziness',1,'any','Have you fainted, or is your heart racing while you rest?','Fainting or racing heart','urgent',false,'CDC urgent maternal warning signs'),
 ('dizzy-breath','mother-dizziness',2,'any','Are you short of breath while resting?','Breathless at rest','urgent',false,'CDC urgent maternal warning signs'),
 ('dizzy-bleeding','mother-dizziness',3,'any','Is there heavy bleeding?','Heavy bleeding','urgent',false,'WHO danger signs'),
 ('dizzy-fluids','mother-dizziness',4,'any','Are you unable to keep water down?','Cannot keep fluids down','same_day',false,'Draft, no guideline cited'),
 ('itch-yellow','mother-itchy_palms_or_soles',1,'any','Are your eyes or skin yellow, or is your urine very dark?','Yellow eyes or dark urine','urgent',false,'Draft, no guideline cited'),
 ('smell-fever','mother-bad_smelling_discharge',1,'any','Do you have a fever, shivering or belly pain?','Fever or belly pain','urgent',false,'WHO danger signs'),
 ('feet-face','mother-swollen_feet',1,'any','Have your face or hands swollen suddenly?','Sudden swelling of face or hands','urgent',false,'FOGSI 2026'),
 ('feet-leg','mother-swollen_feet',2,'any','Is one leg swollen, red, warm or painful to touch?','One leg swollen or red','urgent',false,'CDC urgent maternal warning signs'),
 ('worry-harm','mother-worry_or_panic',1,'any','Have you had thoughts of harming yourself or your baby?','Thoughts of harm','urgent',true,'CDC urgent maternal warning signs'),
 ('worry-chest','mother-worry_or_panic',2,'any','Do you have chest pain, or trouble breathing?','Chest pain or trouble breathing','urgent',false,'CDC urgent maternal warning signs'),
 ('worry-days','mother-worry_or_panic',3,'any','Does it stop you from eating, sleeping or doing daily things?','Stops daily life','same_day',false,'Draft, no guideline cited');

-- Everything else she noticed at the same time.
alter table public.cc_symptom_reports add column also text[] not null default '{}';
create function public.cc_symptom_text(p_code text,p_also text[]) returns text language sql immutable set search_path=public as $$
 select replace(array_to_string(array_prepend(p_code,p_also),', '),'_',' ') $$;
revoke all on function public.cc_symptom_text(text,text[]) from public,anon,authenticated;

update public.cc_message_templates set title='This doesn’t look urgent.',body='Your care team will read it during clinic hours. If you feel worse, or you’re not sure, get care now.' where id='routine';

do $mig$
declare src text; f text; pair text[]; pairs text[][];
begin
 -- Both lists that show a report name everything she noticed.
 src := pg_get_functiondef('public.cc_care(text,text,jsonb)'::regprocedure);
 if (length(src)-length(replace(src,$a$replace(r.symptom_code,'_',' ')$a$,'')))/length($a$replace(r.symptom_code,'_',' ')$a$) <> 2 then raise exception 'cc_care: expected two lines'; end if;
 execute replace(src,$a$replace(r.symptom_code,'_',' ')$a$,'public.cc_symptom_text(r.symptom_code,r.also)');

 src := pg_get_functiondef('public.cc_health(text,text,jsonb)'::regprocedure);
 pairs := array[
  array[$a$v_change public.cc_plan_changes; q record;$a$, $b$v_change public.cc_plan_changes; q record; v_also text[] := '{}';$b$],
  array[$a$   if jsonb_typeof(v_answers)<>'object' then raise exception 'Invalid answers'; end if;$a$,
   $b$   if jsonb_typeof(v_answers)<>'object' then raise exception 'Invalid answers'; end if;
   if p_payload ? 'also' then
    if jsonb_typeof(p_payload->'also')<>'array' or jsonb_array_length(p_payload->'also')>12 then raise exception 'Invalid symptoms'; end if;
    select coalesce(array_agg(distinct x),'{}') into v_also from jsonb_array_elements_text(p_payload->'also') x where x<>p_payload->>'symptom';
    if exists(select 1 from unnest(v_also) x where not exists(select 1 from public.cc_symptom_catalog c where c.id=x
     and c.population in ('both',case when nullif(p_payload->>'child_id','') is null then 'mother' else 'newborn' end))) then raise exception 'Unknown symptom'; end if;
   end if;$b$],
  array[$a$x.symptom_code=p_payload->>'symptom')$a$, $b$x.symptom_code=any(array_prepend(p_payload->>'symptom',v_also)))$b$],
  array[$a$p_payload-'answers'-'systolic'-'diastolic')$a$, $b$p_payload-'answers'-'also'-'systolic'-'diastolic')$b$],
  array[$a$    v_urg := v_alert.urgency;
$a$, $b$    v_urg := v_alert.urgency;
    -- The most urgent thing she noticed decides.
    for q in select coalesce((select r.urgency from public.cc_safety_rules r where r.symptom_code=x and (r.severity='any' or p_payload->>'severity'=any(string_to_array(r.severity,',')))
      order by public.cc_urgency_rank(r.urgency) limit 1),'same_day') urgency from unnest(v_also) x loop
     if public.cc_urgency_rank(q.urgency)<public.cc_urgency_rank(v_urg) then v_urg := q.urgency; end if;
    end loop;
    update public.cc_symptom_reports set also=(select coalesce(array_agg(regexp_replace(x,'^(mother|newborn|both)-','')),'{}') from unnest(v_also) x) where sandbox_id=sid and id='report-'||v_key;
$b$],
  array[$a$(p_payload->>'symptom' in ('mother-headache','mother-vision_changes','mother-sudden_swelling_of_face_or_hands','mother-belly_pain','mother-trouble_breathing')$a$,
   $b$(array_prepend(p_payload->>'symptom',v_also) && array['mother-headache','mother-vision_changes','mother-sudden_swelling_of_face_or_hands','mother-belly_pain','mother-trouble_breathing']$b$]];
 foreach pair slice 1 in array pairs loop
  if (length(src)-length(replace(src,pair[1],'')))/length(pair[1]) <> 1 then raise exception 'cc_health: expected one line: %',left(pair[1],60); end if;
  src := replace(src,pair[1],pair[2]);
 end loop;
 execute src;
end $mig$;
