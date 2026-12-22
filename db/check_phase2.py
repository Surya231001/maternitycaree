"""Phase 2 integration check against Lovable Cloud. Never prints session capabilities or credentials."""
import os,json,secrets,uuid,datetime,urllib.request,urllib.error
url=os.environ['SUPABASE_URL'].rstrip('/')+'/rest/v1/'
key=os.environ.get('SUPABASE_PUBLISHABLE_KEY') or os.environ['SUPABASE_ANON_KEY']
headers={'apikey':key,'Content-Type':'application/json','User-Agent':'CARE-Companion-Integration-Test/1.0'}
if not key.startswith('sb_'):headers['Authorization']='Bearer '+key
def call(fn,data):
 with urllib.request.urlopen(urllib.request.Request(url+'rpc/'+fn,data=json.dumps(data).encode(),headers=headers)) as r:return json.load(r)
def demo(t,action='read',profile=None):
 d={'p_token':t,'p_action':action}
 if profile:d['p_profile']=profile
 return call('cc_demo',d)
def care(t,action='read',payload=None):return call('cc_care',{'p_token':t,'p_action':action,'p_payload':payload or {}})
def refused(t,action,payload):
 try:care(t,action,payload)
 except urllib.error.HTTPError as e:assert e.code==400,e.code;return True
 raise AssertionError(('accepted',action,payload))
a=secrets.token_hex(32);b=secrets.token_hex(32);demo(a,'create');demo(b,'create')
s=care(a);today=datetime.date.fromisoformat(s['today'])
def weekday(n):
 d=today+datetime.timedelta(days=n)
 return (d if d.isoweekday()!=7 else d+datetime.timedelta(days=1)).isoformat()
