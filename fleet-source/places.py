"""AMap-backed place picker. The provider key stays on the server."""
import base64, hashlib, hmac, json, math, os, re, time
import app

REF = re.compile(r'@place:([0-9a-f]{32})')

def init(c):
    c.execute('''CREATE TABLE IF NOT EXISTS fleet_places(id TEXT PRIMARY KEY,poi TEXT NOT NULL,name TEXT NOT NULL,address TEXT NOT NULL,location TEXT NOT NULL,created_by TEXT NOT NULL,created TEXT NOT NULL)''')
    c.execute('''CREATE TABLE IF NOT EXISTS fleet_recent(person TEXT NOT NULL, id TEXT NOT NULL, used TEXT NOT NULL, PRIMARY KEY(person,id))''')
    c.execute('''CREATE TABLE IF NOT EXISTS fleet_favorites(id TEXT PRIMARY KEY,alias TEXT NOT NULL UNIQUE,person TEXT NOT NULL,created TEXT NOT NULL)''')

def text(v,n):
    return v.strip()[:n] if isinstance(v,str) else ''

def location(v):
    if not isinstance(v,str) or not re.fullmatch(r'-?\d{1,3}(?:\.\d+)?,-?\d{1,2}(?:\.\d+)?',v): return ''
    a,b=map(float,v.split(','))
    return f'{a:.6f},{b:.6f}' if -180<=a<=180 and -90<=b<=90 and math.isfinite(a) and math.isfinite(b) else ''

def sign(raw):
    key=os.getenv('FLEET_AMAP_KEY','').strip()
    if not key: raise ValueError('地图服务尚未配置')
    return hmac.new(key.encode(),b'fleet-place-v1:'+raw,hashlib.sha256).hexdigest()

def token(p,person):
    raw=json.dumps([p,person,int(time.time())+600],ensure_ascii=False,separators=(',',':')).encode()
    return base64.urlsafe_b64encode(raw).decode()+'.'+sign(raw)

def search(keyword,city,person):
    import mileage
    keyword=text(keyword,100); city=text(city,40)
    if len(keyword)<2: return []
    params={'keywords':keyword,'city':city or '任丘市','citylimit':'true','datatype':'poi'}
    j=mileage.amap('v3/assistant/inputtips',params)
    out=[];seen=set()
    for p in j.get('tips',[]):
        if not isinstance(p,dict):continue
        loc=location(p.get('location')); poi=text(p.get('id'),80); name=text(p.get('name'),100)
        if not loc or not poi or not name or poi in seen:continue
        seen.add(poi); data=dict(poi=poi,name=name,address=text(' '.join(x for x in [text(p.get('district'),100),text(p.get('address'),160)] if x),220),location=loc)
        out.append(data|{'token':token(data,person)})
        if len(out)>=12:break
    return out

def touch(c,ref,person):
    if not REF.fullmatch(ref or ''):return
    c.execute("INSERT INTO fleet_recent VALUES(?,?,?) ON CONFLICT(person,id) DO UPDATE SET used=excluded.used",(person,ref[7:],app.stamp()))

def add_favorite(c,ref,person):
    p=get(c,ref)
    if not p:raise ValueError('请选择高德地点')
    existing=c.execute('SELECT f.id FROM fleet_favorites f JOIN fleet_places p ON p.id=f.id WHERE p.poi=?',(p['poi'],)).fetchone()
    if not existing:
        # Retain legacy alias column for backwards compatibility only. Use opaque id, never an alias.
        c.execute('INSERT INTO fleet_favorites VALUES(?,?,?,?)',(ref[7:],ref,person,app.stamp()))
        app.log(c,person,'place_favorite',{'id':ref[7:]})
    return get(c,ref)

def select(c,x,person,admin=False):
    try:
        a,b=x['token'].split('.',1);raw=base64.urlsafe_b64decode(a.encode())
        if not hmac.compare_digest(sign(raw),b):raise ValueError()
        p,who,expires=json.loads(raw)
        if who!=person or expires<int(time.time()) or not location(p['location']):raise ValueError()
    except Exception:raise ValueError('地点选择已失效，请重新搜索') from None
    # Immutable POI snapshots; updated provider names/coordinates never rewrite past routes.
    pid=hashlib.sha256(json.dumps(p,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:32]
    c.execute('INSERT OR IGNORE INTO fleet_places VALUES(?,?,?,?,?,?,?)',(pid,p['poi'],p['name'],p['address'],p['location'],person,app.stamp()))
    ref='@place:'+pid
    touch(c,ref,person)
    if x.get('favorite') is True:
        if not admin:raise ValueError('公司常用地点由管理员维护')
        return add_favorite(c,ref,person)
    return get(c,ref)

def get(c,ref):
    m=REF.fullmatch(ref or '')
    if not m:return None
    r=c.execute('SELECT p.*,EXISTS(SELECT 1 FROM fleet_favorites f JOIN fleet_places fp ON fp.id=f.id WHERE fp.poi=p.poi) AS favorite FROM fleet_places p WHERE p.id=?',(m.group(1),)).fetchone()
    if not r:raise ValueError('地点不存在，请重新选择')
    return {k:r[k] for k in ('name','address','location','poi')}|{'favorite':bool(r['favorite']),'ref':ref}

def favorites(c):
    rows=c.execute('SELECT f.id,p.poi FROM fleet_favorites f JOIN fleet_places p ON p.id=f.id ORDER BY p.name,f.created DESC').fetchall();seen=set();out=[]
    for r in rows:
        if r['poi'] not in seen:out.append(get(c,'@place:'+r['id']));seen.add(r['poi'])
    return out

def recent(c,person):
    rows=c.execute('SELECT r.id,p.poi FROM fleet_recent r JOIN fleet_places p ON p.id=r.id WHERE r.person=? ORDER BY r.used DESC LIMIT 100',(person,)).fetchall();seen=set();out=[]
    for r in rows:
        if r['poi'] not in seen:
            out.append(get(c,'@place:'+r['id'])|{'recent':True});seen.add(r['poi'])
        if len(out)>=12:break
    return out

def resolve(c,value):
    """Old internal aliases may be bound by saving a favorite with the same name."""
    if not isinstance(value,str):raise ValueError('地点格式错误')
    if value.startswith('@place:'):return get(c,value)
    # Only legacy aliases that were explicitly bound before this release may resolve.
    r=c.execute('SELECT id FROM fleet_favorites WHERE alias=? AND alias NOT LIKE \"@place:%\"',(value,)).fetchone()
    return get(c,'@place:'+r['id']) if r else None

def snapshot(c,value):
    p=resolve(c,value)
    return p['ref'] if p else value

def label(c,value):
    p=resolve(c,value)
    return p['name'] if p else value
