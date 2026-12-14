"""Business state transitions. Model outputs are proposals, never authority."""
import local_storage, insurance
import app, re, datetime as dt, json, hashlib, pathlib, base64, os, secrets, decimal, shutil, unicodedata
from app import now,stamp,dump,parse,vehicle,log,DATA,ROOT

def ident():return secrets.token_hex(12)
def need(ok,msg):
 if not ok:raise ValueError(msg)
def text(x,n=1000):return str(x or '').strip()[:n]
def finance(u):return bool(u.get('real_admin',False) or u.get('finance',False))
def person(n):
 return app.fleet_access(app.users().get(n))=='rw'
def row(c,table,i):
 r=c.execute(f'SELECT * FROM {table} WHERE id=?',(i,)).fetchone();need(r,'记录不存在');return dict(r)
def init(c):
 c.executescript('''CREATE TABLE IF NOT EXISTS drivers(id TEXT PRIMARY KEY,booking TEXT,person TEXT,at TEXT,recorded TEXT,by_person TEXT,confirmed INTEGER DEFAULT 1);
 CREATE UNIQUE INDEX IF NOT EXISTS driver_time ON drivers(booking,at);
 CREATE TABLE IF NOT EXISTS custody(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,location TEXT,holder TEXT,status TEXT,updated TEXT);
 CREATE TABLE IF NOT EXISTS loans(id TEXT PRIMARY KEY,asset TEXT,person TEXT,out_at TEXT,due TEXT,back_at TEXT,location TEXT,by_person TEXT);
 CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,status TEXT,data TEXT,created TEXT,updated TEXT,owner TEXT);
 CREATE TABLE IF NOT EXISTS evidence(id TEXT PRIMARY KEY,case_id TEXT,name TEXT,sha TEXT,category TEXT,created TEXT,by_person TEXT,local_path TEXT,UNIQUE(case_id,sha));
 CREATE TABLE IF NOT EXISTS policies(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,number TEXT,starts TEXT,ends TEXT,premium TEXT,case_id TEXT);
 CREATE TABLE IF NOT EXISTS extra_events(id TEXT PRIMARY KEY,case_id TEXT,at TEXT,actor TEXT,action TEXT,detail TEXT);
 ''')
 for v in app.vehicles(c):
  if v['kind']=='bike':continue
  loc=v.get('registration') or '待核实';status='抵押在银行' if '银行' in loc else '待移交' if loc!='待核实' else '待核实'
  c.execute('INSERT OR IGNORE INTO custody VALUES(?,?,?,?,?,?,?)',('reg-'+v['id'],v['id'],'机动车登记证书',loc,'',status,stamp()))
  c.execute('INSERT OR IGNORE INTO custody VALUES(?,?,?,?,?,?,?)',('lic-'+v['id'],v['id'],'行驶证','待核实','','待核实',stamp()))
 for b in c.execute('SELECT * FROM bookings WHERE started IS NOT NULL').fetchall():
  if not c.execute('SELECT 1 FROM drivers WHERE booking=?',(b['id'],)).fetchone():c.execute('INSERT INTO drivers VALUES(?,?,?,?,?,?,?)',(ident(),b['id'],b['person'],b['started'],b['started'],'系统迁移',1))

def current(c,b):
 r=c.execute('SELECT person FROM drivers WHERE booking=? ORDER BY at DESC LIMIT 1',(b['id'],)).fetchone();return r[0] if r else b['person']
def involved(c,b,n):return b['person']==n or bool(c.execute('SELECT 1 FROM drivers WHERE booking=? AND person=?',(b['id'],n)).fetchone())
def start_driver(c,bid,n,t):c.execute('INSERT INTO drivers VALUES(?,?,?,?,?,?,?)',(ident(),bid,n,t,stamp(),n,1))
def event(c,i,n,a,d={}):c.execute('INSERT INTO extra_events VALUES(?,?,?,?,?,?)',(ident(),i,stamp(),n,a,dump(d)));log(c,n,a,{'case':i,**d})
def case_update(c,k,d,status,n,a):
 c.execute('UPDATE cases SET data=?,status=?,updated=? WHERE id=?',(dump(d),status,stamp(),k));event(c,k,n,a)
