import local_storage, insurance
import base64,os,json,sqlite3,datetime as dt, pathlib, urllib.request,urllib.parse, mimetypes, secrets, re, sys, hmac, hashlib, csv, io
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from http.cookies import SimpleCookie
from zoneinfo import ZoneInfo
from contextlib import contextmanager
ROOT=pathlib.Path(__file__).resolve().parent; DATA=pathlib.Path(os.getenv('FLEET_DATA',str(ROOT/'data'))); HOME=pathlib.Path('/home/ubuntu'); ACCOUNT=pathlib.Path(os.getenv('FLEET_ACCOUNT',str(HOME/'.hermes/crm/wedding'))); TZ=ZoneInfo('Asia/Shanghai'); DEMO=os.getenv('FLEET_DEMO')=='1'; BASE=os.getenv('FLEET_BASE','https://bjenwan.com/fleet/'); SCHEDULE=os.getenv('FLEET_SCHEDULE','http://127.0.0.1:8767/api/video-schedule/data'); DATA.mkdir(parents=True,exist_ok=True)
def read(p): return json.loads(pathlib.Path(p).read_text())
def now(): return dt.datetime.now(TZ).replace(tzinfo=None,microsecond=0)
def stamp(): return now().isoformat(timespec='seconds')
def dump(x): return json.dumps(x,ensure_ascii=False)
def parse(s):
 try:
  d=dt.datetime.fromisoformat(s); assert d.tzinfo is None; return d.replace(microsecond=0)
 except: raise ValueError('日期时间不正确')
@contextmanager
def db(write=False):
 c=sqlite3.connect(DATA/'fleet.sqlite',timeout=15);c.row_factory=sqlite3.Row
 try:
  if write:c.execute('BEGIN IMMEDIATE')
  yield c;c.commit()
 except:c.rollback();raise
 finally:c.close()
def init():
 import business, mileage, places
 with db() as c:
  c.executescript('''PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS vehicles(id TEXT PRIMARY KEY,data TEXT NOT NULL);CREATE TABLE IF NOT EXISTS bookings(id TEXT PRIMARY KEY, vehicle TEXT, person TEXT, start TEXT,end TEXT,project TEXT, status TEXT, started TEXT,returned TEXT,charged INTEGER, note TEXT DEFAULT '', created TEXT); CREATE TABLE IF NOT EXISTS issues(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,description TEXT,reporter TEXT,created TEXT,status TEXT,result TEXT DEFAULT '',closed TEXT DEFAULT '');CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,at TEXT,person TEXT,action TEXT,detail TEXT);CREATE TABLE IF NOT EXISTS notices(key TEXT PRIMARY KEY,person TEXT,message TEXT,state TEXT,attempts INTEGER DEFAULT 0,next TEXT,updated TEXT);CREATE TABLE IF NOT EXISTS checks(id TEXT PRIMARY KEY,vehicle TEXT,person TEXT,at TEXT,mileage INTEGER,note TEXT);CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,vehicle TEXT,name TEXT,source TEXT,review INTEGER);CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);''')
  if 'parking' not in {r[1] for r in c.execute('PRAGMA table_info(bookings)')}:c.execute("ALTER TABLE bookings ADD COLUMN parking TEXT DEFAULT ''")
  if 'key_location' not in {r[1] for r in c.execute('PRAGMA table_info(bookings)')}:c.execute("ALTER TABLE bookings ADD COLUMN key_location TEXT DEFAULT ''")
   cols={r[1] for r in c.execute('PRAGMA table_info(bookings)')}
   if 'actual_person' not in cols:c.execute("ALTER TABLE bookings ADD COLUMN actual_person TEXT DEFAULT ''")
   if 'handover_person' not in cols:c.execute("ALTER TABLE bookings ADD COLUMN handover_person TEXT DEFAULT ''")
  if not c.execute("SELECT 1 FROM settings WHERE key='seeded'").fetchone():
   for v in read(ROOT/'seed/vehicles.json'):
    if DEMO:v.update(enabled=not bool(v['problem']),verified=True,authorized=['演示员工','演示管理员'],manager='演示管理员')
    c.execute('INSERT INTO vehicles VALUES(?,?)',(v['id'],dump(v)))
    if v['problem']:c.execute('INSERT INTO issues VALUES(?,?,?,?,?,?,?,?,?)',('seed-'+v['id'],v['id'],'安全',v['problem'],'原始台账','2026-12-01T00:00:00','open','',''))
   for d in read(ROOT/'seed/docs.json'):c.execute('INSERT OR IGNORE INTO documents VALUES(?,?,?,?,?)',(d['id'],d['vehicle'],d['name'],d['source'],1))
   c.execute("INSERT INTO settings VALUES('seeded','1')")
  local_storage.seed_documents(DATA,ROOT/'seed',c.execute('SELECT id FROM documents').fetchall())
  business.init(c)
  import receipt_handoff
  receipt_handoff.init(c)
  mileage.init(c)
  places.init(c)
  insurance.refresh(c,stamp())
def users():return {'演示员工':{'role':'viewer','permissions':{'fleet':'rw'}},'演示管理员':{'role':'admin','permissions':{'fleet':'rw','fleet-admin':'rw','fleet-finance':'rw'}}} if DEMO else read(ACCOUNT/'users.json')['users']
def fleet_access(u):
 if not u or u.get('role') not in ('admin','viewer','client') or u.get('enabled',True) is not True or u.get('disabled') or u.get('active') is False:return 'hidden'
 perm=(u.get('permissions') or {}).get('fleet','hidden')
 return perm if perm in ('r','rw') else 'hidden'
def unified_db():
 path=os.getenv('FLEET_PERMISSIONS_PATH','/home/ubuntu/enwan-permissions-v1')
 if path not in sys.path:sys.path.insert(0,path)
 import enwan_auth
 import registry
 return enwan_auth,registry,enwan_auth.read_db(str(ACCOUNT/'users.json'))
def account_rights(name,accounts=None,context=None):
 u=(accounts if accounts is not None else users()).get(name);perm=fleet_access(u)
 if perm=='hidden':return None
 real=u.get('role')=='admin'
 if DEMO:admin=real;fin=real
 else:
  auth,reg,udb=context if context is not None else unified_db()
  admin=bool(auth.allowed(udb,name,'fleet-admin',write=True))
  fin=bool(auth.allowed(udb,name,'fleet-finance',write=True)) if 'fleet-finance' in reg.REGISTRY else False
 labor=(name=='劳务')
  if labor:admin=False;fin=False
  return {'name':name,'admin':admin,'real_admin':real and not labor,'write':perm=='rw','finance':fin,'labor':labor}
def role_members(role):
 accounts=users();context=None if DEMO else unified_db();out=[]
 for name in accounts:
  rights=account_rights(name,accounts,context)
  if rights and rights['write'] and (rights['admin'] if role=='admin' else rights['real_admin'] or rights['finance']):out.append(name)
 return out
