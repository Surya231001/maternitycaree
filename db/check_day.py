"""The hospital's day: who can see and change what, and that no visit is double-booked. Usage: python3 db/check_day.py postgres://..."""
import json,secrets,subprocess,sys
DB=sys.argv[1]
def sql(q):
    r=subprocess.run(['psql',DB,'-AtX','-v','ON_ERROR_STOP=1','-c',q],capture_output=True,text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return r.stdout.strip()
def rpc(name,*args):
    vals=','.join("'"+(json.dumps(a) if isinstance(a,dict) else a).replace("'","''")+"'"+('::jsonb' if isinstance(a,dict) else '') for a in args)
    return json.loads(sql(f"set role anon; select public.{name}({vals})").split('\n')[-1])
me,other=secrets.token_hex(32),secrets.token_hex(32)
for t in (me,other): rpc('cc_demo',t,'create')
def as_(who,t=me): rpc('cc_demo',t,'switch',who); return rpc('cc_ops',t,'read')
def do(a,**p):
    if a in ('day_settle','day_later') and p.get('id')!='day-ritu': p.setdefault('signs','none')
    return rpc('cc_ops',me,a,p)
def no(a,**p):
    try: do(a,**p)
    except RuntimeError: return
    raise AssertionError(f'{a} {p} was accepted')
V=lambda s,i:next(v for v in s['day']['visits'] if v['id']==i)
# Who sees what.
s=as_('neha'); assert len(s['day']['visits'])==7 and len(s['day']['status'])==7 and len(s['stays'])==6 and 'readings' not in s
s=as_('sam'); assert len(s['day']['visits'])==7 and 'stays' not in s and 'readings' not in s
s=as_('meera'); assert {v['doctor_id'] for v in s['day']['visits']}=={'doc-meera'} and 'stays' not in s
s=as_('ritu'); assert [v['id'] for v in s['day']['visits']]==['day-ritu'] and {x['kind'] for x in s['day']['status']}=={'doctor'} and {x['state'] for x in s['day']['status']}=={''}
s=as_('ravi'); assert s['day']['visits']==[] and s['day']['status']==[]
for t in ('cc_day_status','cc_day_visits','cc_stays','cc_past_pregnancies'):
    try: sql(f'set role anon; select * from public.{t}')
    except RuntimeError: pass
    else: raise AssertionError(t+' is readable')
# Mothers and family change nothing about the hospital.
for who in ('ritu','ravi'):
    as_(who); no('day_status',id='doc-meera',state='on_leave'); no('day_offer',id='day-ritu',offers=[{'doctor_id':'doc-kiran','time':'12:00'}]); no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='12:00'); no('stay_save',patient_id='ritu',plan='here'); no('day_cancel',id='day-pooja',text='x')  # Pooja has no app account