def norm(s):return re.sub(r'[\s·-]','',unicodedata.normalize('NFKC',str(s)).upper())
def match(c,vid,when):
 # Half-open actual driving intervals. No planned times as confirmed attribution.
 precise='T' in when; low=parse(when) if precise else dt.datetime.fromisoformat(when); high=low+dt.timedelta(minutes=1) if precise else low+dt.timedelta(days=1);out=[]
 for b in c.execute('SELECT * FROM bookings WHERE vehicle=? AND started IS NOT NULL AND started<? AND (returned IS NULL OR returned>?)',(vid,high.isoformat(),low.isoformat())):
  ds=c.execute('SELECT * FROM drivers WHERE booking=? ORDER BY at',(b['id'],)).fetchall(); end=b['returned'] or stamp();
  for j,d in enumerate(ds):
   stop=ds[j+1]['at'] if j+1<len(ds) else end
   if d['at']<high.isoformat() and stop>low.isoformat():out.append({'person':d['person'],'booking':b['id'],'project':json.loads(b['project']),'from':d['at'],'to':stop,'basis':'实际驾驶登记'})
 if out:return out,'exact' if precise and len(out)==1 and out[0]['from']<=low.isoformat() and out[0]['to']>=high.isoformat() else 'ambiguous'
 # Legacy entries preserved as leads only. Unverified aliases and times cannot establish driver.
 v=vehicle(c,vid);day=low.date();legacy=[]
 for h in app.read(ROOT/'seed/history.json'):
  if norm(v['plate']) not in norm(h['sheet']):continue
  try:d=dt.datetime.strptime(h['date'].replace('/','.'),'%Y.%m.%d').date()
  except:continue
  if d==day:legacy.append({'person':text(h['cells'][1] if len(h['cells'])>1 else ''),'source':h,'basis':'旧台账线索，未核实实际驾驶'})
 planned=[{'person':b['person'],'booking':b['id'],'project':json.loads(b['project']),'basis':'仅预约'} for b in c.execute('SELECT * FROM bookings WHERE vehicle=? AND start<? AND end>? AND status IN (\'reserved\',\'expired\')',(vid,high.isoformat(),low.isoformat()))]
 return legacy+planned,'unverified' if legacy or planned else 'none'
def extract(c,raw):
 s=unicodedata.normalize('NFKC',raw);v=[v for v in app.vehicles(c) if v['plate']!='无' and norm(v['plate']) in norm(s)];d=re.search(r'(20\d{2})[年./-](\d{1,2})[月./-](\d{1,2})(?:日)?(?:[ T]*([0-2]?\d)[时:](\d{1,2})(?:分)?)?',s);m=re.search(r'(?:罚款|罚金)\s*[¥￥]?\s*(\d+(?:\.\d{1,2})?)\s*元?',s)
 when=''
 if d:
  try:
   y,mo,da,hh,mm=d.groups();when=dt.date(int(y),int(mo),int(da)).isoformat() if hh is None else dt.datetime(int(y),int(mo),int(da),int(hh),int(mm)).isoformat()
  except ValueError:pass
 return {'vehicle':v[0]['id'] if len(v)==1 else '', 'when':when,'amount':m[1] if m else '', 'description':''}
def amount(v):
 try:d=decimal.Decimal(str(v));need(d.is_finite() and 0<=d<=10000000 and d==d.quantize(decimal.Decimal('.01')),'金额不正确');return str(d.quantize(decimal.Decimal('.01')))
 except (decimal.InvalidOperation,TypeError):raise ValueError('金额不正确')
def decode_file(f):
 need(isinstance(f,dict),'请上传原始凭证');name=pathlib.Path(text(f.get('name'),200)).name;ext=pathlib.Path(name).suffix.lower();sigs={'.pdf':b'%PDF','.jpg':b'\xff\xd8','.jpeg':b'\xff\xd8','.png':b'\x89PNG'};need(ext in sigs,'仅支持PDF/JPG/PNG')
 try:raw=base64.b64decode(f.get('data',''),validate=True)
 except:raise ValueError('文件编码错误')
 need(0<len(raw)<=10_000_000 and raw.startswith(sigs[ext]),'文件类型或大小不正确')
 return name,ext,raw

