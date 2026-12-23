"""The shared day: everyone sees the same events, each only what they may know, and the numbers match. Usage: python3 db/check_shared_day.py postgres://..."""
import json,secrets,subprocess,sys,uuid
DB=sys.argv[1]
def sql(q):
    r=subprocess.run(['psql',DB,'-AtX','-v','ON_ERROR_STOP=1','-c',q],capture_output=True,text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return r.stdout.strip()
def rpc(name,*args):
    vals=','.join("'"+(json.dumps(a) if isinstance(a,dict) else a).replace("'","''")+"'"+('::jsonb' if isinstance(a,dict) else '') for a in args)
    return json.loads(sql(f"set role anon; select public.{name}({vals})").split('\n')[-1])
me=secrets.token_hex(32); rpc('cc_demo',me,'create')
def as_(w): rpc('cc_demo',me,'switch',w); return rpc('cc_ops',me,'read')
def do(a,**p): return rpc('cc_ops',me,a,p)
k=lambda: str(uuid.uuid4()); acts=lambda s:[(e['role'],e['action']) for e in s['day']['log']]
s=as_('sam'); assert s['day']['log']==[] and s['day']['numbers'][0]['days_ago']==0 and len(s['day']['numbers'])>=12; start=s['day']['numbers'][0]
now=sql("select to_char(now(),'YYYY-MM-DD\"T\"HH24:MI:SSOF')")
as_('ritu'); do('add_reading',request_key=k(),kind='blood_pressure',taken_at=now,systolic=148,diastolic=96)
s=as_('meera'); q=next(a for a in s['queue'] if a['patient_id']=='ritu' and 'blood pressure' in a['symptom'].lower()); do('answer_alert',id=q['id'],text='Come today')
as_('sam'); do('day_status',id='doc-meera',state='in_theatre',until='14:00',theatre_id='theatre-2',**{'from':'11:00'})
as_('neha'); do('day_offer',id='day-ritu',offers=[{'doctor_id':'doc-kiran','time':'12:00'}],text='x')
as_('ritu'); do('day_settle',id='day-ritu',doctor_id='doc-kiran',time='12:00')
as_('kiran'); [do('add_reading',request_key=k(),patient_id='ritu',kind=a,taken_at=now,value=b) for a,b in (('haemoglobin',9.4),('weight',72.3))]
full=[('patient','reading_added'),('patient','symptom_reported'),('clinician','alert_answered'),('admin','day_status_changed'),('coordinator','visit_times_offered'),('patient','visit_moved'),('clinician','reading_added')]
for w in ('sam','neha','meera','kiran'): assert acts(as_(w))==full,(w,acts(as_(w)))
s=as_('ritu'); assert acts(s)==[x for x in full if x[1]!='day_status_changed'] and s['day']['numbers']==[]
assert acts(as_('asha'))==[] and as_('ravi')['day']['log']==[]
s=as_('sam'); text=json.dumps(s['day']['log']); assert '148' not in text and '9.4' not in text and 'pressure' not in text
n=s['day']['numbers'][0]; assert n['sorted']==start['sorted']+1 and n['affected']==start['affected']+3 and n['home_readings']==start['home_readings']+1 and n['reports_on_time']==start['reports_on_time']+1
for f in ("cc_day_log('00000000-0000-0000-0000-000000000001','sam','admin')","cc_day_numbers('00000000-0000-0000-0000-000000000001')"):
    try: sql('set role anon; select public.'+f)
    except RuntimeError: pass
    else: raise AssertionError(f)
print('PASS: four users, one record; a mother sees only her day; no result is named to staff; today is counted from the same record; helpers are closed.')
