"""Importing today's visit sheet: only the care coordinator, one visit per mother today, safe to send twice. Usage: python3 db/check_import.py postgres://..."""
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
sid=sql(f"select sandbox_id from public.cc_demo_sessions where token_hash=encode(extensions.digest('{me}','sha256'),'hex')")
def as_(who): rpc('cc_demo',me,'switch',who); return rpc('cc_ops',me,'read')
def do(a,**p): return rpc('cc_ops',me,a,p)
def no(a,**p):
    try: do(a,**p)
    except RuntimeError: return
    raise AssertionError(f'{a} was accepted')
batch=str(uuid.uuid4())
def row(line,time,name,phone,kind,doc,**more): return {'key':f'{batch}:{line}','time':time,'name':name,'phone':phone,'kind':kind,'doctor_id':doc,**more}
V=lambda s:{v['id']:v for v in s['day']['visits']}
G=lambda out:{r['key'].split(':')[1]:r for r in out['import']['rows']}
# Ritu has a phone on her record. Her phone with another name is not enough: Neha picks.
sql(f"update public.cc_profiles set phone='+91 90000 00002' where sandbox_id='{sid}' and id='ritu'")
sheet=[row(2,'13:00','Kamala Shetty','90000 00004','30-week visit','doc-kiran'),
       row(3,'11:30','R. Sharma','090000-00002','Follow-up visit','doc-meera'),
       row(4,'13:30','Pooja Hegde','','36-week visit','doc-meera'),
       row(5,'12:30','Bhavna Joshi','90000 00005','Routine visit','doc-meera'),
       row(6,'14:00','Nirmala Gowda','90000 00006','Routine visit','doc-latha'),
       row(7,'08:30','Usha Kamat','90000 00007','Routine visit','doc-meera'),
       row(8,'10:00','Asha Kale','90000 00008','Routine visit','doc-nobody'),
       row(9,'15:30','Grace D’Souza','','Postnatal check','doc-kiran')]

# Only the care coordinator imports.
for who in ('ritu','ravi','meera','sam'):
    as_(who); no('day_import_check',rows=sheet); no('day_import',rows=sheet)
s=as_('neha'); before=V(s); assert len(before)==8
g=G(do('day_import_check',rows=sheet))
assert g['2']['group']=='new' and g['2'].get('patient_id') is None, g['2']
assert g['3']['group']=='pick' and [(c['who'],c['why']) for c in g['3']['candidates']]==[('p:ritu','phone')], g['3']   # same phone, another name
assert g['3']['candidates'][0]['name']=='Ritu Sharma' and g['3']['candidates'][0]['place']['group']=='same', g['3']   # her pick would be on the board already
assert g['3']['if_new']['group']=='cannot' and g['3']['if_new']['reason']=='That time is taken', g['3']                # 11:30 is Ritu's
assert g['4']['group']=='different' and g['4']['visit']=={'id':'day-pooja','doctor_id':'doc-meera','time':'12:00'} and not g['4'].get('locked'), g['4']  # by name
assert g['5']['group']=='cannot' and g['5']['reason']=='That time is taken', g['5']  # Rehana is at 12:30
assert g['6']['group']=='new', g['6']                                                 # Dr. Latha is on leave: still added
assert g['7']['group']=='cannot' and g['7']['reason']=='Time must be between 9:00 and 4:30, on the hour or half hour', g['7']
assert g['8']['group']=='cannot' and g['8']['reason']=='Unknown doctor', g['8']
assert g['9']['group']=='different' and g['9']['locked']=='She is here already', g['9']  # Grace arrived at 10:30
assert len(V(as_('neha')))==8, 'checking saved something'
# Matched by herself only when the name matches and the phones are the same, or one is missing.
batch=str(uuid.uuid4())
g=G(do('day_import_check',rows=[row(2,'11:30','Ritu  sharma','+91 90000 00002','Follow-up visit','doc-meera'),
                                row(3,'11:30','Ritu Sharma','','Follow-up visit','doc-meera'),
                                row(4,'11:30','Ritu Sharma','90000 99999','Follow-up visit','doc-meera')]))
