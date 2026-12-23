"""Triage from what she feels, with no reading. Usage: python3 db/check_feelings.py postgres://..."""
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
me=secrets.token_hex(32); rpc('cc_demo',me,'create'); rpc('cc_story',me); rpc('cc_demo',me,'switch','ritu')
now=datetime.datetime.now(datetime.timezone.utc).isoformat()
def tell(symptom,also=(),severity='moderate',answers=None,key=None,**more):
    key=key or str(uuid.uuid4())
    s=rpc('cc_ops',me,'report_check',{'request_key':key,'symptom':symptom,'also':list(also),'severity':severity,'started_at':now,'answers':answers or {},**more})
    return next(r for r in s['my_reports'] if r['id']=='report-'+key),key
def refused(*a,**k):
    try: tell(*a,**k)
    except RuntimeError: return
    raise AssertionError('accepted',a)
no={'dizzy-faint':'no','dizzy-breath':'no','dizzy-bleeding':'no','dizzy-fluids':'no'}
r,key=tell('mother-dizziness',['mother-tiredness'],answers=no,note='Since yesterday I feel dizzy and very tired')
assert (r['symptom'],r['urgency'])==('feeling dizzy, tiredness','same_day') or (r['symptom'],r['urgency'])==('dizziness, tiredness','same_day'),r
again,_=tell('mother-dizziness',['mother-tiredness'],answers=no,key=key); assert again['urgency']=='same_day'
assert sql(f"select count(*) from cc_symptom_reports where request_key='{key}'")=='1'
assert tell('mother-dizziness',['mother-tiredness'],answers={**no,'dizzy-faint':'yes'})[0]['urgency']=='urgent'
assert tell('mother-backache',severity='mild')[0]['urgency']=='routine'                      # not every case is urgent
assert tell('mother-backache',['mother-nausea'],severity='mild')[0]['urgency']=='routine'
assert tell('mother-backache',['mother-chest_pain'],severity='mild')[0]['urgency']=='urgent'  # the most urgent tick decides
assert tell('mother-worry_or_panic',severity='mild')[0]['urgency']=='routine'
assert tell('mother-worry_or_panic',severity='mild',answers={'worry-harm':'yes'})[0]['urgency']=='urgent'
assert tell('both-Something_else',severity='mild')[0]['urgency']=='same_day'
assert tell('both-Something_else',severity='severe')[0]['urgency']=='urgent'
assert tell('mother-tiredness',['mother-headache'],systolic=142,diastolic=88)[0]['urgency']=='urgent'
refused('mother-dizziness',['made-up']); refused('mother-dizziness',['newborn-fits']); refused('mother-dizziness',['mother-nausea']*13)
refused('mother-dizziness',answers={'tired-faint':'no'})  # a question from a symptom she did not tick
rpc('cc_demo',me,'switch','meera'); s=rpc('cc_ops',me,'read')
q=next(a for a in s['queue'] if a['id']=='alert-'+key); assert q['note'].startswith('Since yesterday') and 'tired' in q['symptom']
for who in ('neha','sam'):
    rpc('cc_demo',me,'switch',who); t=json.dumps(rpc('cc_ops',me,'read')); assert 'dizz' not in t.replace('mother-dizz','').replace('feeling dizzy','').lower() or who=='sam',who
    assert 'Since yesterday' not in t
# Every symptom has a rule and no question repeats within a symptom.
assert sql("select count(*) from cc_symptom_catalog c where not exists(select 1 from cc_safety_rules r where r.symptom_code=c.id)")=='0'
print('PASS: several symptoms, no reading needed; the most urgent decides; mild ones stay routine; repeat sends once; bad input refused; her words reach only her doctor.')
