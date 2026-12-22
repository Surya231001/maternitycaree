"""Health record, follow-up questions and plan changes, against a Supabase API. Prints no capabilities."""
import os,json,secrets,uuid,urllib.request,urllib.error,datetime
url=os.environ['SUPABASE_URL'].rstrip('/')+'/rest/v1/'
key=os.environ.get('SUPABASE_PUBLISHABLE_KEY') or os.environ['SUPABASE_ANON_KEY']
H={'apikey':key,'Content-Type':'application/json','User-Agent':'CARE-Companion-Integration-Test/1.0'}
if not key.startswith('sb_'):H['Authorization']='Bearer '+key
def rpc(fn,**d):
 with urllib.request.urlopen(urllib.request.Request(url+'rpc/'+fn,data=json.dumps(d).encode(),headers=H)) as r:return json.load(r)
def do(t,action='read',**p):return rpc('cc_health',p_token=t,p_action=action,p_payload=p)
def as_(t,who):rpc('cc_demo',p_token=t,p_action='switch',p_profile=who);return do(t)
def refused(t,action,**p):
 try:do(t,action,**p)
 except urllib.error.HTTPError as e:assert e.code==400,e.code;return
 raise AssertionError(f'{action} {p} was accepted')
k=lambda:str(uuid.uuid4());now=lambda:datetime.datetime.now(datetime.timezone.utc).isoformat()
t=secrets.token_hex(32);other=secrets.token_hex(32)
for x in (t,other):rpc('cc_demo',p_token=x,p_action='create')
HEALTH=('readings','health_facts','plan_changes','checks','patient_questions')
# Who sees what.
s=as_(t,'farah');assert len(s['readings'])==13 and {r['patient_id'] for r in s['readings']}=={'farah'} and s['health_facts'][0]['blood_group']=='O+'
assert 'checks' not in s and s['plan_changes']==[]
for who in ('ravi','neha','sam'):assert not any(h in as_(t,who) for h in HEALTH),who
for table in ('readings','health_facts','symptom_checks','plan_changes','reading_rules','symptom_questions'):
 try:
  with urllib.request.urlopen(urllib.request.Request(url+'cc_'+table+'?select=*',headers=H)) as r:assert json.load(r)==[]
 except urllib.error.HTTPError as e:assert e.code in(401,403)
# Answers and readings raise urgency and never lower it.
def report(symptom,sev,answers=None,**bp):
 i=k();p=dict(request_key=i,symptom=symptom,severity=sev,started_at=now(),answers=answers or {},**bp)
 r=do(t,'report_check',**p);assert len(do(t,'report_check',**p)['my_reports'])==len(r['my_reports'])
 return next(x for x in r['my_reports'] if x['id']=='report-'+i)['urgency']