def identity(cookie):
 if DEMO:return account_rights('演示员工' if 'demo_employee=1' in cookie else '演示管理员')
 try:
  ck=SimpleCookie();ck.load(cookie);token=ck['session'].value;s=read(ACCOUNT/'sessions.json')['sessions'].get(token)
  return account_rights(s['name']) if s else None
 except Exception as exc:
  print('fleet identity: '+type(exc).__name__,file=sys.stderr);return None
def booking_recipients(v):
 accounts=users();manager=str(v.get('manager') or '').strip();owner=os.getenv('FLEET_REMINDER_OWNER',os.getenv('FLEETREMINDEROWNER','')).strip()
 for name in (manager,owner):
  if fleet_access(accounts.get(name))!='hidden':return [name]
 return [name for name,u in accounts.items() if u.get('role')=='admin' and fleet_access(u)!='hidden']
def booking_notice(c,bid,v,name,s,e,pr,direct):
 pn=(pr or {}).get('number','');pi=(pr or {}).get('name','');what='已出车' if direct else '预约'
 msg=f'{name} {what} {v["name"]} {v.get("plate") or ""}：{s:%m-%d %H:%M} 至 {e:%m-%d %H:%M}'+(f'（项目 {pn} {pi}）' if pn else f'（事由：{pi}）' if pi else '')
 for person in booking_recipients(v):
  c.execute('INSERT OR IGNORE INTO notices(key,person,message,state,next,updated) VALUES(?,?,?,?,?,?)',('book:'+bid+':'+person,person,msg,'pending',stamp(),stamp()))
def expire():
 with db(True) as c:c.execute("UPDATE bookings SET status='expired' WHERE status='reserved' AND end<=?",(stamp(),))
def vehicles(c):return [insurance.view(c,json.loads(r[0]),stamp()) for r in c.execute('SELECT data FROM vehicles ORDER BY CAST(id AS INTEGER)')]
def vehicle(c,i):
 r=c.execute('SELECT data FROM vehicles WHERE id=?',(str(i),)).fetchone()
 if not r:raise ValueError('车辆不存在')
 return insurance.view(c,json.loads(r[0]),stamp())
def log(c,u,a,d):c.execute('INSERT INTO audit(at,person,action,detail) VALUES(?,?,?,?)',(stamp(),u,a,dump(d)))
def driver_group(v):return 'passenger' if v['kind'] in ('car','ev') else v['kind']
def driver_permissions(c):
 r=c.execute("SELECT value FROM settings WHERE key='driver_permissions'").fetchone()
 return json.loads(r[0]) if r else {'passenger':[],'truck':[],'bike':[]}
def authorization_mode(v):return v.get('authorization_mode','individual' if v.get('authorized') else 'shared')
def authorized(c,v,u):
 import business
 groups=driver_permissions(c).get(driver_group(v),[])
 if authorization_mode(v)=='individual':return business.person(u) and u in v.get('authorized',[]) and (not v.get('authorization_group_required') or u in groups)
 return business.person(u) and u in groups
def key_text(value, required=False):
 if not isinstance(value,str):raise ValueError('钥匙位置或说明无效')
 value=value.strip()
 if len(value)>200 or (required and not value):raise ValueError('请填写实际钥匙位置或情况（200字以内）')
 return value
def key_snapshot(c,v,u):
 import business
 b=c.execute("SELECT * FROM bookings WHERE vehicle=? AND status='active' ORDER BY started DESC LIMIT 1",(v['id'],)).fetchone()
 holder=business.current(c,b) if b else ''
 access=u['admin'] or authorized(c,v,u['name']) or holder==u['name']
 status='missing' if v.get('key_issue_id') else 'held' if b else 'stored' if v.get('key_location') else 'unknown'
 return {'key_status':status,'key_holder':holder if access and status=='held' else '', 'key_location':v.get('key_location','') if access and status=='stored' else '', 'key_home':v.get('key_home','') if access else '', 'key_can_report':bool(access and u['write'] and (not b or holder==u['name'] or u['admin']))}
def key_problem(c,v,name,reason):
 reason=key_text(reason,True);i=v.get('key_issue_id')
 if not i or not c.execute("SELECT 1 FROM issues WHERE id=? AND status='open'",(i,)).fetchone():
  i=secrets.token_hex(12);c.execute('INSERT INTO issues VALUES(?,?,?,?,?,?,?,?,?)',(i,v['id'],'普通','钥匙异常：'+reason,name,stamp(),'open','',''))
 v.update(key_issue_id=i,key_location='',key_updated=stamp());c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']));log(c,name,'key_missing',{'vehicle':v['id'],'issue':i})
def key_stored(c,v,name,location):
 location=key_text(location,True)
 if v.get('key_issue_id'):
  c.execute("UPDATE issues SET status='closed',result=?,closed=? WHERE id=? AND status='open'",('已确认钥匙位置：'+location,stamp(),v['key_issue_id']))
 v.update(key_location=location,key_issue_id='',key_updated=stamp());c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']));log(c,name,'key_location',{'vehicle':v['id'],'location':location})
def blocked(c,v,u):
 if c.execute("SELECT 1 FROM issues WHERE vehicle=? AND kind='安全' AND status='open'",(v['id'],)).fetchone():return '存在未解决的安全问题'
 if v.get('key_issue_id'):return '钥匙位置待确认'
 if not v['enabled']:return '尚未开放：请管理者确认车辆使用条件'
 if not v['verified']:return '车辆使用条件尚未确认'
 if not authorized(c,v,u):return '未获得该车型驾驶授权'
 if v['kind']!='bike':
  today=now().date().isoformat()
  pol=c.execute("SELECT 1 FROM policies WHERE vehicle=? AND kind='交强险'",(v['id'],)).fetchone()
  valid=c.execute("SELECT 1 FROM policies WHERE vehicle=? AND kind='交强险' AND starts<=? AND ends>?",(v['id'],stamp(),stamp())).fetchone() if pol else v['insurance_start'] and v['insurance_end'] and v['insurance_start']<=today<v['insurance_end']
  if not valid or not v['inspection_end'] or v['inspection_end']<=today:return '保险或年检待核验/到期'
 return ''
def insured_until(c,v,end):
 if v['kind']=='bike':return True
 if not v.get('inspection_end') or v['inspection_end']<=end.date().isoformat():return False
 rows=c.execute("SELECT starts,ends FROM policies WHERE vehicle=? AND kind='交强险' ORDER BY starts",(v['id'],)).fetchall()
 if not rows:return bool(v.get('insurance_end') and v['insurance_end']>end.date().isoformat())
 until=stamp()
 for r in rows:
  if r['starts']<=until<r['ends']:until=r['ends']
 return until>=end.isoformat()
def conflict(c,v,start,end,ignore=''):
 return c.execute("SELECT 1 FROM bookings WHERE id!=? AND vehicle=? AND status IN ('reserved','active') AND start<? AND end>?",(ignore,v,end,start)).fetchone() is not None
def scheduled_slot(t,month):
 if not isinstance(t,dict):return None
 day=t.get('date');a=t.get('start');b=t.get('end')
 if not isinstance(day,str) or not day.startswith(month+'-') or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',day):return None
 try:dt.date.fromisoformat(day)
 except ValueError:return None
 if not isinstance(a,str) or not isinstance(b,str):return None
 a=a.strip().zfill(5);b=b.strip().zfill(5)
 if not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d',a) or not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d',b) or a>=b:return None
 return day,a,b

