"""A mother books, changes and cancels her own visits: only free times, only her own, never later than the rule. Usage: python3 db/check_booking.py postgres://..."""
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
def no(a,**p):
    try: do(a,**p)
    except RuntimeError: return
    raise AssertionError(f'{a} {p} was accepted')
k=lambda: str(uuid.uuid4())
def slots(s,last=None,first=False):
    out=[dict(doctor_id=x['doctor_id'],date=x['date'],time=t) for x in s['day']['slots'] for t in x['times'] if not last or x['date']<=last]
    assert out; return out
s=as_('neha'); assert s['day']['slots']==[]
no('book_visit',request_key=k(),type='routine visit',doctor_id='doc-meera',date='2030-01-01',time='10:00')
# Asha: books an extra visit. She had asked for a follow-up, so that request becomes the booking.
s=as_('asha'); asked=next(v for v in s['appointments'] if v['status']=='requested'); a=slots(s,asked['change_by'])[0]; key=k()
s=do('book_visit',request_key=key,type='routine visit',**a); v=next(x for x in s['appointments'] if x['id']==asked['id'])
assert v['status']=='confirmed' and v['doctor_id']==a['doctor_id'] and v['handled_by']=='asha' and 'Dr.' in v['location']
n=len(s['appointments']); assert a not in slots(s)   # the time is gone
no('book_visit',request_key=k(),type='routine visit',**a)
b=slots(s)[1]; key=k(); s=do('book_visit',request_key=key,type='routine visit',**b); assert len(s['appointments'])==n+1
s=do('book_visit',request_key=key,type='routine visit',**slots(s)[2]); assert len(s['appointments'])==n+1  # double tap
new='visit-'+key; c=slots(s)[0]; s=do('change_visit',id=new,**c); assert b in slots(s)  # the old time is free again
no('change_visit',id='kavya-visit',**slots(s)[0]); no('change_visit',id=new,doctor_id='doc-meera',date=c['date'],time='03:00'); no('book_visit',request_key='x',type='routine visit',**slots(s)[0])
no('drop_visit',id=new,text=''); s=do('drop_visit',id=new,text='I feel well'); assert next(x for x in s['appointments'] if x['id']==new)['status']=='cancelled'
# High risk: she can't push a visit past the day the rule allows.
s=as_('ritu'); v=next(x for x in s['appointments'] if x['status']=='requested'); late=[x for x in slots(s) if x['date']>v['change_by']]; assert late; no('change_visit',id=v['id'],**late[0]); no('book_visit',request_key=k(),type='routine visit',**late[0])
s=do('book_visit',request_key=k(),type='routine visit',**slots(s,v['change_by'])[0])
# The care team sees both, and holds times too.
s=as_('neha'); assert {x['patient_id'] for x in s['appointments'] if x['handled_by']==x['patient_id']}>={'asha','ritu'}; assert any('cancelled her' in t['title'] for t in s['tasks'])
kv=next(x for x in s['appointments'] if x['id']=='kavya-visit'); taken=next(x for x in s['appointments'] if x['handled_by']=='ritu')
rk=k(); free=as_('kavya')['day']['slots']; f=next(x for x in free if x['date']==kv['book_by'] and x['doctor_id']=='doc-kiran'); as_('neha')
do('visit_rebook',id='kavya-visit',date=f['date'],time=f['times'][0],text='Dr. Kiran Shetty, room 1',doctor_id='doc-kiran',request_key=rk)
s=as_('asha'); assert not any(x['doctor_id']=='doc-kiran' and x['date']==f['date'] and f['times'][0] in x['times'] for x in s['day']['slots'])
as_('anjali'); no('book_visit',request_key=k(),type='routine visit',**slots(s)[0]); as_('ravi'); no('book_visit',request_key=k(),type='routine visit',**slots(s)[0])
for t in ('cc_doctor_hours',):
    try: sql(f'set role anon; select * from public.{t}')
    except RuntimeError: pass
    else: raise AssertionError(t)
try: sql("set role anon; select * from public.cc_free_slots('00000000-0000-0000-0000-000000000001')")
except RuntimeError: pass
else: raise AssertionError('slots readable')
print('PASS: only free times; one record per tap; old time freed; own visits only; never past the safe day; care team sees it; loss and family blocked.')
