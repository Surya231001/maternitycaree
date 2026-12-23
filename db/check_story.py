"""The guided story: clean start, only the caller's own space, and the full loop. Usage: python3 db/check_story.py postgres://..."""
import json,secrets,subprocess,sys,uuid,datetime
DB=sys.argv[1]
def sql(q):
    r=subprocess.run(['psql',DB,'-AtX','-v','ON_ERROR_STOP=1','-c',q],capture_output=True,text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return r.stdout.strip()
def rpc(name,*args):
    vals=','.join("'"+(json.dumps(a) if isinstance(a,dict) else a).replace("'","''")+"'"+('::jsonb' if isinstance(a,dict) else '') for a in args)
    out=sql(f"set role anon; select public.{name}({vals})").split('\n')[-1]
    return json.loads(out) if out.startswith('{') else out
me,other=secrets.token_hex(32),secrets.token_hex(32)
for t in (me,other): rpc('cc_demo',t,'create')
for bad in ('x','0'*64,secrets.token_hex(32)):
    try: rpc('cc_story',bad)
    except RuntimeError: pass
    else: raise AssertionError('story ran without a visitor session')
template="select md5(string_agg(x::text,'' order by x.id)) from (select id,urgency,status,due_at from cc_alerts where sandbox_id='00000000-0000-0000-0000-000000000001') x"
before=sql(template)
assert rpc('cc_story',me)=={'ok':True}  # an empty answer breaks the demo's server
s=rpc('cc_ops',me,'read')
assert s['activeId']=='neha' and {d['id']:d['state'] for d in s['day']['status']}['doc-meera']=='available'
rpc('cc_demo',other,'switch','farah'); assert len(rpc('cc_ops',other,'read')['my_reports'])==1
rpc('cc_demo',me,'switch','meera'); rpc('cc_ops',me,'day_status',{'id':'doc-meera','state':'in_theatre','from':'11:00','until':'14:00','theatre_id':'theatre-2'})
rpc('cc_demo',me,'switch','neha'); rpc('cc_ops',me,'day_offer',{'id':'day-ritu','offers':[{'doctor_id':'doc-kiran','time':'12:00'},{'doctor_id':'doc-meera','time':'14:00'}]})
rpc('cc_demo',me,'switch','ritu'); s=rpc('cc_ops',me,'day_settle',{'id':'day-ritu','doctor_id':'doc-kiran','time':'12:00'}); assert s['day']['visits'][0]['state']=='moved'
rpc('cc_demo',me,'switch','neha'); s=rpc('cc_ops',me,'read'); k=[x for x in s['appointments'] if x['status']=='missed']; assert [x['id'] for x in k]==['kavya-visit']
s=rpc('cc_ops',me,'visit_rebook',{'id':'kavya-visit','date':k[0]['book_by'],'time':'10:00','text':'Dr. Meera Iyer, Check-up room 1','request_key':str(uuid.uuid4())}); assert [x for x in s['appointments'] if x['patient_id']=='kavya' and x['status']=='confirmed']
s=rpc('cc_ops',me,'task_done',{'id':'rebook','text':'Rebooked'}); assert [x['status'] for x in s['tasks'] if x['id']=='rebook']==['done']
assert rpc('cc_ops',other,'read')['activeId']=='farah' and sql(template)==before
rpc('cc_story',me); s=rpc('cc_ops',me,'read')
assert [x['plan'] for x in s['stays'] if x['patient_id']=='ritu']==['unsure'] and [v['state'] for v in s['day']['visits'] if v['id']=='day-ritu']==['booked']
print('PASS: needs a visitor session; clean start on the day; a saved visit and a missed mother rebooked; other visitors and the template untouched; repeat.')