assert g['2']['group']=='same' and g['2']['patient_id']=='ritu' and g['2']['name']=='Ritu Sharma', g['2']
assert g['3']['group']=='same', g['3']
assert g['4']['group']=='pick' and [(c['who'],c['why']) for c in g['4']['candidates']]==[('p:ritu','name')], g['4']   # both phones known and different
batch=str(uuid.uuid4())

# Two mothers with the same name: Neha picks, the database never guesses.
sql(f"insert into public.cc_profiles(sandbox_id,id,full_name,has_smartphone,contact_preference,language,phone) select sandbox_id,'farah2',full_name,true,contact_preference,language,null from public.cc_profiles where sandbox_id='{sid}' and id='farah'")
sql(f"insert into public.cc_user_roles(sandbox_id,id,profile_id,role) values('{sid}','role-farah2','farah2','patient')")
two=row(10,'09:00','Farah Khan','','Routine visit','doc-kiran')
p=G(do('day_import_check',rows=[two]))['10']
assert p['group']=='pick' and sorted(c['who'] for c in p['candidates'])==['p:farah','p:farah2'], p
no('day_import',rows=[two])                                     # not without her pick
no('day_import',rows=[{**two,'who':'p:ritu'}])                  # only one of the candidates

# Save: Pooja's new time is not ticked, so her visit stays at 12:00.
no('day_import',rows=sheet)                                     # line 3 needs her pick
sheet[1]={**sheet[1],'who':'p:ritu'}
out=do('day_import',rows=sheet)
assert out['imported']=={'added':2,'changed':0,'skipped':3,'refused':3}, out['imported']
after=V(out); assert len(after)==10
new=[v for k,v in after.items() if k not in before]
assert {v['name'] for v in new}=={'Kamala Shetty','Nirmala Gowda'}
assert all(v['patient_id'] is None and v['state']=='booked' and v['phone_only'] is True for v in new)   # no record, so no app: Neha calls
k=next(v for v in new if v['name']=='Kamala Shetty')
assert k['time']=='13:00' and k['doctor_id']=='doc-kiran' and k['first_time']=='13:00' and k['see_today']=='', k   # 30 weeks, from the visit type
n=next(v for v in new if v['name']=='Nirmala Gowda')
assert n['see_today']=='We don’t know how many weeks she is', n['see_today']                            # not registered, weeks unknown
assert after['day-pooja']['time']=='12:00' and after['day-divya']['state']=='cancelled'                  # not in the sheet: untouched
# Dr. Latha is on leave, so Nirmala's visit needs sorting out.
assert sql(f"select public.cc_day_free('{sid}','doc-latha','14:00','{n['id']}')")=='f'

# One line in What happened today, with counts only: no names, no phones.
L=lambda s:[e for e in s['day']['log'] if e['action']=='visits_imported']
lines=L(out); assert len(lines)==1 and lines[0]['detail']=='2|0' and lines[0]['about']=='' and lines[0]['actor']=='Neha Kulkarni', lines
assert '9000' not in json.dumps(out['day']['log']) and 'Kamala' not in json.dumps(lines)
# The same part sent again, after its answer was lost, adds nothing and counts what it saved.
again=do('day_import',rows=sheet)
assert again['imported']=={'added':2,'changed':0,'skipped':3,'refused':3} and len(V(again))==10, again['imported']
# The same sheet imported again, with new keys: what was added is now on the board.
batch=str(uuid.uuid4())
g=G(do('day_import_check',rows=[row(2,'13:00','Kamala Shetty','90000 00004','30-week visit','doc-kiran'),row(6,'14:00','Nirmala Gowda','','Routine visit','doc-latha')]))
assert g['2']['group']=='same' and g['6']['group']=='same', g
# Never a second visit for her today, even inside one part.
batch=str(uuid.uuid4())
out=do('day_import',rows=[row(2,'09:00','Meena Rai','90000 00011','Routine visit','doc-kiran'),row(3,'09:30','Meena Rai','90000 00011','Routine visit','doc-kiran')])
assert out['imported']['added']==1 and sum(v['name']=='Meena Rai' for v in out['day']['visits'])==1, out['imported']

