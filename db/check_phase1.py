"""Integration check against Lovable Cloud. Never prints session capabilities or credentials."""
import os,json,secrets,urllib.request,urllib.error
from pathlib import Path
url=os.environ['SUPABASE_URL'].rstrip('/')+'/rest/v1/'
key=os.environ.get('SUPABASE_PUBLISHABLE_KEY') or os.environ['SUPABASE_ANON_KEY']
headers={'apikey':key,'Content-Type':'application/json','User-Agent':'CARE-Companion-Integration-Test/1.0'}
if not key.startswith('sb_'):headers['Authorization']='Bearer '+key
expected=json.loads((Path(__file__).parent/'seed-counts.json').read_text())
def rpc(token,action='read',profile=None):
 data={'p_token':token,'p_action':action}
 if profile is not None:data['p_profile']=profile
 req=urllib.request.Request(url+'rpc/cc_demo',data=json.dumps(data).encode(),headers=headers)
 try:
  with urllib.request.urlopen(req) as r:return json.load(r)
 except urllib.error.HTTPError as e:
  if e.code == 403: print('Cloud request denied:',e.read().decode()[:300])
  raise
a=secrets.token_hex(32);b=secrets.token_hex(32)
s=rpc(a,'create');other=rpc(b,'create')
for t,n in expected.items():assert s['counts'][t]==n,(t,s['counts'][t],n)
assert s['role']=='patient' and len(s['care_steps'])==8
assert len(s['symptom_reports'])==1
assert rpc(a)['activeId']=='asha'
ravi=rpc(a,'switch','ravi');assert len(ravi['appointments'])==2 and len(ravi['care_steps'])==8
assert ravi['symptom_reports']==[] and ravi['alerts']==[]
assert rpc(b)['activeId']=='asha'
for who in ['neha','sam']:
 v=rpc(a,'switch',who);assert not v['symptom_reports'];assert all('outcome' not in row for row in v['alerts'])
admin=rpc(a,'switch','sam');assert all('before_data' not in r and 'after_data' not in r for r in admin['audit_log'])
try:rpc(a,'switch','not-a-profile');raise AssertionError('foreign persona accepted')
except urllib.error.HTTPError as e:assert e.code==400
try:rpc('0'*64);raise AssertionError('unknown capability accepted')
except urllib.error.HTTPError as e:assert e.code==400
for table in ['profiles','symptom_reports','demo_sessions','audit_log']:
 try:
  with urllib.request.urlopen(urllib.request.Request(url+'cc_'+table+'?select=*',headers=headers)) as r:
   assert json.load(r)==[]
 except urllib.error.HTTPError as e:assert e.code in (401,403)
s=rpc(a,'reset');assert s['activeId']=='asha'
for t,n in expected.items():assert s['counts'][t]==n,(t,s['counts'][t],n)
for p in ['lakshmi','farah','kavya','sunita','grace','meenakshi','ritu','anjali','ravi','meera','kiran','neha','sam','anita','asha']:
 v=rpc(a,'switch',p);assert v['activeId']==p
assert rpc(a,'switch','anjali')['care_steps']==[]
assert all(r['status']=='draft' for r in rpc(a,'switch','meenakshi')['care_plans'])
print('PASS: all 34 seed table counts; 15 personas; refresh; reset; separate visitors; invalid capability and profile rejected; private direct reads denied; coordinator/admin/caregiver note isolation; loss and draft dating plans.')
print(json.dumps(expected,indent=2))