# A doctor changes only their own line, and a time is needed.
as_('meera'); no('day_status',id='doc-kiran',state='on_leave'); no('day_status',id='theatre-1',state='free'); no('day_status',id='doc-meera',state='in_theatre'); no('day_status',id='doc-meera',state='closed')
no('day_offer',id='day-ritu',offers=[{'doctor_id':'doc-kiran','time':'12:00'}]); do('day_status',id='doc-meera',state='in_theatre',until='14:00')
# The care team can't offer a busy doctor, a closed clinic, a taken time or an odd time.
as_('neha')
for d,t in (('doc-meera','13:30'),('doc-latha','11:00'),('doc-kiran','10:30'),('doc-meera','15:00'),('doc-kiran','18:00'),('doc-kiran','12:10'),('theatre-2','12:00')): no('day_offer',id='day-ritu',offers=[{'doctor_id':d,'time':t}])
no('day_settle',id='day-grace',doctor_id='doc-kiran',time='12:00')
s=do('day_offer',id='day-ritu',offers=[{'doctor_id':'doc-kiran','time':'12:00'},{'doctor_id':'doc-meera','time':'14:00'}],text='x'); assert V(s,'day-ritu')['state']=='offered'
no('day_settle',id='day-pooja',doctor_id='doc-kiran',time='12:00')  # held for Ritu
# After 30 minutes the hold ends, and a call in between doesn't stretch it. She can still choose a time that is free.
sql("update cc_day_visits set offered_at=now()-interval '31 minutes' where id='day-ritu' and offered_at is not null"); do('day_no_answer',id='day-ritu')
do('day_settle',id='day-pooja',doctor_id='doc-kiran',time='12:00'); as_('ritu'); no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='12:00')
as_('neha'); do('day_settle',id='day-pooja',doctor_id='doc-kiran',time='11:30')
# She can choose only what she was offered.
as_('ritu'); no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='12:30'); no('day_cancel',id='day-pooja',text='x')
s=do('day_settle',id='day-ritu',doctor_id='doc-meera',time='14:00'); assert V(s,'day-ritu')['state']=='moved' and V(s,'day-ritu')['time']=='14:00'
as_('neha'); s=do('day_settle',id='day-pooja',doctor_id='doc-kiran',time='12:00'); assert V(s,'day-pooja')['time']=='12:00'  # released
no('day_settle',id='day-rehana',doctor_id='doc-kiran',time='12:00')
# A call nobody answers is kept, and only the care team can record it.
s=do('day_no_answer',id='day-rehana'); s=do('day_no_answer',id='day-rehana'); assert V(s,'day-rehana')['calls']==2 and V(s,'day-rehana')['state']=='booked'
no('day_no_answer',id='day-grace')
as_('sam'); no('day_no_answer',id='day-rehana')
# A mother cancels; the care team sees it.
as_('ritu'); no('day_cancel',id='day-ritu',text=''); do('day_cancel',id='day-ritu',text='I can’t get there'); s=as_('neha'); assert V(s,'day-ritu')['state']=='cancelled'
no('stay_save',patient_id='ritu',plan='not_asked'); s=do('stay_save',patient_id='kavya',plan='elsewhere',text='Too far'); assert next(x for x in s['stays'] if x['patient_id']=='kavya')['plan']=='elsewhere'
k=lambda s:next(x for x in s['stays'] if x['patient_id']=='kavya')
assert k(s)['estimate_given'] is False and k(s)['after_birth']=='not_asked'
s=do('stay_save',patient_id='kavya',plan='here',estimate_given=True,after_birth='here'); assert k(s)['estimate_given'] is True and k(s)['after_birth']=='here'
s=do('stay_save',patient_id='kavya',plan='elsewhere',text='Too far'); assert k(s)['estimate_given'] is True
no('stay_save',patient_id='kavya',plan='here',after_birth='maybe')
assert next(x for x in s['stays'] if x['patient_id']=='asha')['estimate_given'] is True
# Results: counts only.
r=rpc('cc_results',me); assert r['steps_on_time']<r['steps_due'] and r['steps_removed']==0 and 0<r['mothers_overdue']<r['mothers_planned']; print({k:r[k] for k in ('steps_due','steps_on_time','mothers_overdue','mothers_planned')}); assert r['registered']==240 and r['delivered_here']==132 and r['left_reasons']=={'visit_changed':19,'no_follow_up':18,'no_answer':15,'parents_home':20,'referred':12,'cost':10,'family':6,'distance':4,'unknown':4} and r['day_moved']==1 and r['day_affected']==5 and r['plans_total']==6 and r['plans_known']==4
# Older actions still pass through, other visitors are untouched, reset restores.
as_('asha'); do('set_contact',value='sms')
s=as_('neha',other); assert V(s,'day-ritu')['state']=='booked' and s['day']['status'][2]['state']=='available'
rpc('cc_demo',me,'reset'); s=as_('neha'); assert V(s,'day-ritu')['state']=='booked' and next(x for x in s['stays'] if x['patient_id']=='kavya')['plan']=='not_asked'
print('PASS: role access; own line only; no busy, closed, taken or held time; she picks only what was offered; cancel; birth plans; counts only; isolation; reset.')