# One import sent in two parts is still one line.
batch=str(uuid.uuid4())
do('day_import',rows=[row(2,'09:30','Leela Menon','90000 00021','Routine visit','doc-kiran')])
out=do('day_import',rows=[row(3,'14:30','Sarita Das','90000 00022','Routine visit','doc-kiran')])
assert [e['detail'] for e in L(out)].count('2|0')==2 and len(L(out))==3, L(out)
# Ticked: Pooja moves to 13:30 on the board, and everyone sees it.
batch=str(uuid.uuid4())
out=do('day_import',rows=[row(4,'13:30','Pooja Hegde','','36-week visit','doc-meera',change=True)])
assert out['imported']['changed']==1 and V(out)['day-pooja']['time']=='13:30' and V(out)['day-pooja']['state']=='moved'
assert any(e['detail']=='0|1' for e in L(out)), L(out)
assert V(as_('meera'))['day-pooja']['time']=='13:30'
# Staff see the line; the mother doesn't.
assert len(L(as_('sam')))==4 and L(as_('ritu'))==[]
# A locked row can't be changed by ticking it.
batch=str(uuid.uuid4())
as_('neha'); out=do('day_import',rows=[row(9,'15:30','Grace D’Souza','','Postnatal check','doc-kiran',change=True)])
assert out['imported']['changed']==0 and V(out)['day-grace']['time']=='10:30'

# The phone is for the care coordinator only.
s=as_('neha'); assert V(s)[k['id']]['phone']=='90000 00004'
for who in ('sam','meera'):
    s=as_(who); assert all(v.get('phone') is None for v in s['day']['visits']), who
# An audit entry for each visit added or changed.
assert sql(f"select count(*) from public.cc_audit_log where sandbox_id='{sid}' and action in ('visit_imported','visit_import_changed')")=='6'
# Neha picks Ritu, whose visit today is at another time: the tick moves it.
as_('neha'); batch=str(uuid.uuid4())
r=row(2,'16:30','R. Sharma','90000 00002','Follow-up visit','doc-meera')
p=G(do('day_import_check',rows=[r]))['2']
assert p['candidates'][0]['place']['group']=='different' and p['candidates'][0]['place']['visit']['time']=='11:30', p
out=do('day_import',rows=[{**r,'who':'p:ritu'}])
assert out['imported']=={'added':0,'changed':0,'skipped':1,'refused':0} and V(out)['day-ritu']['time']=='11:30', out['imported']
batch=str(uuid.uuid4())
out=do('day_import',rows=[{**row(2,'16:30','R. Sharma','90000 00002','Follow-up visit','doc-meera'),'who':'p:ritu','change':True}])
assert out['imported']['changed']==1 and V(out)['day-ritu']['time']=='16:30', out['imported']
# Two mothers on one phone: both are added, and the next sheet with a third name asks.
batch=str(uuid.uuid4())
out=do('day_import',rows=[row(2,'11:00','Anita Rao','90000 00031','Routine visit','doc-kiran'),row(3,'11:30','Sunita Rao','90000 00031','Routine visit','doc-kiran')])
assert out['imported']['added']==2, out['imported']
batch=str(uuid.uuid4())
g=G(do('day_import_check',rows=[row(2,'11:00','Anita Rao','90000 00031','Routine visit','doc-kiran'),row(3,'10:30','Kavita Rao','90000 00031','Routine visit','doc-meera')]))
assert g['2']['group']=='same', g['2']
assert g['3']['group']=='pick' and sorted(c['name'] for c in g['3']['candidates'])==['Anita Rao','Sunita Rao'], g['3']
# Closed to visitors like every cc_* table and inner function.
for t in ('cc_day_imports',):
    try: sql(f'set role anon; select * from public.{t}')
    except RuntimeError: pass
    else: raise AssertionError(t+' is readable')
assert sql("select has_function_privilege('anon','public.cc_day_taken(uuid,text,time,text)','execute')")=='f'
# A reset takes the imported visits and their keys away.
rpc('cc_demo',me,'reset'); s=as_('neha')
assert len(V(s))==8 and sql(f"select count(*) from public.cc_day_imports where sandbox_id='{sid}'")=='0'
print('PASS: coordinator only; matched only when name and phone agree; she picks on the same phone or name with a different one, and between two; shared phones allowed; a picked mother is changed only when ticked; no record means a call; a resent part counts what it saved; on-leave doctor still added; taken, bad and unknown refused; one visit per mother; sending twice adds nothing; ticked changes only; phone for the coordinator only; reset clears it')
