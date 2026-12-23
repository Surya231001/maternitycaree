"""Marking a report as seen never stops the clock: only a reply does. Usage: python3 db/check_late_replies.py postgres://..."""
import json,secrets,subprocess,sys
DB=sys.argv[1]
def sql(q):
    r=subprocess.run(['psql',DB,'-AtX','-v','ON_ERROR_STOP=1','-c',q],capture_output=True,text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return r.stdout.strip()
def rpc(name,*args):
    vals=','.join("'"+(json.dumps(a) if isinstance(a,dict) else a).replace("'","''")+"'"+('::jsonb' if isinstance(a,dict) else '') for a in args)
    out=sql(f"set role anon; select public.{name}({vals})").split('\n')[-1]
    return json.loads(out) if out.startswith('{') else out
me=secrets.token_hex(32); rpc('cc_demo',me,'create'); rpc('cc_story',me)
sid=sql(f"select sandbox_id from public.cc_demo_sessions where token_hash=encode(extensions.digest('{me}','sha256'),'hex')") if sql("select count(*) from pg_extension e join pg_namespace n on n.oid=e.extnamespace where extname='pgcrypto' and nspname='extensions'")=='1' else sql(f"select sandbox_id from public.cc_demo_sessions where token_hash=encode(digest('{me}','sha256'),'hex')")
def as_(who): rpc('cc_demo',me,'switch',who); return rpc('cc_ops',me,'read')
alert=lambda s,p:next(a for a in s['queue'] if a['patient_id']==p and a['urgency']!='routine')
# Farah's urgent report belongs to Dr. Meera again, still inside its 15 minutes. She opens it but does not reply.
sql(f"update public.cc_alerts set owner_id='meera',backup_id='kiran',status='saved',acknowledged_at=null,due_at=now()+interval '5 minutes' where sandbox_id='{sid}' and id='alert-farah'")
sql(f"delete from public.cc_alert_events where sandbox_id='{sid}' and alert_id='alert-farah' and event='escalated'")
as_('meera'); s=rpc('cc_ops',me,'ack_alert',{'id':'alert-farah'}); a=alert(s,'farah'); assert (a['status'],a['owner_id'])==('seen','meera'),a
# The 15 minutes pass without a reply: it moves to Dr. Kiran, as new, once.
sql(f"update public.cc_alerts set due_at=now()-interval '1 minute' where sandbox_id='{sid}' and id='alert-farah'")
a=alert(as_('kiran'),'farah'); assert (a['status'],a['owner_id'],a['moved'])==('saved','kiran',True),a
as_('meera'); as_('kiran'); assert sql(f"select count(*) from public.cc_alert_events where sandbox_id='{sid}' and alert_id='alert-farah' and event='escalated'")=='1'
# A reply stops it for good.
s=rpc('cc_ops',me,'answer_alert',{'id':'alert-farah','text':'Come in now.'}); assert alert(s,'farah')['status']=='answered'
# The sample same-day report is inside its 4 hours, so the demo opens with one late report, not two.
assert sql(f"select a.due_at>now() from public.cc_alerts a where a.sandbox_id='{sid}' and a.id='alert-lakshmi'")=='t'
# Visitors reach the data through four functions only, and no table directly.
got=sql("select string_agg(p.proname,',' order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'cc\\_%' and has_function_privilege('anon',p.oid,'execute')")
assert got=='cc_demo,cc_ops,cc_results,cc_story',got
assert sql("select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'cc\\_%' and c.relkind='r' and (has_table_privilege('anon',c.oid,'select,insert,update,delete,truncate') or has_table_privilege('authenticated',c.oid,'select,insert,update,delete,truncate'))")=='0'
print('PASS: seen is not answered; an unanswered urgent report moves to the backup doctor once; a reply stops it; visitors can call only the four entry points.')
