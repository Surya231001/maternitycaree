DROP POLICY IF EXISTS cc_milestones_reference_read ON public.cc_milestones;
DROP POLICY IF EXISTS cc_articles_reference_read ON public.cc_articles;
DROP POLICY IF EXISTS cc_vaccine_schedule_reference_read ON public.cc_vaccine_schedule;
DROP POLICY IF EXISTS cc_safety_rules_reference_read ON public.cc_safety_rules;

REVOKE ALL ON public.cc_milestones, public.cc_articles, public.cc_vaccine_schedule, public.cc_safety_rules FROM anon, authenticated;
GRANT ALL ON public.cc_milestones, public.cc_articles, public.cc_vaccine_schedule, public.cc_safety_rules TO service_role;