# HRPM lifecycle (source: HRPM dashboard STAGES / PRODUCTION_STAGES).
# Unknown, unplanned, paused and terminal states are not bookable.
ACTIVE_PROJECT_STAGES=frozenset(('筹备中','已排期','拍摄中','剪辑中','修改中','待交付','制作中','进行中','执行中'))
TERMINAL_PROJECT_STAGES=frozenset(('已交付','已完成','已回款','暂停/取消','暂停','已暂停','取消','已取消','作废','结项','已结项','已结束','已关闭','关闭','已归档'))
def project_text(v):
 return str(v or '').strip() if isinstance(v,(str,int)) else ''
def project_number(v):
 n=project_text(v)
 return '' if n in ('','无','无编号','暂无编号','未编号','待编号','-','—','None','null') else n
def schedule_snapshot(cookie):
 # The upstream /api/video-schedule/data route returns all months when month is omitted.
 if DEMO:j=read(ROOT/'tests/schedule-sample.json')
 else:
  try:
   u=urllib.parse.urlsplit(SCHEDULE);q=[(k,v) for k,v in urllib.parse.parse_qsl(u.query,keep_blank_values=True) if k!='month']
   url=urllib.parse.urlunsplit((u.scheme,u.netloc,u.path,urllib.parse.urlencode(q),''))
   req=urllib.request.Request(url,headers={'Cookie':cookie})
   with urllib.request.urlopen(req,timeout=12) as res:j=json.load(res)
  except Exception:raise ValueError('日程读取失败，请稍后重试')
 if not isinstance(j,dict) or not isinstance(j.get('months'),dict) or j.get('partial'):
  raise ValueError('日程未返回完整项目清单，请联系管理员')
 return j

def project_records(snapshot):
 # A project number is the common identifier in the admin and employee projections.
 # Do not merge same-name projects. A repeated row/number or incompatible UID is ambiguous.
 groups={};invalid=set()
 for month,m in snapshot['months'].items():
  try:dt.date.fromisoformat(month+'-01')
  except (ValueError,TypeError):continue
  if not isinstance(m,dict):continue
  seen=set()
  for p in m.get('projects',[]):
   if not isinstance(p,dict):continue
   number=project_number(p.get('project_no'))
   if not number:continue
   if number in seen:invalid.add(number)
   seen.add(number);groups.setdefault(number,[]).append((month,p))
 result={}
 for number,rows in groups.items():
  uids={project_text(p.get('project_uid')) for _,p in rows if project_text(p.get('project_uid'))}
  # Older continuations must not resurrect a closed project. Reopen/resolve in HRPM first.
  if number in invalid or len(uids)>1 or any(project_text(p.get('stage')) in TERMINAL_PROJECT_STAGES for _,p in rows):continue
  month,p=max(rows,key=lambda x:(x[0],project_text(x[1].get('updated_at'))))
  if project_text(p.get('stage')) not in ACTIVE_PROJECT_STAGES or not project_text(p.get('name')):continue
  result[number]={'number':number,'uid':'number:'+number,'name':project_text(p.get('name')),'rows':rows,'latest':p}
 return result

def project_day_slots(snapshot,records,day):
 # Only explicit valid time ranges populate the calendar; the picker is independent.
 month=day[:7];m=snapshot['months'].get(month,{}) or {};staff_slots={}
 for staff in m.get('staff',[]):
  for a in staff.get('assignments',[]):
   slot=scheduled_slot(a,month)
   if slot and slot[0]==day and a.get('project_row') not in (None,''):staff_slots.setdefault(str(a['project_row']),[]).append(slot[1:])
 out=[]
 for number,rec in records.items():
  slots=[];addresses=[]
  for rm,p in rec['rows']:
   if rm!=month:continue
   for t in p.get('timeline',[]):
    slot=scheduled_slot(t,month)
    if slot and slot[0]==day:
     slots.append(slot[1:]);addr=project_text(t.get('address'))
     if addr:addresses.append(addr)
   if p.get('row') not in (None,''):slots.extend(staff_slots.get(str(p['row']),[]))
   if not addresses and project_text(p.get('address')):addresses.append(project_text(p['address']))
  if slots:out.append({'uid':rec['uid'],'number':number,'name':rec['name'],'day':day,'start':min(x[0] for x in slots),'end':max(x[1] for x in slots),'addresses':list(dict.fromkeys(addresses))})
 return sorted(out,key=lambda p:(p['start'],p['name'],p['number']))

def get_projects(month,cookie):
 if not re.fullmatch(r'\d{4}-\d{2}',month):raise ValueError('月份格式错误')
 try:first=dt.date.fromisoformat(month+'-01')
 except ValueError:raise ValueError('月份格式错误')
 snap=schedule_snapshot(cookie);records=project_records(snap);out={};d=first
 while d.month==first.month:
  key=d.isoformat();slots=project_day_slots(snap,records,key)
  if slots:out[key]=slots
  d+=dt.timedelta(days=1)
 return out

def bookable_projects(day,cookie):
 try:day=dt.date.fromisoformat(day).isoformat()
 except (TypeError,ValueError):raise ValueError('用车日期不正确')
 snap=schedule_snapshot(cookie);records=project_records(snap);today={p['number']:p for p in project_day_slots(snap,records,day)};out=[]
 for number,r in records.items():
  addr=project_text(r['latest'].get('address'))
  out.append(today.get(number,{'uid':r['uid'],'number':number,'name':r['name'],'day':day,'start':'','end':'','addresses':[addr] if addr else []})|{'scheduled':number in today})
 return sorted(out,key=lambda p:(not p['scheduled'],p['name'],p['number']))

def custom_purpose(value):
 if not isinstance(value,str):raise ValueError('请填写具体用车事由')
 reason=' '.join(value.split())
 if not 2<=len(reason)<=120 or reason in ('日常办公','办公','自定义','其他','其它','公务','用车','无','待定') or not any(ch.isalnum() for ch in reason):raise ValueError('请填写具体用车事由（例如：搬运设备、银行办理业务）')
 return reason

def booking_project(day,cookie,uid,number=''):
 # Never accept the client-side project name or status; re-read current upstream data.
 rows=bookable_projects(day,cookie)
 if number:
  matches=[p for p in rows if p['number']==number and (not uid or p['uid']==uid)]
 else:matches=[p for p in rows if p['uid']==uid]
 if len(matches)!=1:raise ValueError('项目已结项、暂停、未编号或状态变更，请重新选择')
 return {k:v for k,v in matches[0].items() if k!='scheduled'}