sunday=(today+datetime.timedelta(days=(7-today.isoweekday()) or 7)).isoformat()
# Asha: care team, warning signs, own report with its reply, exact template text.
assert [m['name'] for m in s['care_team']]==['Dr. Meera Iyer','Dr. Kiran Shetty','Neha Kulkarni']
assert [w['id'] for w in s['warning_signs']]==['article-3']
assert s['my_reports'][0]['status']=='answered' and s['my_reports'][0]['reply'].startswith('Discuss at your next visit')
assert s['templates']['requested']=={'title':'Request received.','body':'This visit isn’t booked yet.'}
assert s['care_links'][0]['caregiver_name']=='Ravi Rao' and s['saved_questions']==[]
# Seeded clock times stay exact: 10:30 IST is 05:00 UTC.
assert [v['confirmed_for'][11:16] for v in s['appointments'] if v['id']=='asha-visit']==['05:00']
# Visit request: one record for a double tap, status requested, never confirmed.
k=str(uuid.uuid4());p={'request_key':k,'type':'routine visit','date':weekday(9)}
s=care(a,'request_visit',p);s=care(a,'request_visit',p)
mine=[v for v in s['appointments'] if v['request_key']==k]
assert len(mine)==1 and mine[0]['status']=='requested' and mine[0]['confirmed_for'] is None and len(s['appointments'])==3
refused(a,'request_visit',{'request_key':str(uuid.uuid4()),'type':'routine visit','date':today.isoformat()})
refused(a,'request_visit',{'request_key':str(uuid.uuid4()),'type':'routine visit','date':sunday})
refused(a,'request_visit',{'request_key':str(uuid.uuid4()),'type':'surgery','date':weekday(9)})
refused(a,'request_visit',{'request_key':str(uuid.uuid4()),'type':'follow-up','date':weekday(9),'child_id':'nair'})
# The coordinator sees the new request; the other visitor does not.
assert any(v['request_key']==k for v in demo(a,'switch','neha')['appointments'])
assert not any(v['request_key']==k for v in care(b)['appointments'])
# Staff and caregivers cannot use patient actions.
refused(a,'save_question',{'request_key':str(uuid.uuid4()),'question':'x'})
demo(a,'switch','ravi');refused(a,'set_sharing',{'grantee_id':'ravi','category':'visits','granted':True})
r=care(a);assert len(r['appointments'])==3 and len(r['care_steps'])==8 and [w['id'] for w in r['warning_signs']]==['article-3']
assert r['symptom_reports']==[] and 'my_reports' not in r and 'saved_questions' not in r and 'care_team' not in r
# Withdrawing works at once, category by category.
demo(a,'switch','asha')
refused(a,'set_sharing',{'grantee_id':'ravi','category':'symptom_reports','granted':True})
refused(a,'set_sharing',{'grantee_id':'meera','category':'visits','granted':True})
s=care(a,'set_sharing',{'grantee_id':'ravi','category':'visits','granted':False})
c=[x for x in s['consents'] if x['category']=='visits'][0];assert c['status']=='withdrawn' and c['version']==2 and c['withdrawn_at']
demo(a,'switch','ravi');r=care(a);assert r['appointments']==[] and len(r['care_steps'])==8 and r['warning_signs']
demo(a,'switch','asha');care(a,'set_sharing',{'grantee_id':'ravi','category':'care_plan','granted':False});care(a,'set_sharing',{'grantee_id':'ravi','category':'warning_signs','granted':False})
demo(a,'switch','ravi');r=care(a);assert r['appointments']==[] and r['care_steps']==[] and r['care_plans']==[] and r['warning_signs']==[]
demo(a,'switch','asha');s=care(a,'set_sharing',{'grantee_id':'ravi','category':'visits','granted':True})
c=[x for x in s['consents'] if x['category']=='visits'][0];assert c['status']=='granted' and c['version']==3
demo(a,'switch','ravi');assert len(care(a)['appointments'])==3
assert [x['status'] for x in care(b)['consents'] if x['category']=='visits']==['granted']  # other visitor untouched
# Question, cancel and contact preference.
demo(a,'switch','asha');qk=str(uuid.uuid4())
care(a,'save_question',{'request_key':qk,'question':'  What should I bring?  '});s=care(a,'save_question',{'request_key':qk,'question':'What should I bring?'})
assert [q['question'] for q in s['saved_questions']]==['What should I bring?'] and s['saved_questions'][0]['status']=='saved'
refused(a,'save_question',{'request_key':str(uuid.uuid4()),'question':'x'*501})
s=care(a,'cancel_visit',{'id':'visit-'+k});assert [v['status'] for v in s['appointments'] if v['request_key']==k]==['cancelled']
refused(a,'cancel_visit',{'id':'asha-visit'});refused(a,'cancel_visit',{'id':'ritu-visit'})
s=care(a,'set_contact',{'value':'sms'});assert [p['contact_preference'] for p in s['profiles'] if p['id']=='asha']==['sms']
refused(a,'set_contact',{'value':'pigeon'})
# Every change is in the audit trail, without the question's words or payloads for the admin.
log=demo(a,'switch','sam')['audit_log'];acts=[x['action'] for x in log]
for act,n in [('visit_requested',1),('visit_request_cancelled',1),('consent_withdrawn',3),('consent_granted',1),('question_saved',1),('contact_preference_changed',1)]:assert acts.count(act)==n,(act,acts.count(act))
assert 'What should I bring' not in json.dumps(log)
# Draft plan stays with the clinicians; loss stops routine content and requests.
demo(a,'switch','meenakshi');m=care(a);assert m['care_plans']==[] and m['care_steps']==[] and len(m['appointments'])==1
assert len(demo(a,'switch','meera')['care_plans'])==11
demo(a,'switch','anjali');j=care(a);assert j['care_steps']==[] and j['warning_signs']==[]
refused(a,'request_visit',{'request_key':str(uuid.uuid4()),'type':'routine visit','date':weekday(9)})
demo(a,'switch','lakshmi');l=care(a);assert [w['id'] for w in l['warning_signs']]==['article-11','article-7'] and len(l['care_plans'])==2
s=care(a,'request_visit',{'request_key':str(uuid.uuid4()),'type':'follow-up','date':weekday(5),'child_id':'nair'});assert len(s['appointments'])==3
# Reset restores the starting records.
demo(a,'reset');s=care(a);assert len(s['appointments'])==2 and s['saved_questions']==[] and all(c['version']==1 for c in s['consents'])
assert [p['contact_preference'] for p in s['profiles'] if p['id']=='asha']==['app']
refused('0'*64,'read',{})
print('PASS: care team, warning signs and report reply; visit request idempotent and never confirmed; date, type and child checks; cross-role visibility; visitor isolation; patient-only writes; consent withdraw and re-grant with versions; question, cancel, contact; audit without question text; draft plan hidden from patient; loss pause; reset.')
