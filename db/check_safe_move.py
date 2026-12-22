"""Moving a visit safely: who may move which mother, and what happens when a doctor must decide. Usage: python3 db/check_safe_move.py postgres://..."""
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
import datetime
today=datetime.date.fromisoformat(as_('neha')['day']['date']); d=lambda n:(today+datetime.timedelta(n)).isoformat()
free=lambda a,b:next(d(n) for n in range(a,b) if (today+datetime.timedelta(n)).weekday()!=6)
sunday=next(d(n) for n in range(1,8) if (today+datetime.timedelta(n)).weekday()==6)
s=as_('neha'); assert V(s,'day-pooja')['see_today']=='36 weeks or more' and V(s,'day-pooja')['move_by'] is None and V(s,'day-divya')['see_today']==''
# The coordinator can't move a mother at 36 weeks to another day, nor anyone past the limit, to today, or to a Sunday.
no('day_later',id='day-pooja',date=free(1,4)); no('day_later',id='day-grace',date=free(1,4))
for x in (d(0),d(-1),d(9),sunday): no('day_later',id='day-divya',date=x)
no('day_later',id='day-rehana',date=free(5,9))
s=do('day_later',id='day-divya',date=free(1,4)); assert V(s,'day-divya')['state']=='later'
# A risk counts at any week: Sunita is 22 weeks with a low blood count, Ritu 31 weeks with a high sugar test. The coordinator isn't told which risk.
for i in ('day-sunita','day-ritu'): assert V(s,i)['see_today']=='A risk is on her record'; no('day_later',id=i,date=free(1,2),signs='none')
# The warning signs must be asked before a call is saved.
no('day_settle',id='day-shalini',doctor_id='doc-kiran',time='15:00',signs=None); no('day_later',id='day-shalini',date=free(1,4),signs=None)
# She asks a doctor. Until a doctor answers, she can only bring her in; nobody can book around it.
no('day_ask',id='day-pooja',text=''); no('day_decide',id='day-pooja',decision='now')
do('day_ask',id='day-pooja',text='She can’t come today'); no('day_later',id='day-pooja',date=free(1,4)); no('day_settle',id='day-pooja',doctor_id='doc-kiran',time='15:00'); no('day_offer',id='day-pooja',offers=[{'doctor_id':'doc-kiran','time':'15:00'}])
as_('sam'); no('day_decide',id='day-pooja',decision='wait',date=free(1,4)); no('day_told',id='day-pooja')
s=as_('kiran'); assert 'day-pooja' in [v['id'] for v in s['day']['visits']]  # any doctor on duty can answer
no('day_decide',id='day-pooja',decision='wait'); no('day_decide',id='day-pooja',decision='wait',date=d(8)); no('day_decide',id='day-pooja',decision='wait',date=d(0)); no('day_decide',id='day-divya',decision='now')
do('day_decide',id='day-pooja',decision='wait',date=free(1,4)); no('day_decide',id='day-pooja',decision='now')
s=as_('neha'); assert V(s,'day-pooja')['state']=='can_wait' and V(s,'day-pooja')['decided_by']=='Dr. Kiran Shetty'
s=do('day_told',id='day-pooja'); assert V(s,'day-pooja')['state']=='later'; no('day_told',id='day-pooja')
# A mother who cancels because she is unwell goes to a doctor, not to a new time.
as_('ritu'); s=do('day_cancel',id='day-ritu',text='I’m not well'); assert s['day']['visits'][0]['state']=='asked' and s['day']['visits'][0]['see_today']==''
no('day_settle',id='day-ritu',doctor_id='doc-kiran',time='12:00'); no('day_decide',id='day-ritu',decision='wait',date=free(1,4))
as_('neha'); s=do('day_told',id='day-ritu'); assert V(s,'day-ritu')['state']=='coming'
s=do('day_ask',id='day-rehana',text='She has a warning sign',unwell=True); assert V(s,'day-rehana')['see_today']=='She has a warning sign'
as_('meera'); do('day_decide',id='day-rehana',decision='now'); s=as_('neha'); assert V(s,'day-rehana')['state']=='come_now'
# A visit a doctor lets wait leaves a task for that day.
do('day_ask',id='day-sunita',text='She can’t come today'); as_('meera'); do('day_decide',id='day-sunita',decision='wait',date=free(1,4)); as_('neha'); do('day_told',id='day-sunita')
assert sql("select count(*) from cc_tasks where id='later-day-sunita'")!='0'
# Today's backup: the team sees it and can change it; a mother can't.
s=as_('neha'); assert s['day']['cover']['kind']=='nurse' and s['day']['rules']=={'version':1,'status':'draft','approved_by':None,'approved_on':None,'doctor_minutes':15}
s=do('day_cover',kind='partner',text='District Hospital'); assert s['day']['cover']=={'kind':'partner','name':'District Hospital'}; no('day_cover',kind='driver',text='Raju')
s=as_('ritu'); assert s['day']['cover'] is None; no('day_cover',kind='nurse',text='Someone'); as_('neha')
# Every recorded action keeps the version of the rules in force.
assert sql("select count(*) from cc_audit_log where action like 'visit_%' and occurred_at>now()-interval '1 minute' and rule_version is distinct from 1")=='0'
# The score: per mother, no plan counts against it, a safety referral leaves the count and is shown.
r=rpc('cc_results',me); assert (r['mothers_counted'],r['mothers_current'],r['mothers_overdue'],r['mothers_no_plan'],r['mothers_behind_late'],r['exits_loss'],r['exits_referred'])==(8,6,1,1,1,1,0),r
do('stay_save',patient_id='kavya',plan='elsewhere',text='Too far'); assert rpc('cc_results',me)['mothers_counted']==8
do('stay_save',patient_id='kavya',plan='elsewhere',text='Her doctor advised a bigger hospital'); r=rpc('cc_results',me); assert (r['mothers_counted'],r['mothers_overdue'],r['exits_referred'])==(7,0,1)
# Less lateness is allowed closer to the due date, and a window closes for good.
late=lambda t,end,due='2027-06-30':int(sql(f"select cc_late_after('{t}','{end}','{due}')-date '{end}'"))
assert [late('Visit','2027-01-01'),late('Visit','2027-04-20'),late('Visit','2027-06-05'),late('Glucose test','2027-04-07'),late('Mid-pregnancy scan','2027-02-10')]==[7,3,2,0,14]
# Kavya is 37 weeks and missed her visit: she can be rebooked only for the next clinic day.
s=as_('neha'); kv=next(a for a in s['appointments'] if a['id']=='kavya-visit'); by=datetime.date.fromisoformat(kv['book_by']); assert 0<(by-datetime.date.fromisoformat(s['today'])).days<=2
import uuid; bk=lambda day:dict(id='kavya-visit',date=day,time='10:00',text='Antenatal clinic',request_key=str(uuid.uuid4()))
no('visit_rebook',**bk((by+datetime.timedelta(1 if by.weekday()!=5 else 2)).isoformat())); do('visit_rebook',**bk(by.isoformat()))
rpc('cc_demo',me,'reset'); s=as_('neha'); assert V(s,'day-pooja')['state']=='booked' and V(s,'day-ritu')['state']=='booked'
print('PASS: only a doctor moves a mother who must be seen; unwell goes to a doctor; nobody books around the doctor; per-mother score; shrinking limits; reset.')