def file_save(c,i,x,n,category):
 name,ext,raw=decode_file(x.get('file'));sha=hashlib.sha256(raw).hexdigest();existing=c.execute('SELECT id FROM evidence WHERE case_id=? AND sha=?',(i,sha)).fetchone()
 if existing:return existing[0]
 key=ident();local_path=''
 # Only formal insurance PDFs retain original bytes; all other evidence is hash-only.
 if row(c,'cases',i)['kind']=='insurance' and ext=='.pdf':
  p=DATA/'evidence'/i/(sha+ext);local_storage.atomic_bytes(p,raw);need(hashlib.sha256(p.read_bytes()).hexdigest()==sha,'文件保存失败');local_path=str(p.relative_to(DATA))
 c.execute('INSERT INTO evidence VALUES(?,?,?,?,?,?,?,?)',(key,i,name,sha,category,stamp(),n,local_path));return key

def archive(c,i):
 # Local financial archive is the authoritative archive.
 r=row(c,'cases',i);base=DATA/'finance_archive'/r['vehicle']/r['kind']/i;base.mkdir(parents=True,exist_ok=True);files=[]
 for e in c.execute('SELECT * FROM evidence WHERE case_id=?',(i,)):
  if not e['local_path']:
   files.append({'id':e['id'],'sha256':e['sha'],'category':e['category'],'retention':'hash_only'});continue
  src=DATA/e['local_path'];need(src.is_file() and hashlib.sha256(src.read_bytes()).hexdigest()==e['sha'],'凭证缺失或校验失败');dest=base/(e['sha']+src.suffix);local_storage.atomic_bytes(dest,src.read_bytes());need(hashlib.sha256(dest.read_bytes()).hexdigest()==e['sha'],'归档校验失败');files.append({'id':e['id'],'name':e['name'],'sha256':e['sha'],'file':dest.name})
 payload={'case':r,'evidence':files,'events':[dict(e) for e in c.execute('SELECT * FROM extra_events WHERE case_id=? ORDER BY at,rowid',(i,))]};local_storage.atomic_bytes(base/'manifest.json',dump(payload).encode());return str(base.relative_to(DATA))

def state(c,u):
 n=u['name'];cs=[]
 for r in c.execute('SELECT * FROM cases ORDER BY created DESC'):
  k=dict(r);d=json.loads(k['data']);allowed=finance(u) if k['kind'] in ('expense','insurance') else u['admin'] or k['owner']==n or d.get('assigned')==n
  if allowed:
   if k['kind']=='violation' and not u['admin']:d={a:b for a,b in d.items() if a not in ('matches','assignment_reason','dedup')}
   k['data']=d;k['files']=[{a:e[a] for a in ('id','name','category')} for e in c.execute("SELECT * FROM evidence WHERE case_id=? AND local_path!=''",(k['id'],))];cs.append(k)
 return {'cases':cs,'finance':finance(u),'custody':[dict(r) for r in c.execute('SELECT * FROM custody')] if finance(u) else [],'loans':[dict(r) for r in c.execute('SELECT * FROM loans ORDER BY out_at DESC')] if finance(u) else [],'people':[n for n in app.users() if person(n)]}

