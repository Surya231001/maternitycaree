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
s=as_('neha'); assert len(s['day']['visits'])==8 and len(s['day']['status'])==7 and len(s['stays'])==6 and 'readings' not in s
s=as_('sam'); assert len(s['day']['visits'])==8 and 'stays' not in s and 'readings' not in s
s=as_('meera'); assert all(v['doctor_id']=='doc-meera' or v['patient_id'] in s['assigned_ids'] for v in s['day']['visits']) and 'stays' not in s
s=as_('ritu'); assert [v['id'] for v in s['day']['visits']]==['day-ritu'] and {x['kind'] for x in s['day']['status']}=={'doctor'} and {x['state'] for x in s['day']['status']}=={''}
s=as_('ravi'); assert s['day']['visits']==[] and s['day']['status']==[]
for t in ('cc_day_status','cc_day_visits','cc_stays','cc_past_pregnancies'):
    try: sql(f'set role anon; select * from public.{t}')
    except RuntimeError: pass
    else: raise AssertionError(t+' is readable')
# Mothers and family change nothing about the hospital.
for who in ('ritu','ravi'):
    as_(who); no('day_status',id='doc-meera',state='on_leave'); no('day_offer',id='day-ritu',offers=[{'doctor_id':'doc-kiran','time':'12:00'}]); no('day_settle',id='day-pooja',doctor_id='doc-kiran',time='12:00'); no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='10:00'); no('stay_save',patient_id='ritu',plan='here'); no('day_cancel',id='day-pooja',text='x')  # Pooja has no app account