class HTTP(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def send(self,status,data,ctype='application/json; charset=utf-8',extra=None):
  b=dump(data).encode() if ctype.startswith('application/json') else data;self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','same-origin');self.send_header('X-Frame-Options','SAMEORIGIN');
  if extra:
   for k,v in extra.items():self.send_header(k,v)
  self.end_headers();self.wfile.write(b)
 def route(self):return urllib.parse.urlsplit(self.path)
 def do_GET(self):
  try:self.get()
  except ValueError as e:self.send(400,{'error':str(e)})
  except Exception:self.send(500,{'error':'服务读取失败，请联系管理员'})
 def get(self):
  import business, mileage, places
  p=self.route();path=p.path; q=urllib.parse.parse_qs(p.query)
  if path=='/health':self.send(200,{'ok':True,'version':'1.2.12-weekly-receipts-r2-enwan1'});return
  if re.fullmatch(r'/photos/[1-9]\.webp',path):
   f=ROOT/'static'/path[1:]
   if not f.is_file():self.send(404,{'error':'图片不存在'});return
   self.send(200,f.read_bytes(),'image/webp');return
  if path in ('/','/app.js','/style.css','/icon.svg'):
   f=ROOT/'static'/('index.html' if path=='/' else path[1:]);self.send(200,f.read_bytes(),mimetypes.guess_type(f)[0]+'; charset=utf-8');return
  u=identity(self.headers.get('Cookie',''))
  if not u:self.send(401,{'error':'请从恩万工作台登录'});return
  if path.startswith('/api/receipt_package/'):
   import receipt_handoff
   if not receipt_handoff.allowed(u):self.send(403,{'error':'无凭证移交权限'});return
   parts=path.split('/')
   if len(parts)!=5 or not re.fullmatch(r'\d{8}(?:-\d+)?',parts[3]) or not parts[4].isdigit():raise ValueError('分包参数错误')
   bid=parts[3];part=int(parts[4])
   with db() as c:raw=receipt_handoff.package(c,u,bid,part)
   self.send(200,raw,'application/zip',{'Content-Disposition':'attachment; filename="fleet-receipts-'+bid+'-part'+str(part)+'.zip"'})
   with db(True) as c:receipt_handoff.downloaded(c,u,bid,part)
   return
  if path=='/api/places_search':
   if not u['write']:self.send(403,{'error':'无地点搜索权限'});return
   self.send(200,{'places':places.search(q.get('q',[''])[0],q.get('city',[os.getenv('FLEET_AMAP_CITY','任丘市')])[0],u['name'])});return
  if path=='/api/route_preview':
   if not u['write']:self.send(403,{'error':'无路线查询权限'});return
   with db() as c:
    v=vehicle(c,q.get('vehicle',[''])[0])
    if not (u['admin'] or authorized(c,v,u['name'])):self.send(403,{'error':'无车辆使用权限'});return
    known=places.snapshot(c,v.get('parking_ref') or v.get('parking') or '')
    origin=known if places.REF.fullmatch(known or '') else places.snapshot(c,q.get('origin',[''])[0])
    dest=[places.snapshot(c,a) for a in mileage.destination_list(q.get('destinations',[''])[0])]
   if not places.REF.fullmatch(origin or '') or not dest or not all(places.REF.fullmatch(a) for a in dest):self.send(200,{'status':'unverified'});return
   try:estimate=mileage.estimate_details({'origin':origin,'destinations':dump(dest),'parking':origin},geometry=True)
   except (ValueError,TypeError,KeyError,OverflowError):self.send(200,{'status':'unverified'});return
   map_params=estimate.pop('map_params',None)
   image=mileage.route_image(map_params) if map_params else None
   self.send(200,{'status':'ok',**estimate,'map_image':image,'truck_reference':v['kind']=='truck'});return
  if path=='/api/state':expire()
  if path=='/api/projects':self.send(200,get_projects(q.get('month',[''])[0],self.headers.get('Cookie','')));return
  if path=='/api/bookable_projects':self.send(200,bookable_projects(q.get('day',[now().date().isoformat()])[0],self.headers.get('Cookie','')));return
  with db() as c:
   if path=='/api/calendar':
    if not u['admin']:self.send(200,{'events':[]});return
    import maintenance
    try: events=maintenance.events(c,q.get('month',[''])[0])
    except ValueError:raise ValueError('月份格式错误')
    self.send(200,{'events':events});return
   if path=='/api/state':
    vv=vehicles(c);out=[]
    for v in vv:
     x={k:v[k] for k in ('id','name','plate','kind','location','enabled')};x['blocked']=blocked(c,v,u['name']);x['active']=bool(c.execute("SELECT 1 FROM bookings WHERE vehicle=? AND status='active'",(v['id'],)).fetchone());x['parking']=v.get('parking');x['parking_ref']=v.get('parking_ref') or (places.resolve(c,v.get('parking') or '') or {}).get('ref','');x['parking_at']=v.get('parking_at');x['reserved']=bool(c.execute("SELECT 1 FROM bookings WHERE vehicle=? AND status='reserved' AND start<=? AND end>?",(v['id'],stamp(),stamp())).fetchone());
     if business.finance(u) and not u['admin']:x.update({k:v.get(k) for k in ('insurance_start','insurance_end','insurance_source','insurance_by_kind')})
     if not u['admin'] and not business.finance(u) and x['blocked']=='保险或年检待核验/到期':x['blocked']='车辆暂不可用，请联系管理员'
     x.update(key_snapshot(c,v,u))
     if u['admin'] or authorized(c,v,u['name']):x.update(mileage.state(c,v))
     else:x['mileage_required']=mileage.enabled(v)
     out.append(v|x if u['admin'] else x)
    bookings=[dict(r) for r in (c.execute("SELECT * FROM bookings WHERE person=? AND status IN ('reserved','active') ORDER BY start DESC",(u['name'],)) if u.get('labor') else c.execute('SELECT * FROM bookings ORDER BY start DESC'))]
    for b in bookings:
     b['project']=json.loads(b['project']);b['actual_person']=b.get('actual_person') or b['person'];b['driver']=business.current(c,b);b['involved']=business.involved(c,b,u['name']);b['can_act']=(b['driver']==u['name'] or u.get('labor') and b['person']==u['name'] if b['status']=='active' else b['person']==u['name']);
     if u['admin'] or b['involved']:
      b['mileage']={r['kind']:r['km'] for r in c.execute('SELECT kind,km FROM mileage_readings WHERE booking=?',(b['id'],))}
      route=c.execute('SELECT * FROM mileage_route_details WHERE booking=?',(b['id'],)).fetchone()
      if route:b['mileage_route']=dict(route)
     if u['admin'] or b['involved']:b['drivers']=[dict(d) for d in c.execute('SELECT person,at,recorded FROM drivers WHERE booking=? ORDER BY at',(b['id'],))]
     else:b.update(note='',project={'name':'已预约','number':''},person='其他同事',actual_person='其他同事',handover_person='',driver='其他同事',parking='',key_location='')
    result={'user':u,'vehicles':out,'bookings':bookings,'today':now().date().isoformat(),'time':stamp()}
    if u['admin']:result.update(report=read(DATA/'report.json') if (DATA/'report.json').exists() else None,issues=[dict(r) for r in c.execute('SELECT * FROM issues ORDER BY created DESC')],employees=sorted(n for n,x in users().items() if fleet_access(x)=='rw'),history=read(ROOT/'seed/history.json') if business.finance(u) else [],checks=[dict(r) for r in c.execute('SELECT * FROM checks ORDER BY at DESC')],notices=[dict(r) for r in c.execute('SELECT person,state,attempts,updated FROM notices ORDER BY updated DESC LIMIT 50')])
    result.update(business.state(c,u))
     if u.get('labor'):result['people']=[]
    result['places']=places.favorites(c)
    result['place_city']=os.getenv('FLEET_AMAP_CITY','任丘市')
    result['company_query']=os.getenv('FLEET_COMPANY_QUERY','') if u['admin'] else ''
    result['company_address']=os.getenv('FLEET_COMPANY_ADDRESS','') if u['admin'] else ''
    recent=places.recent(c,u['name']);byref={p['ref']:p for p in result['places']};byref.update({p['ref']:p for p in recent});result['places']=list(byref.values())
    refs=set()
    for b in bookings:
     if u['admin'] or b['involved']:
      r=b.get('mileage_route') or {};original=json.loads(r.get('original') or '{}');refs.update([original.get('origin') or '',*original.get('destinations',[])]);refs.update([r.get('origin') or '',r.get('parking') or '',*json.loads(r.get('destinations') or '[]'),*json.loads(r.get('extra') or '[]'),*b['project'].get('declared_destinations',[])])
    refs.update(v.get('parking_ref') or '' for v in out)
    known={p['ref'] for p in result['places']}
    result['places'].extend(places.get(c,ref) for ref in sorted(refs-known) if places.REF.fullmatch(ref))
    if u['admin']:
     import weekly_report
     result['weekly_report']=weekly_report.report(c,include_finance=business.finance(u))
     result['driver_permissions']=driver_permissions(c)
     result['mileage_readings']=[dict(r) for r in c.execute('SELECT * FROM mileage_readings ORDER BY at DESC,rowid DESC LIMIT 1000')]
    if u['admin']:
     import maintenance
     result['maintenance_today']=[e for e in maintenance.events(c,now().strftime('%Y-%m')) if e['date']==now().date().isoformat() and e['phase']!='done']
    if business.finance(u):result['documents']=[dict(r) for r in c.execute('SELECT * FROM documents')]
    import receipt_handoff
    result['receipt_handoff']=receipt_handoff.state(c,u)
    self.send(200,result);return
   if path.startswith('/api/evidence/'):
    key=path.split('/')[-1];r=c.execute('SELECT * FROM evidence WHERE id=?',(key,)).fetchone();allowed={k['id'] for k in business.state(c,u)['cases']}
    if not r or r['case_id'] not in allowed:self.send(403,{'error':'无凭证访问权限'});return
    k=c.execute('SELECT * FROM cases WHERE id=?',(r['case_id'],)).fetchone(); f=local_storage.evidence_path(DATA,r,k);self.send(200,f.read_bytes(),'application/octet-stream',{'Content-Disposition':"attachment; filename*=UTF-8''"+urllib.parse.quote(r['name'])});return
   if path.startswith('/api/doc/') and business.finance(u):
    key=path.split('/')[-1];r=c.execute('SELECT * FROM documents WHERE id=?',(key,)).fetchone()
    if not r or not re.fullmatch(r'[a-f0-9]{24}\.(pdf|jpg|jpeg|png|zip|webp)',key):raise ValueError('档案不存在')
    f=DATA/'docs'/key;
    if not f.is_file():raise ValueError('本地档案缺失，请联系管理员恢复备份')
    self.send(200,f.read_bytes(),'application/octet-stream',{'Content-Disposition':"attachment; filename*=UTF-8''"+urllib.parse.quote(r['name'])});return
   if not u['admin']:self.send(403,{'error':'无管理权限'});return
   if path=='/api/export':
    f=io.StringIO();w=csv.writer(f);w.writerow(['车辆','登录账号','实际使用人','交接人','开始','结束','项目编号','项目','状态','实际领车','实际还车','实际停车位置','钥匙归还位置','出车里程','还车里程','实际行驶km','规划里程km','里程状态']);
    for r in c.execute('SELECT * FROM bookings ORDER BY start'):
     p=json.loads(r['project']); vals=[vehicle(c,r['vehicle'])['plate'],r['person'],r['actual_person'] or r['person'],r['handover_person'] or '',r['start'],r['end'],p.get('number'),p.get('name'),r['status'],r['started'],r['returned'],r['parking'],r['key_location']]; readings={a['kind']:a['km'] for a in c.execute('SELECT kind,km FROM mileage_readings WHERE booking=?',(r['id'],))};route=c.execute('SELECT * FROM mileage_route_details WHERE booking=?',(r['id'],)).fetchone(); vals.extend([readings.get('start'),readings.get('return'),route['actual_km'] if route else None,route['metres']/1000 if route and route['metres'] is not None else None,route['status'] if route else '']);w.writerow(["'"+x if isinstance(x,str) and x.lstrip().startswith(('=','+','-','@')) else x for x in vals])
    self.send(200,('\ufeff'+f.getvalue()).encode(),'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename=fleet-bookings.csv'});return
   if path.startswith('/api/doc/'):
    self.send(403,{'error':'无档案访问权限'});return
   self.send(404,{'error':'接口不存在'})
 def do_POST(self):
  try:
   u=identity(self.headers.get('Cookie',''))
   if not u:self.send(401,{'error':'请从工作台登录'});return
   if not u['write'] or self.headers.get('X-Fleet-Request')!='1':self.send(403,{'error':'无写入权限'});return
   origin=self.headers.get('Origin'); host=self.headers.get('Host','')
   if origin and urllib.parse.urlsplit(origin).netloc!=host:self.send(403,{'error':'跨站请求禁止'});return
   length=int(self.headers.get('Content-Length','0'))
   if not 0<length<=15_000_000:raise ValueError('请求大小不正确')
   x=json.loads(self.rfile.read(length));self.mutate(self.route().path,u,x)
  except ValueError as e:self.send(400,{'error':str(e)})
  except Exception as e:print(type(e).__name__,file=sys.stderr);self.send(500,{'error':'保存失败，请重试'})
 def mutate(self,path,u,x):
  import business, mileage, places
  name=u['name']; pr=None
  if path=='/api/book':
   if x.get('office') is True:pr={'name':custom_purpose(x.get('purpose')),'kind':'custom','number':'','uid':'','day':str(x.get('start',''))[:10]}
   else:
    day=now().date().isoformat() if x.get('direct') is True else parse(x.get('start')).date().isoformat();pr=booking_project(day,self.headers.get('Cookie',''),x.get('uid'),x.get('number',''))
  if path=='/api/action' and x.get('action')=='start':
   with db() as c:
    pending=c.execute('SELECT * FROM bookings WHERE id=? AND status=\'reserved\'',(x.get('id'),)).fetchone()
    if pending and (pending['person']==name or u['admin']):
     saved_project=json.loads(pending['project'])
    else:saved_project=None
   if saved_project and saved_project.get('number'):booking_project(now().date().isoformat(),self.headers.get('Cookie',''),'',saved_project['number'])
  with db(True) as c:
   if path=='/api/place_select':
    result=places.select(c,x,name,u['admin'])
   elif path=='/api/receipt_ack':
    import receipt_handoff
    result=receipt_handoff.acknowledge(c,u,x)
   elif path in ('/api/handover','/api/custody','/api/case','/api/violation_preview'):
    result=business.mutate(c,path,u,x)
   elif path=='/api/book':
    v=vehicle(c,x.get('vehicle'));n=now();direct=x.get('direct') is True;s=n if direct else parse(x.get('start'));e=parse(x.get('end'))
    if direct and x.get('checked') is not True:raise ValueError('请先实际检查车辆及领取钥匙')
    if direct and c.execute("SELECT 1 FROM bookings WHERE vehicle=? AND status='active'",(v['id'],)).fetchone():raise ValueError('上一位尚未还车')
    if e<=s or s<n-dt.timedelta(hours=2) or e-s>dt.timedelta(hours=24):raise ValueError('用车时段不正确')
    why=blocked(c,v,name)
    if why:raise ValueError(why)
    if not insured_until(c,v,e):raise ValueError('预约期间证件可能到期')
    if conflict(c,v['id'],s.isoformat(),e.isoformat()):raise ValueError('该时段已被预约')
    if mileage.enabled(v):pr['declared_destinations']=[places.snapshot(c,a) for a in mileage.destination_list(x.get('destinations','\n'.join(pr.get('addresses',[]))))]
    actual_person=str(x.get('actual_person') or '').strip()[:100] if u.get('labor') else name
     if u.get('labor') and not actual_person:raise ValueError('请填写实际使用人姓名')
     bid=secrets.token_hex(12);c.execute('INSERT INTO bookings(id,vehicle,person,start,end,project,status,started,returned,charged,note,created,actual_person,handover_person) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(bid,v['id'],name,s.isoformat(),e.isoformat(),dump(pr),'active' if direct else 'reserved',n.isoformat() if direct else None,None,None,'',stamp(),actual_person,''));log(c,name,'direct_start' if direct else 'book',{'id':bid,'actual_person':actual_person});result={'id':bid}
    if direct:
     mileage.prepare(c,v,bid,name,x.get('mileage'),x.get('destinations','\n'.join(pr.get('addresses',[]))),x.get('origin',''))
     business.start_driver(c,bid,name,n.isoformat())
    booking_notice(c,bid,v,name,s,e,pr,direct)
   elif path=='/api/action':
    b=c.execute('SELECT * FROM bookings WHERE id=?',(x.get('id'),)).fetchone()
    if not b or ((business.current(c,b) if b['status']=='active' else b['person'])!=name and not u['admin']):raise ValueError('无此用车记录或权限')
    a=x.get('action');v=vehicle(c,b['vehicle']);n=stamp()
    if a=='start' and b['status']=='reserved':
     why=blocked(c,v,b['person'])
     if why:raise ValueError(why)
     if x.get('checked') is not True:raise ValueError('请先实际检查车辆及领取钥匙')
     if not b['start']<=n<b['end']:raise ValueError('不在预约时段内')
     if c.execute("SELECT 1 FROM bookings WHERE vehicle=? AND status='active'",(v['id'],)).fetchone():raise ValueError('上一位尚未还车')
     pr=json.loads(b['project']);mileage.prepare(c,v,b['id'],name,x.get('mileage'),x.get('destinations','\n'.join(pr.get('declared_destinations',pr.get('addresses',[])))),x.get('origin',''))
     c.execute("UPDATE bookings SET status='active',started=? WHERE id=?",(n,b['id']));business.start_driver(c,b['id'],b['person'],n)
    elif a=='return' and b['status']=='active':
     missing=x.get('key_missing') is True
     if missing and x.get('keys') is True:raise ValueError('钥匙状态不一致')
     if not missing and x.get('keys') is not True:raise ValueError('请停车并归还钥匙')
     kl='' if missing else key_text(x.get('key_location',''), 'key_location' in x)
     if not missing and not kl and v.get('key_issue_id'):raise ValueError('请确认钥匙实际位置')
     if missing:key_text(x.get('key_reason'),True)
     parking_ref=places.snapshot(c,str(x.get('parking') or '').strip());parking=places.label(c,parking_ref)
     if not parking or len(parking)>200:raise ValueError('请确认实际停车位置')
     if v['kind']=='ev' and x.get('charged') is not True:
      if not str(x.get('exception','')).strip():raise ValueError('新能源车须接上充电设备；无法充电请上报原因')
      c.execute('INSERT INTO issues VALUES(?,?,?,?,?,?,?,?,?)',(secrets.token_hex(12),v['id'],'普通','无法充电：'+str(x['exception'])[:300],name,n,'open','',''))
     c.execute("UPDATE bookings SET status='returned',returned=?,charged=?,note=?,parking=? WHERE id=?",(n,int(x.get('charged') is True),str(x.get('exception',''))[:300],parking,b['id']))
     mileage.finish(c,v,b,name,x.get('mileage'),parking_ref,x.get('extra_destinations',''))
     v.update(parking=parking,parking_at=n,parking_ref=parking_ref if places.REF.fullmatch(parking_ref) else '')
     c.execute('UPDATE bookings SET key_location=? WHERE id=?',('未归还/找不到' if missing else kl,b['id']))
     if missing:key_problem(c,v,name,x['key_reason'])
     elif kl:key_stored(c,v,name,kl)
     else:
      v.update(key_location='',key_updated=n);c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']))
    elif a=='cancel' and b['status']=='reserved':c.execute("UPDATE bookings SET status='cancelled' WHERE id=?",(b['id'],))
    elif a=='extend' and b['status'] in ('reserved','active'):
     e=parse(x.get('end'));v=vehicle(c,b['vehicle']);
     if e<=parse(b['end']) or e<=now() or e-parse(b['start'])>dt.timedelta(hours=24) or conflict(c,b['vehicle'],b['start'],e.isoformat(),b['id']):raise ValueError('续用时间无效或与其他预约冲突')
     if blocked(c,v,business.current(c,b)) or not insured_until(c,v,e):raise ValueError('车辆状态不允许续用')
     c.execute('UPDATE bookings SET end=? WHERE id=?',(e.isoformat(),b['id']))
    else:raise ValueError('当前状态不能执行此操作')
    log(c,name,a,{'id':b['id']});result={}
   elif path=='/api/key_missing':
    v=vehicle(c,x.get('vehicle'))
    if not key_snapshot(c,v,u)['key_can_report']:raise ValueError('无钥匙异常上报权限')
    key_problem(c,v,name,x.get('reason'));result={}
   elif path=='/api/key_setup':
    if not u['admin']:raise ValueError('仅管理员可设置钥匙位置')
    v=vehicle(c,x.get('vehicle'))
    if c.execute("SELECT 1 FROM bookings WHERE vehicle=? AND status='active'",(v['id'],)).fetchone():raise ValueError('车辆使用中，请还车后确认钥匙位置')
    if set(x)-{'vehicle','home','location'}:raise ValueError('钥匙设置字段无效')
    v['key_home']=key_text(x.get('home',''))
    kl=key_text(x.get('location',''))
    if kl:key_stored(c,v,name,kl)
    else:
     c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']));log(c,name,'key_home',{'vehicle':v['id']})
    result={}
   elif path=='/api/issue':
    v=vehicle(c,x.get('vehicle'));desc=str(x.get('description','')).strip();kind=x.get('kind')
    if not desc or kind not in ('安全','普通'):raise ValueError('请选择类型并描述问题')
    c.execute('INSERT INTO issues VALUES(?,?,?,?,?,?,?,?,?)',(secrets.token_hex(12),v['id'],kind,desc[:1000],name,stamp(),'open','',''));log(c,name,'issue',{'vehicle':v['id']});result={}
   elif path in ('/api/doc','/api/vehicle_insurance') and not business.finance(u):raise ValueError('仅财务或管理层可操作')
   elif not u['admin'] and not (path in ('/api/doc','/api/vehicle_insurance') and business.finance(u)):raise ValueError('仅管理员可操作')
   elif path=='/api/place_add_favorite':
    result=places.add_favorite(c,x.get('place',''),name)
   elif path=='/api/place_remove_favorite':
    p=places.get(c,x.get('place',''))
    if not p:raise ValueError('地点不存在')
    c.execute('DELETE FROM fleet_favorites WHERE id IN (SELECT id FROM fleet_places WHERE poi=?)',(p['poi'],));log(c,name,'place_remove_favorite',{'place':p['ref']});result={}
   elif path=='/api/parking_setup':
    v=vehicle(c,x.get('vehicle'))
    if c.execute("SELECT 1 FROM bookings WHERE vehicle=? AND status='active'",(v['id'],)).fetchone():raise ValueError('车辆使用中')
    p=places.get(c,x.get('place',''))
    if not p:raise ValueError('请选择实际停车地点')
    v.update(parking=p['name'],parking_ref=p['ref'],parking_at=stamp());c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']));log(c,name,'parking_setup',{'vehicle':v['id'],'place':p['ref']});result={}
   elif path=='/api/mileage_weekly':
    items=x.get('items')
    if not isinstance(items,list) or not items or len(items)>9:raise ValueError('请选择需要核对的车辆')
    seen=set()
    for row in items:
     v=vehicle(c,row.get('vehicle'))
     if not mileage.enabled(v) or v['id'] in seen:raise ValueError('车辆选择无效')
     seen.add(v['id'])
     active=bool(c.execute("SELECT 1 FROM bookings WHERE vehicle=? AND status='active'",(v['id'],)).fetchone())
     mileage.reading(c,v,name,'weekly',row.get('km'),active=active)
    result={}
   elif path=='/api/mileage_route_review':
    b=c.execute("SELECT * FROM bookings WHERE id=? AND status='returned'",(x.get('booking'),)).fetchone()
    if not b:raise ValueError('用车记录不存在')
    old=c.execute('SELECT * FROM mileage_route_details WHERE booking=?',(b['id'],)).fetchone()
    if not old or old['actual_km'] is None:raise ValueError('本次起止里程不完整，无法核算')
    addresses=[places.snapshot(c,a) for a in mileage.destination_list(x.get('destinations',''))];origin=places.snapshot(c,str(x.get('origin','')).strip());parking=places.snapshot(c,str(x.get('parking','')).strip())
    if not addresses or not origin or not parking or len(origin)>200 or len(parking)>200:raise ValueError('请核实出发地、目的地和还车地点')
    log(c,name,'mileage_route_review',{'booking':b['id'],'before':dict(old),'origin':origin,'destinations':addresses,'parking':parking})
    reason=str(x.get('reason') or '').strip()
    if not reason:raise ValueError('请填写路线调整依据')
    log(c,name,'mileage_review_reason',{'booking':b['id'],'reason':reason[:500]})
    c.execute("INSERT INTO mileage_route_meta(booking,original,reviewed) VALUES(?,?,1) ON CONFLICT(booking) DO UPDATE SET original=COALESCE(original,excluded.original),reviewed=1,attempts=0,retry_at=NULL",(b['id'],dump({'origin':old['origin'],'destinations':json.loads(old['destinations'])})))
    c.execute("UPDATE mileage_routes SET origin=?,destinations=?,parking=?,status='pending',metres=NULL,reason='',updated=? WHERE booking=?",(origin,dump(addresses),parking,stamp(),b['id']))
    c.execute("UPDATE issues SET status='closed',result=?,closed=? WHERE id=? AND status='open'",(reason[:500],stamp(),'mileage-'+b['id']+'-extra'))
    result={}
   elif path=='/api/driver_permissions':
    groups=x.get('groups');people=users()
    if not isinstance(groups,dict) or set(groups)!={'passenger','truck','bike'} or any(not isinstance(a,list) or any(not isinstance(n,str) or not business.person(n) for n in a) for a in groups.values()):raise ValueError('驾驶人员授权无效')
    groups={g:sorted(set(a)) for g,a in groups.items()};c.execute("INSERT INTO settings VALUES('driver_permissions',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",(dump(groups),));log(c,name,'driver_permissions',groups);result={}
   elif path=='/api/open_vehicles':
    ids=x.get('ids');
    if x.get('confirmed') is not True or not isinstance(ids,list) or not ids:raise ValueError('请实际确认所选车辆安全、证件与使用条件')
    opened=[];skipped=[]
    for vid in dict.fromkeys(ids):
     v=vehicle(c,vid);candidate=v|{'enabled':True,'verified':True};allowed=[n for n in users() if authorized(c,candidate,n)]
     why=blocked(c,candidate,allowed[0]) if allowed else '请先设置驾驶授权'
     if why:skipped.append({'id':vid,'reason':why});continue
     c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(candidate),v['id']));opened.append(vid)
    log(c,name,'open_vehicles',{'opened':opened,'skipped':skipped});result={'opened':opened,'skipped':skipped}
   elif path in ('/api/vehicle_usage','/api/vehicle_maintenance','/api/vehicle_insurance'):
    v=vehicle(c,x.get('id'))
    if path=='/api/vehicle_usage':
     if set(x)-{'id','selection','enabled'}:raise ValueError('用车设置不能修改档案或养护数据')
     selection=x.get('selection','keep');old_enabled=v['enabled'] and v['verified']
     if selection=='all':v.update(authorized=[],authorization_mode='shared',authorization_group_required=False)
     elif isinstance(selection,str) and selection.startswith('person:'):
      target=selection[7:]
      if not business.person(target) or target not in driver_permissions(c).get(driver_group(v),[]):raise ValueError('该员工尚未获得对应车型驾驶授权')
      v.update(authorized=[target],authorization_mode='individual',authorization_group_required=True)
     elif selection!='keep':raise ValueError('请选择使用人')
     if 'enabled' in x:
      if not isinstance(x['enabled'],bool):raise ValueError('开放状态无效')
      v.update(enabled=x['enabled'],verified=x['enabled'])
     if v['enabled'] and (not old_enabled or selection!='keep'):
      allowed=[n for n in users() if authorized(c,v,n)]
      if not allowed:raise ValueError('请先确认驾驶资格并设置授权')
      why=blocked(c,v,allowed[0])
      if why:raise ValueError(why)
    elif path=='/api/vehicle_maintenance':
     if set(x)-{'id','manager','check_cycle','inspection_end','service_date','mileage','service_km'}:raise ValueError('养护设置不能修改使用权限或保单')
     if 'manager' in x:
      if x['manager'] and not business.person(x['manager']):raise ValueError('维护负责人无效')
      v['manager']=x['manager']
     if 'check_cycle' in x:
      if x['check_cycle'] not in ('','每月1-15号检查并跟进','每月15-30号检查并跟进'):raise ValueError('验车周期无效')
      v['check_cycle']=x['check_cycle'] or None
     for k in ('inspection_end','service_date'):
      if k in x:
       val=x[k] or None
       if val:dt.date.fromisoformat(val)
       v[k]=val
     for k in ('mileage','service_km'):
      if k in x:
       if k=='mileage' and mileage.enabled(v):raise ValueError('累计里程请通过每周实车核对登记')
       val=int(x[k]) if x[k] not in ('',None) else None
       if val is not None and (val<0 or k=='mileage' and v.get('mileage') is not None and val<v['mileage']):raise ValueError('里程无效或低于上次记录')
       v[k]=val
    else:
     if set(x)-{'id','insurance_start','insurance_end'}:raise ValueError('保险设置不能修改其他资料')
     if v['kind']=='bike' or v.get('insurance_source')=='policies':raise ValueError('已有正式保单时请通过保单核验更新')
     for k in ('insurance_start','insurance_end'):
      if k in x:
       val=x[k] or None
       if val:dt.date.fromisoformat(val)
       v[k]=val
     if v.get('insurance_start') and v.get('insurance_end') and v['insurance_start']>=v['insurance_end']:raise ValueError('保险起止日期无效')
    c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']));log(c,name,path.rsplit('/',1)[-1],{'id':v['id'],'fields':sorted(set(x)-{'id'})});result={}
   elif path=='/api/vehicle':
    v=vehicle(c,x.get('id'));people=users();au=x.get('authorized',v.get('authorized',[]));manager=x.get('manager',v.get('manager',''))
    if not isinstance(au,list) or any(fleet_access(people.get(n))!='rw' for n in au) or manager and fleet_access(people.get(manager))!='rw':raise ValueError('员工选择无效')
    mode=x.get('authorization_mode', ('individual' if au else 'shared') if 'authorized' in x else authorization_mode(v))
    if mode not in ('shared','individual'):raise ValueError('授权方式无效')
    v.update(authorized=sorted(set(au)),authorization_mode=mode,manager=manager,enabled=x.get('enabled',v['enabled']) is True,verified=x.get('verified',v['verified']) is True)
    if v['enabled'] and any(not business.person(n) for n in au):raise ValueError('授权人员必须有有效员工账号及写入权限')
    if v['enabled'] and (not v['verified'] or not any(authorized(c,v,n) for n in people)):raise ValueError('开放前须确认使用条件并设置驾驶授权')
    if 'check_cycle' in x:
     val=x['check_cycle']; allowed=('', '每月1-15号检查并跟进','每月15-30号检查并跟进')
     if val not in allowed:raise ValueError('验车周期无效')
     v['check_cycle']=val or None
    if not business.finance(u) and set(x)&{'insurance_start','insurance_end'}:raise ValueError('仅财务或管理层可修改保险')
    for k in ('insurance_start','insurance_end','inspection_end','service_date'):
     if k not in x or k.startswith('insurance_') and v.get('insurance_source')=='policies':continue
     val=x.get(k) or None
     if val:dt.date.fromisoformat(val)
     v[k]=val
    for k in ('mileage','service_km'):
     if k not in x:continue
     if k=='mileage' and mileage.enabled(v):raise ValueError('累计里程请通过每周实车核对登记')
     val=x.get(k);v[k]=int(val) if val not in ('',None) else None
     if v[k] is not None and v[k]<0:raise ValueError('里程无效')
    if v['insurance_start'] and v['insurance_end'] and v['insurance_start']>v['insurance_end']:raise ValueError('保险起止日期无效')
    if v['enabled']:
     allowed=[n for n in people if authorized(c,v,n)]
     why=blocked(c,v,allowed[0])
     if why:raise ValueError(why)
    c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']));log(c,name,'vehicle',{'id':v['id']});result={}
   elif path=='/api/close':
    r=c.execute('SELECT * FROM issues WHERE id=? AND status=\'open\'',(x.get('id'),)).fetchone();desc=str(x.get('result','')).strip()
    if not r or not desc or (r['kind']=='安全' and x.get('verified') is not True):raise ValueError('请核实实际安全情况并填写结果')
    if vehicle(c,r['vehicle']).get('key_issue_id')==r['id']:raise ValueError('请通过钥匙位置确认实际找回位置')
    c.execute("UPDATE issues SET status='closed',result=?,closed=? WHERE id=?",(desc[:1000],stamp(),r['id']));log(c,name,'close',{'id':r['id']});result={}
   elif path=='/api/doc':
    v=vehicle(c,x.get('vehicle'));namefile=pathlib.Path(str(x.get('name',''))).name;ext=pathlib.Path(namefile).suffix.lower()
    if ext not in ('.pdf','.jpg','.jpeg','.png','.zip','.webp'):raise ValueError('不支持的档案格式')
    try:content=base64.b64decode(x.get('data',''),validate=True)
    except:raise ValueError('文件编码错误')
    if not 0<len(content)<=10_000_000:raise ValueError('文件大小不正确')
    sig={'.pdf':b'%PDF','.jpg':b'\xff\xd8','.jpeg':b'\xff\xd8','.png':b'\x89PNG','.zip':b'PK','.webp':b'RIFF'}[ext]
    if not content.startswith(sig) or (ext=='.webp' and (len(content)<16 or content[8:12]!=b'WEBP' or int.from_bytes(content[4:8],'little')+8!=len(content))):raise ValueError('文件类型不匹配')
    import document_images
    result=document_images.save(c,v,name,namefile,ext,content,x)
   elif path=='/api/check':
    v=vehicle(c,x.get('vehicle'));m=x.get('mileage');m=int(m) if m not in (None,'') else None
    if m is not None and mileage.enabled(v):raise ValueError('累计里程请通过每周实车核对登记')
    if m is not None and (m<0 or v.get('mileage') is not None and m<v['mileage']):raise ValueError('里程不能低于上次记录')
    if m is not None:v['mileage']=m;c.execute('UPDATE vehicles SET data=? WHERE id=?',(dump(v),v['id']))
    c.execute('INSERT INTO checks VALUES(?,?,?,?,?,?)',(secrets.token_hex(12),v['id'],name,stamp(),m,str(x.get('note',''))[:1000]));log(c,name,'check',{'id':v['id']});result={}
   else:raise ValueError('未知操作')
  if path=='/api/doc':
   import document_images
   document_images.cleanup()
  self.send(200,{'ok':True,**result})
if __name__=='__main__':
 init();ThreadingHTTPServer(('127.0.0.1',int(os.getenv('FLEET_PORT','9011'))),HTTP).serve_forever()