as_(t,'asha')
base=report('mother-heartburn','mild');assert base=='routine',base
assert report('mother-heartburn','mild',{'heartburn-ribs':'yes'})=='urgent'
assert report('mother-heartburn','mild',{'heartburn-ribs':'unsure'})=='same_day'
assert report('mother-heartburn','mild',{'heartburn-ribs':'no'},systolic=118,diastolic=74)=='routine'
assert report('mother-heartburn','mild',{},systolic=144,diastolic=88)=='same_day'
assert report('mother-headache','mild',{},systolic=141,diastolic=84)=='urgent'
assert report('mother-heartburn','mild',{},systolic=150,diastolic=112)=='urgent'
assert report('mother-chest_pain','mild',{})=='urgent'
# An urgent report is sent first; its answers follow once under the same key.
i=k();p=dict(request_key=i,symptom='mother-headache',severity='severe',started_at=now());do(t,'report_check',answers={},**p)
do(t,'report_check',answers={'headache-vision':'yes'},systolic=150,diastolic=95,**p);do(t,'report_check',answers={'headache-vision':'no'},**p)
as_(t,'meera');c=next(x for x in do(t)['checks'] if x['alert_id']=='alert-'+i);assert c['answers']=={'headache-vision':'yes'} and c['reasons']==['Vision changes','Blood pressure 150/95'];as_(t,'asha')
refused(t,'report_check',request_key=k(),symptom='mother-heartburn',severity='mild',started_at=now(),answers={'headache-vision':'yes'})
refused(t,'report_check',request_key=k(),symptom='mother-heartburn',severity='mild',started_at=now(),answers={},systolic=80,diastolic=120)
# Home readings: only blood pressure and weight, own record only, one open report per level.
n=len(do(t)['my_reports'])
s=do(t,'add_reading',request_key=k(),kind='blood_pressure',systolic=120,diastolic=78,taken_at=now());assert len(s['my_reports'])==n
s=do(t,'add_reading',request_key=k(),kind='blood_pressure',systolic=139,diastolic=89,taken_at=now());assert len(s['my_reports'])==n
s=do(t,'add_reading',request_key=k(),kind='blood_pressure',systolic=140,diastolic=80,taken_at=now());assert len(s['my_reports'])==n+1 and s['my_reports'][0]['urgency']=='same_day'
s=do(t,'add_reading',request_key=k(),kind='blood_pressure',systolic=145,diastolic=85,taken_at=now());assert len(s['my_reports'])==n+1
s=do(t,'add_reading',request_key=k(),kind='blood_pressure',systolic=165,diastolic=85,taken_at=now());assert len(s['my_reports'])==n+2 and s['my_reports'][0]['urgency']=='urgent'
s=do(t,'add_reading',request_key=k(),kind='weight',value=61,taken_at=now(),patient_id='farah');assert all(r['patient_id']=='asha' for r in s['readings'])
refused(t,'add_reading',request_key=k(),kind='haemoglobin',value=11,taken_at=now())
do(t,'save_question',request_key=k(),question='Can I travel by train?')
for a,p in(('propose_change',dict(request_key=k(),patient_id='farah',risk_code='high_bp')),('decide_change',dict(id='x',approve=True)),('answer_question',dict(id='x',text='Yes'))):refused(t,a,**p)
# Clinician: evidence, question answers, proposal, and a second clinician's approval.
s=as_(t,'meera');c=next(x for x in s['checks'] if x['alert_id']=='alert-farah');assert 'Blood pressure 156/102' in c['reasons'] and c['reading_id']=='reading-farah-home'
q=next(x for x in s['patient_questions'] if x['question'].startswith('Can I travel'))
s=do(t,'answer_question',id=q['id'],text='Bring this up at your visit.');refused(t,'answer_question',id=q['id'],text='Again')
i=k();s=do(t,'propose_change',request_key=i,patient_id='farah',risk_code='high_bp',text='Two high signs');cid='change-'+i
assert not any(x['title'].startswith('Baby growth scan') for x in s['care_steps'])
refused(t,'decide_change',id=cid,approve=True);refused(t,'propose_change',request_key=k(),patient_id='farah',risk_code='high_bp')
refused(t,'propose_change',request_key=k(),patient_id='lakshmi',risk_code='high_bp')
assert as_(t,'farah')['plan_changes']==[]
as_(t,'kiran');s=do(t,'decide_change',id=cid,approve=True);refused(t,'decide_change',id=cid,approve=True)
s=as_(t,'farah');assert [x['label'] for x in s['plan_changes']]==['High blood pressure'] and 'note' not in s['plan_changes'][0]
new=[x for x in s['care_steps'] if x['id'].startswith('step-change')];assert len(new)==5
s=as_(t,'neha');task=next(x for x in s['tasks'] if x['id']=='book-'+cid);assert task['title']=='Book Farah’s extra checks'
assert as_(t,'asha')['saved_questions'][0]['answer']=='Bring this up at your visit.'
as_(t,'meera');s=do(t,'add_reading',request_key=k(),kind='haemoglobin',value=6.4,taken_at=now(),patient_id='ritu');assert any(r['value']==6.4 for r in s['readings'])
i=k();do(t,'propose_change',request_key=i,patient_id='ritu',risk_code='gdm');as_(t,'kiran');refused(t,'decide_change',id='change-'+i,approve=False);do(t,'decide_change',id='change-'+i,approve=False,text='Repeat first')
as_(t,'meera');do(t,'propose_change',request_key=k(),patient_id='ritu',risk_code='gdm')
# Other visitors are untouched, and reset restores everything.
assert as_(other,'farah')['plan_changes']==[] and len(do(other)['readings'])==13
rpc('cc_demo',p_token=t,p_action='reset');s=as_(t,'farah');assert len(s['readings'])==13 and s['plan_changes']==[] and len([x for x in s['care_steps'] if 'change' in x['id']])==0
print('PASS: role access; answers and readings only raise urgency; thresholds; one report per level; double taps; second-clinician approval; adaptive steps; coordinator privacy; questions answered; visitor isolation; reset.')