# A doctor changes only their own line, and a time is needed.
as_('meera'); no('day_status',id='doc-kiran',state='on_leave'); no('day_status',id='theatre-1',state='free'); no('day_status',id='doc-meera',state='in_theatre'); no('day_status',id='doc-meera',state='closed')
no('day_offer',id='day-ritu',offers=[{'doctor_id':'doc-kiran','time':'12:00'}]); no('day_status',id='doc-meera',state='in_theatre',**{'from':'14:00'},until='11:00'); no('day_status',id='doc-meera',state='in_theatre',**{'from':'11:00'},until='14:00',theatre_id='theatre-1')  # theatre 1 is in use
S=lambda s,i:next(x for x in s['day']['status'] if x['id']==i)
s=do('day_status',id='doc-meera',state='in_theatre',**{'from':'11:00'},until='14:00',theatre_id='theatre-2')
# One operation, two lines, same times.
assert (S(s,'theatre-2')['state'],S(s,'theatre-2')['from'],S(s,'theatre-2')['until'],S(s,'theatre-2')['note'])==('in_use','11:00','14:00','Dr. Meera Iyer') and S(s,'doc-meera')['theatre_id']=='theatre-2'
as_('sam'); no('day_status',id='theatre-2',state='free')
s=do('day_status',id='doc-meera',state='available'); assert S(s,'theatre-2')['state']=='free' and S(s,'theatre-2')['note']=='' and S(s,'doc-meera')['from'] is None
as_('meera'); do('day_status',id='doc-meera',state='in_theatre',**{'from':'11:00'},until='14:00',theatre_id='theatre-2')
# The care team can't offer a busy doctor, a closed clinic, a taken time or an odd time.
as_('neha')
do('day_settle',id='day-divya',doctor_id='doc-meera',time='10:30'); do('day_settle',id='day-divya',doctor_id='doc-kiran',time='16:00')  # free before the operation starts
for d,t in (('doc-meera','13:30'),('doc-latha','11:00'),('doc-kiran','10:30'),('doc-meera','15:00'),('doc-kiran','18:00'),('doc-kiran','12:10'),('theatre-2','12:00')): no('day_offer',id='day-ritu',offers=[{'doctor_id':d,'time':t}])
no('day_settle',id='day-grace',doctor_id='doc-kiran',time='12:00')
s=do('day_offer',id='day-ritu',offers=[{'doctor_id':'doc-kiran','time':'12:00'},{'doctor_id':'doc-meera','time':'14:00'}],text='x'); assert V(s,'day-ritu')['state']=='offered'
no('day_settle',id='day-pooja',doctor_id='doc-kiran',time='12:00')  # held for Ritu
# After 30 minutes the hold ends, and a call in between doesn't stretch it. She can still choose a time that is free.
sql("update cc_day_visits set offered_at=now()-interval '31 minutes' where id='day-ritu' and offered_at is not null"); do('day_no_answer',id='day-ritu')
do('day_settle',id='day-pooja',doctor_id='doc-kiran',time='12:00'); as_('ritu'); no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='12:00')
as_('neha'); do('day_settle',id='day-pooja',doctor_id='doc-kiran',time='11:30')
# Neither time suits her: any other free time later today is hers to take, but not a taken one, a busy doctor's or an earlier one.
s=as_('ritu'); free={(x['doctor_id'],x['time']) for x in s['day']['free']}; assert ('doc-kiran','12:30') in free and ('doc-meera','14:30') in free and ('doc-meera','13:00') not in free and ('doc-kiran','16:00') not in free and all(t>'11:30' for _,t in free)
no('day_settle',id='day-ritu',doctor_id='doc-meera',time='13:00'); no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='10:00'); no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='16:00'); no('day_other_day',id='day-ritu',text=''); no('day_cancel',id='day-pooja',text='x')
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
r=rpc('cc_results',me); assert r['steps_on_time']<r['steps_due'] and r['steps_removed']==0 and 0<r['mothers_overdue']<r['mothers_planned']; print({k:r[k] for k in ('steps_due','steps_on_time','mothers_overdue','mothers_planned')}); assert r['registered']==240 and r['delivered_here']==132 and r['left_reasons']=={'visit_changed':19,'no_follow_up':18,'no_answer':15,'parents_home':12,'referred':12,'cost':10,'family':16,'distance':4,'unknown':2} and r['day_moved']>=1 and r['day_affected']>=4 and r['plans_total']==6 and r['plans_known']==4
# She asks for another day; the care team agrees day, time and doctor on a call.
as_('ritu',other); O=lambda a,**p: rpc('cc_ops',other,a,p)
s=O('day_other_day',id='day-ritu',text='with Dr. Meera Iyer'); assert V(s,'day-ritu')['state']=='other_day' and s['day']['free']==[]
s=as_('neha',other); assert V(s,'day-ritu')['see_today'] and not V(s,'day-ritu')['move_by']  # high sugar: only a doctor can move her
import datetime
n=datetime.date.fromisoformat(s['day']['date'])+datetime.timedelta(1); n+=datetime.timedelta(n.isoweekday()==7)
O('day_ask',id='day-ritu',text='She asked for another day'); as_('meera',other); O('day_decide',id='day-ritu',decision='wait',date=str(n)); as_('neha',other)
s=O('day_told',id='day-ritu',time='10:30',doctor_id='doc-meera'); assert (V(s,'day-ritu')['state'],V(s,'day-ritu')['later_on'],V(s,'day-ritu')['later_time'],V(s,'day-ritu')['doctor_id'])==('later',str(n),'10:30','doc-meera')
v=next(x for x in s['day']['visits'] if x['move_by'] and x['state']!='arrived'); s=O('day_later',id=v['id'],date=str(n),time='11:00',doctor_id='doc-meera',signs='none',text='x'); assert V(s,v['id'])['later_time']=='11:00'
rpc('cc_demo',other,'reset')
# Older actions still pass through, other visitors are untouched, reset restores.
as_('asha'); do('set_contact',value='sms')
s=as_('neha',other); assert V(s,'day-ritu')['state']=='booked' and s['day']['status'][2]['state']=='available'
rpc('cc_demo',me,'reset'); s=as_('neha'); assert V(s,'day-ritu')['state']=='booked' and next(x for x in s['stays'] if x['patient_id']=='kavya')['plan']=='not_asked'
print('PASS: role access; own line only; no busy, closed, taken or held time; she picks only what was offered; cancel; birth plans; counts only; isolation; reset.')
