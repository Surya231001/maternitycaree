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
s=rpc('cc_health',me,'read')
assert s['activeId']=='farah' and s['my_reports']==[] and len(s['readings'])==12
rpc('cc_demo',other,'switch','farah'); assert len(rpc('cc_health',other,'read')['my_reports'])==1
assert sql(template)==before
key=str(uuid.uuid4())
s=rpc('cc_health',me,'report_check',{'request_key':key,'symptom':'mother-headache','severity':'moderate','started_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'answers':{'headache-vision':'yes','headache-lasting':'yes','headache-swelling':'no','headache-belly':'no'},'systolic':156,'diastolic':102})
assert [r['urgency'] for r in s['my_reports']]==['urgent']
rpc('cc_demo',me,'switch','meera'); q=[a for a in rpc('cc_health',me,'read')['queue'] if a['patient_id']=='farah']; assert len(q)==1 and q[0]['owner_id']=='meera'
rpc('cc_health',me,'answer_alert',{'id':q[0]['id'],'text':'Come in now.'})
rpc('cc_demo',me,'switch','farah'); assert rpc('cc_health',me,'read')['my_reports'][0]['reply']=='Come in now.'
rpc('cc_story',me); assert rpc('cc_health',me,'read')['my_reports']==[]
rpc('cc_demo',me,'reset'); rpc('cc_demo',me,'switch','farah'); assert len(rpc('cc_health',me,'read')['my_reports'])==1
print('PASS: needs a visitor session; clean start; other visitors and the template untouched; report, reply and answer; repeat; reset.')