def mutate(c,path,u,x):
 n=u['name'];a=x.get('action');i=x.get('id');admin=u['admin'];fin=finance(u)
 if path=='/api/handover':
  b=row(c,'bookings',i);need(b['started'] and b['status'] in ('active','returned'),'仅实际用车可交接');need(admin or current(c,b)==n,'仅当前登记驾驶人或管理员可登记');target=text(x.get('person'),100);need(person(target) and target!=current(c,b),'接替人无效');v=vehicle(c,b['vehicle']);need(app.authorized(c,v,target),'接替人员未获得驾驶授权');at=parse(x.get('at') or stamp()).isoformat();last=c.execute('SELECT MAX(at) FROM drivers WHERE booking=?',(i,)).fetchone()[0];need(last<at<=(b['returned'] or stamp()),'交接时间须晚于上一段且不超过实际用车时段');c.execute('INSERT INTO drivers VALUES(?,?,?,?,?,?,?)',(ident(),i,target,at,stamp(),n,1));log(c,n,'handover',{'booking':i,'person':target,'at':at});return {}
 if path=='/api/custody':
  need(fin,'仅财务或管理员可操作');r=row(c,'custody',i);loc=text(x.get('location'),200)
  if a=='locate':
   need(r['status']!='借出' and loc,'请确认实物位置，借出证件须先归还');status='抵押在银行' if x.get('bank') is True else '财务保管' if x.get('finance') is True else '其他位置';c.execute('UPDATE custody SET location=?,holder=?,status=?,updated=? WHERE id=?',(loc,'',status,stamp(),i))
  elif a=='lend':
   p=text(x.get('person'));due=parse(x.get('due'));need(r['status']=='财务保管' and person(p) and due>now(),'仅已交财务且合法的领用人可借出');c.execute('INSERT INTO loans VALUES(?,?,?,?,?,?,?,?)',(ident(),i,p,stamp(),due.isoformat(),None,r['location'],n));c.execute('UPDATE custody SET holder=?,status=?,updated=? WHERE id=?',(p,'借出',stamp(),i))
  elif a=='return':
   need(r['status']=='借出' and loc,'请确认实物已归还及存放位置');need(c.execute('UPDATE loans SET back_at=?,location=? WHERE asset=? AND back_at IS NULL',(stamp(),loc,i)).rowcount==1,'借还记录异常');c.execute('UPDATE custody SET holder=?,status=?,location=?,updated=? WHERE id=?',('','财务保管',loc,stamp(),i))
  else:raise ValueError('未知证件操作')
  log(c,n,'custody_'+a,{'id':i});return {}
 if path=='/api/violation_preview':
  need(admin,'仅管理者可录入');extra=x.get('_fleet_ocr') or {};return {'draft':extract(c,text(x.get('raw'),10000)+'\n'+extra.get('text','')),'error':extra.get('error','')}
 if path=='/api/case':
  if a=='create':
   kind=x.get('kind');need(kind in ('violation','expense','insurance'),'事项类型不正确');need((kind=='expense' and fin) or (kind!='expense' and (admin or (kind=='insurance' and fin))),'无录入权限');v=vehicle(c,x.get('vehicle'));d={};owner=n;status='review';i=ident()
   if kind=='violation':
    raw=text(x.get('raw'),10000);when=text(x.get('when'),30);need(raw or x.get('file') or text(x.get('official'),100),'请填写原始通知、违法编号或选择截图');when=parse(when).isoformat() if 'T' in when else dt.date.fromisoformat(when).isoformat();need(when[:10]<=now().date().isoformat(),'违法时间不能在未来');desc=text(x.get('description'));need(desc,'请核实违法行为');amt=amount(x.get('amount'));official=text(x.get('official'),100);dup=hashlib.sha256((v['id']+'|'+(official or when+'|'+desc+'|'+amt)).encode()).hexdigest();need(not any(json.loads(r[0]).get('dedup')==dup for r in c.execute("SELECT data FROM cases WHERE kind='violation' AND vehicle=?",(v['id'],))),'疑似重复违法记录，请核对原记录');matches,basis=match(c,v['id'],when);assigned=matches[0]['person'] if basis=='exact' and person(matches[0]['person']) else '';d={'raw':raw,'when':when,'description':desc,'amount':amt,'official':official,'location':text(x.get('location')),'points':text(x.get('points'),10),'matches':matches,'basis':basis,'assigned':assigned,'dedup':dup};status='driver_confirm' if assigned else 'trace'
   elif kind=='expense':
    b=row(c,'bookings',x.get('booking')) if x.get('booking') else None;need(not b or b['vehicle']==v['id'] and (fin or involved(c,b,n)),'用车关联无效');category=x.get('category');need(category in ('加油','充电','停车','通行','保险','维修保养','年检','其他','待核验'),'费用类别无效');date=dt.date.fromisoformat(x['date']).isoformat() if x.get('date') else '';need(not date or date<=now().date().isoformat(),'费用日期不能在未来');d={'amount':amount(x['amount']) if x.get('amount') not in (None,'') else '', 'category':category,'date':date,'booking':b['id'] if b else '', 'project':json.loads(b['project']) if b else {},'note':text(x.get('note'))}
   else:
    d={'note':text(x.get('note')),'kind':text(x.get('policy_kind')),'number':text(x.get('number')),'starts':text(x.get('starts')),'ends':text(x.get('ends')),'premium':text(x.get('amount'))};need(d['kind'] in ('交强险','商业险','其他'),'险种无效')
   c.execute('INSERT INTO cases VALUES(?,?,?,?,?,?,?,?)',(i,v['id'],kind,status,dump(d),stamp(),stamp(),owner));
   if x.get('file'):file_save(c,i,x,n,'原始资料')
   elif kind=='expense':need(d['category']!='待核验' and d['amount']!='' and d['date'],'无照片时须填写费用类别、金额和日期')
   elif kind=='insurance':raise ValueError('请选择保单PDF或识别照片')
   if x.get('_fleet_ocr') and kind in ('expense','insurance'):
    d['recognition']={**x['_fleet_ocr'],'at':stamp()};c.execute('UPDATE cases SET data=? WHERE id=?',(dump(d),i))
   if kind=='expense':
    hashes=[r[0] for r in c.execute('SELECT sha FROM evidence WHERE case_id=?',(i,))];d['duplicate']=any(c.execute('SELECT 1 FROM evidence e JOIN cases k ON e.case_id=k.id WHERE e.sha=? AND k.kind=\'expense\' AND e.case_id!=?',(h,i)).fetchone() for h in hashes);c.execute('UPDATE cases SET data=? WHERE id=?',(dump(d),i))
   event(c,i,n,'created');return {'id':i}
  r=row(c,'cases',i);d=json.loads(r['data']);k=r['kind'];st=r['status'];need(st not in ('closed','rejected'),'事项已结束')
  if k=='violation':
   if a=='assign':
    need(admin and st in ('trace','dispute','driver_confirm'),'无追溯权限');p=text(x.get('person'));need(person(p) and text(x.get('reason')),'请确认人员及追溯依据');d.update(assigned=p,assignment_reason=text(x.get('reason')));case_update(c,i,d,'driver_confirm',n,a)
   elif a in ('confirm','dispute'):
    need(st=='driver_confirm' and n==d.get('assigned'),'仅关联驾驶人可确认');d['driver_reply']=text(x.get('reason'));case_update(c,i,d,'handling' if a=='confirm' else 'dispute',n,a)
   elif a=='proof':
    need(st=='handling' and (admin or n==d.get('assigned')),'尚未确认驾驶人');need(x.get('file') or text(x.get('proof_note')),'请填写处理说明或选择凭证')
    if x.get('file'):file_save(c,i,x,n,'处理凭证')
    d['proof_note']=text(x.get('proof_note'));case_update(c,i,d,'proof_review',n,a)
   elif a=='finish':
    need(admin and st=='proof_review' and x.get('verified') is True,'请核验官方处理结果');d['resolution']=text(x.get('reason'));need(d['resolution'],'请说明处理结果');case_update(c,i,d,'closed',n,a);d['archive']=archive(c,i);c.execute('UPDATE cases SET data=? WHERE id=?',(dump(d),i))
   else:raise ValueError('未知违法操作')
  elif k in ('expense','insurance'):
   need(fin and st=='review','仅财务审核');
   if a=='reject':need(text(x.get('reason')),'请注明原因');d['reason']=text(x.get('reason'));case_update(c,i,d,'rejected',n,a)
   elif a=='finish':
    need(x.get('verified') is True,'请核验凭证');
    if k=='expense':
     d['amount']=amount(x.get('amount',d['amount']));d['category']=x.get('category',d['category']);need(d['category'] in ('加油','充电','停车','通行','保险','维修保养','年检','其他'),'请核实费用类别');d['date']=dt.date.fromisoformat(x.get('date',d['date'])).isoformat();need(d['date']<=now().date().isoformat(),'费用日期不能在未来');need(not d.get('duplicate') or text(x.get('reason')),'重复单据须说明核验依据');d['review_note']=text(x.get('reason'))
    else:
     for key in ('kind','number','starts','ends','premium'):
      if key in x:d[key]=text(x[key]);
     start,end=parse(d['starts']),parse(d['ends']);need(start<end and d['number'] and d['kind'] in ('交强险','商业险','其他'),'保单信息无效');d['premium']=amount(d['premium']);need(not c.execute('SELECT 1 FROM policies WHERE vehicle=? AND kind=? AND number=?',(r['vehicle'],d['kind'],d['number'])).fetchone(),'保单已存在');c.execute('INSERT INTO policies VALUES(?,?,?,?,?,?,?,?)',(ident(),r['vehicle'],d['kind'],d['number'],start.isoformat(),end.isoformat(),d['premium'],i))
    d['finance_received']=True;d['verified_by']=n;d['verified_at']=stamp()
    case_update(c,i,d,'closed',n,a);d['archive']=archive(c,i);c.execute('UPDATE cases SET data=? WHERE id=?',(dump(d),i))
    if k=='insurance':insurance.refresh(c,stamp(),r['vehicle'])
   else:raise ValueError('未知审核操作')
  return {}
 raise ValueError('未知业务操作')
