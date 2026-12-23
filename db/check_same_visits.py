"""Every person who may see a visit sees the same time, doctor and state. Usage: python3 db/check_same_visits.py postgres://..."""
import json,secrets,subprocess,sys,uuid
DB=sys.argv[1]
def sql(q):
    r=subprocess.run(['psql',DB,'-AtX','-v','ON_ERROR_STOP=1','-c',q],capture_output=True,text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return r.stdout.strip()
def rpc(name,*args):
    vals=','.join("'"+(json.dumps(a) if isinstance(a,dict) else a).replace("'","''")+"'"+('::jsonb' if isinstance(a,dict) else '') for a in args)
    out=sql(f"set role anon; select public.{name}({vals})").split('\n')[-1]
    return json.loads(out) if out.startswith('{') else out
me=secrets.token_hex(32); rpc('cc_demo',me,'create'); rpc('cc_story',me)
def as_(who): rpc('cc_demo',me,'switch',who); return rpc('cc_ops',me,'read')
mothers=['ritu','sunita','grace','meenakshi','asha','farah','kavya','lakshmi']
def same(step):
    views={w:as_(w) for w in ('neha','sam','meera','kiran')}
    board={v['id']:v for v in views['neha']['day']['visits']}
    assert {v['id'] for v in views['sam']['day']['visits']}==set(board),step
    for who,s in views.items():
        for v in s['day']['visits']:
            for k in ('time','doctor_id','state','later_on','later_time'): assert v[k]==board[v['id']][k],(step,who,v['id'],k)
    for m in mothers:
        hers=as_(m); mine=[v for v in board.values() if v['patient_id']==m]
        assert [(v['id'],v['time'],v['doctor_id'],v['state']) for v in hers['day']['visits']]==[(v['id'],v['time'],v['doctor_id'],v['state']) for v in mine],(step,m)
        # Her own doctors see today's visit, whoever it is with.
        for d in ('meera','kiran'): assert {v['id'] for v in mine}<={v['id'] for v in views[d]['day']['visits']},(step,d,m)
        # The longer list is the same for her, the care team and her doctors.
        pick=lambda s:sorted((a['id'],a['status'],a['confirmed_for'] or '',a['type']) for a in s['appointments'] if a['patient_id']==m)
        assert pick(hers)==pick(views['neha'])==pick(views['meera'])==pick(views['kiran']),(step,m)
        # A booking for today is always on the board.
        day=views['neha']['day']['date']
        for a in hers['appointments']:
            if a['status']=='confirmed' and not a.get('child_id') and sql(f"select ('{a['confirmed_for']}'::timestamptz at time zone 'Asia/Kolkata')::date")==day: assert mine,(step,m,a['id'])
    n=views['sam']['day']['numbers'][0]; assert n['visits']==len(board),(step,n)
    return board
b=same('start'); assert len(b)==8 and b['day-ritu']['time']=='11:30' and b['visit-meenakshi-scan']['state']=='arrived'
as_('sam'); rpc('cc_ops',me,'day_status',{'id':'doc-meera','state':'in_theatre','from':'11:00','until':'14:00','theatre_id':'theatre-2'}); same('theatre')
as_('neha'); rpc('cc_ops',me,'day_offer',{'id':'day-ritu','offers':[{'doctor_id':'doc-kiran','time':'12:00'},{'doctor_id':'doc-meera','time':'14:00'}]}); assert same('offered')['day-ritu']['state']=='offered'
as_('ritu'); rpc('cc_ops',me,'day_settle',{'id':'day-ritu','doctor_id':'doc-kiran','time':'12:00'}); x=same('chosen')['day-ritu']; assert (x['time'],x['doctor_id'])==('12:00','doc-kiran')
# The care team books Asha for today: she appears on the board at once, for everyone.
s=as_('neha'); day=s['day']['date']
rpc('cc_ops',me,'visit_confirm',{'id':'asha-follow','date':day,'time':'15:30','text':'Dr. Kiran Shetty, Check-up room 1','doctor_id':'doc-kiran'})
x=same('booked today')['visit-asha-follow']; assert (x['time'],x['doctor_id'],x['state'])==('15:30','doc-kiran','booked'),x
as_('asha'); rpc('cc_ops',me,'day_cancel',{'id':'visit-asha-follow','text':'I can’t get there'}); assert same('cancelled')['visit-asha-follow']['state']=='cancelled'
s=as_('ritu'); t=s['day']['slots'][0]; rpc('cc_ops',me,'book_visit',{'request_key':str(uuid.uuid4()),'doctor_id':t['doctor_id'],'date':t['date'],'time':t['times'][0],'type':'routine visit'}); same('next visit')
print('PASS: at every step the mother, both doctors, the care coordinator and the floor manager see the same visits; a booking for today is always on the board; the count matches.')
