"""Manual odometer readings, weekly physical checks, and asynchronous route estimates."""
import datetime as dt, json, math, os, re, secrets, urllib.parse, urllib.request
import app, places


def init(c):
    c.execute('''CREATE TABLE IF NOT EXISTS mileage_readings(id TEXT PRIMARY KEY,vehicle TEXT NOT NULL,booking TEXT,kind TEXT NOT NULL,person TEXT NOT NULL,at TEXT NOT NULL,km INTEGER NOT NULL,previous_id TEXT,delta INTEGER)''')
    c.execute('CREATE INDEX IF NOT EXISTS mileage_vehicle_at ON mileage_readings(vehicle,at)')
    c.execute('CREATE UNIQUE INDEX IF NOT EXISTS mileage_booking_kind ON mileage_readings(booking,kind) WHERE booking IS NOT NULL')
    c.execute('''CREATE TABLE IF NOT EXISTS mileage_routes(booking TEXT PRIMARY KEY,origin TEXT,destinations TEXT,parking TEXT,status TEXT NOT NULL,metres INTEGER,actual_km INTEGER,reason TEXT,updated TEXT NOT NULL)''')
    c.execute("INSERT OR IGNORE INTO settings VALUES('mileage_started',?)",(app.stamp(),))


def enabled(v): return v['kind']!='bike'

def parse_km(value):
    if isinstance(value,bool) or not re.fullmatch(r'[0-9]{1,7}',str(value or '') if value!=0 else '0'):
        raise ValueError('请输入仪表盘累计里程（整数公里）')
    return int(value)

def latest(c,vid,kind=None):
    return c.execute('SELECT * FROM mileage_readings WHERE vehicle=?'+(' AND kind=?' if kind else '')+' ORDER BY at DESC,rowid DESC LIMIT 1',(vid,kind) if kind else (vid,)).fetchone()

def issue(c,vid,ref,description,person,kind="里程"):
    iid='mileage-'+ref
    c.execute('INSERT OR IGNORE INTO issues VALUES(?,?,?,?,?,?,?,?,?)',(iid,vid,kind,description,person,app.stamp(),'open','',''))

def reading(c,v,person,kind,value,booking=None):
    if not enabled(v):return None
    km=parse_km(value);prev=latest(c,v['id']);delta=km-prev['km'] if prev else None
    rid=secrets.token_hex(12);now=app.stamp()
    # An independent physical check can correct an erroneous earlier self-report;
    # preserve both originals and flag the discrepancy instead of destroying evidence.
    if delta is not None and delta<0 and kind=='start':raise ValueError('里程低于上次登记，请核实；确有异常请联系管理员核对')
    c.execute('INSERT INTO mileage_readings VALUES(?,?,?,?,?,?,?,?,?)',(rid,v['id'],booking,kind,person,now,km,prev['id'] if prev else None,delta))
    if kind=='start' and delta is not None and delta>0:
        issue(c,v['id'],rid,f'未登记里程 {delta} km（上次 {prev["km"]}，本次出车 {km}），请核实期间用车',person)
    if kind=='weekly' and delta not in (None,0):
        issue(c,v['id'],rid,f'实车核对差异 {delta:+d} km（系统 {prev["km"]}，实车 {km}），请核实',person)
    if kind=='return' and delta is not None and delta<0:
        issue(c,v['id'],rid,f'还车里程倒退 {abs(delta)} km，请核实登记错误或仪表异常',person)
    if not prev and kind=='start' and v.get('mileage') is not None and km!=v['mileage']:
        issue(c,v['id'],rid,f'首次出车里程与旧台账不同（旧 {v["mileage"]}，本次 {km}），请首次实车核对',person,'里程资料')
    if not prev and kind=='weekly' and v.get('mileage') is not None and km!=v['mileage']:
        issue(c,v['id'],rid,f'首次实车核对：旧台账 {v["mileage"]} km，实车 {km} km（历史差异待核实）',person)
    v['mileage']=km
    c.execute('UPDATE vehicles SET data=? WHERE id=?',(app.dump(v),v['id']))
    app.log(c,person,'mileage_'+kind,{'vehicle':v['id'],'reading':rid,'booking':booking,'km':km,'previous':prev['id'] if prev else None})
    return km

def destination_list(value):
    if not isinstance(value,str) or len(value)>800:raise ValueError('目的地格式无效')
    items=[x.strip() for x in value.splitlines() if x.strip()]
    if len(items)>8 or any(len(x)>200 for x in items):raise ValueError('最多8个目的地，每个200字以内')
    return items

def prepare(c,v,bid,person,km,addresses,origin=""):
    if not enabled(v):return
    reading(c,v,person,'start',km,bid)
    c.execute('INSERT INTO mileage_routes VALUES(?,?,?,?,?,?,?,?,?)',(bid,places.snapshot(c,origin or v.get('parking_ref') or v.get('parking') or ''),app.dump([places.snapshot(c,a) for a in destination_list(addresses)]),None,'open',None,None,'',app.stamp()))

def finish(c,v,b,person,km,parking,extra=''):
    if not enabled(v):return
    end=reading(c,v,person,'return',km,b['id']);start=c.execute("SELECT km FROM mileage_readings WHERE booking=? AND kind='start'",(b['id'],)).fetchone()
    row=c.execute('SELECT * FROM mileage_routes WHERE booking=?',(b['id'],)).fetchone()
    if not start or not row or end<start['km']:
        issue(c,v['id'],b['id'],'本次用车里程无法完整核算（出车记录缺失或里程倒退），请核实',person)
        c.execute("UPDATE mileage_routes SET status='unverified',reason='起止里程不完整',updated=? WHERE booking=?",(app.stamp(),b['id']))
        return
    dest=json.loads(row['destinations'])+[places.snapshot(c,a) for a in destination_list(extra)]
    if len(dest)>8:raise ValueError('最多8个目的地')
    c.execute("UPDATE mileage_routes SET destinations=?,parking=?,actual_km=?,status='pending',updated=? WHERE booking=?",(app.dump(dest),parking,end-start['km'],app.stamp(),b['id']))

def weekly_due(c,v):
    r=latest(c,v['id'],'weekly')
    if r:return (app.parse(r['at']).date()+dt.timedelta(days=7)).isoformat()
    return c.execute("SELECT value FROM settings WHERE key='mileage_started'").fetchone()[0][:10]

def state(c,v):
    if not enabled(v):return {'mileage_required':False}
    r=latest(c,v['id']);a=latest(c,v['id'],'weekly')
    return {'mileage_required':True,'last_mileage':r['km'] if r else None,'last_weekly':a['at'] if a else None,'weekly_due':weekly_due(c,v)}

def amap(path,params):
    key=os.getenv('FLEET_AMAP_KEY','').strip()
    if not key:raise ValueError('高德接口未配置')
    url='https://restapi.amap.com/'+path+'?'+urllib.parse.urlencode(dict(params,key=key))
    try:
        with urllib.request.urlopen(url,timeout=8) as r:j=json.load(r)
    except Exception:raise ValueError('高德接口暂不可用') from None
    if j.get('status')!='1':raise ValueError('高德接口未成功返回')
    return j

def coordinate(address):
    with app.db() as c:p=places.resolve(c,address)
    if p:return p['location']
    aliases=json.loads(os.getenv('FLEET_AMAP_LOCATIONS_JSON','{}'))
    if address in aliases:address=aliases[address]
    if not address or not isinstance(address,str):raise ValueError('缺少已确认的出发地或目的地')
    if re.fullmatch(r'-?\d{1,3}(?:\.\d+)?,-?\d{1,2}(?:\.\d+)?',address):return address
    # Avoid guessing company aliases and ambiguous city-only results.
    if address in ('公司主楼','恩万2号库','公司','其他','未确认','未定位'):raise ValueError('内部停车位置尚未配置实际地址')
    j=amap('v3/geocode/geo',{'address':address});r=j.get('geocodes',[])
    if len(r)!=1 or r[0].get('level') in ('国家','省','市','区县','乡镇','村庄','未知') or not isinstance(r[0].get('location'),str):raise ValueError('地址无法唯一定位')
    return r[0]['location']

def estimate(row):
    destinations=json.loads(row['destinations'])
    if not row['origin'] or not row['parking'] or not destinations:raise ValueError('出发地、目的地或还车地点待补')
    # Origin and return must be selected POIs or explicitly configured aliases.
    aliases=json.loads(os.getenv('FLEET_AMAP_LOCATIONS_JSON','{}'))
    for endpoint in (row['origin'],row['parking']):
        with app.db() as c:confirmed=places.resolve(c,endpoint)
        if not confirmed and endpoint not in aliases:raise ValueError('停车地点尚未确认坐标')
    pts=[coordinate(x) for x in [row['origin'],*destinations,row['parking']]]
    total=0
    for a,b in zip(pts,pts[1:]):
        if a==b:continue
        j=amap('v3/direction/driving',{'origin':a,'destination':b,'strategy':0,'extensions':'base'})
        p=j.get('route',{}).get('paths',[])
        if not p:raise ValueError('无法规划驾车路线')
        total+=int(p[0]['distance'])
    if total<=0:raise ValueError('规划里程为零，需核实地址')
    return total

def process_routes(limit=5):
    # Network requests are deliberately outside SQLite write transactions.
    with app.db() as c:rows=[dict(r) for r in c.execute("SELECT r.*,b.vehicle,b.person FROM mileage_routes r JOIN bookings b ON b.id=r.booking WHERE r.status='pending' ORDER BY r.updated LIMIT ?",(limit,))]
    for r in rows:
        try:
            with app.db() as c:v=app.vehicle(c,r['vehicle'])
            if v['kind']=='truck':raise ValueError('货车路线需要核实货车限行规则')
            metres=estimate(r);reason='';status='normal' if r['actual_km']*10000<=metres*11 else 'excess'
        except (ValueError,TypeError,KeyError,OverflowError):metres=None;reason='路线待核实（地址或地图服务不可用）';status='unverified'
        with app.db(True) as c:
            changed=c.execute("UPDATE mileage_routes SET metres=?,status=?,reason=?,updated=? WHERE booking=? AND status='pending' AND updated=?",(metres,status,reason,app.stamp(),r['booking'],r['updated'])).rowcount
            if not changed:continue
            iid='mileage-'+r['booking']+'-route'
            if status=='normal':
                c.execute("UPDATE issues SET status='closed',result='重新核算在合理范围内',closed=? WHERE id=? AND status='open'",(app.stamp(),iid))
            if status=='excess':
                excess=r['actual_km']-metres*1.1/1000
                issue(c,r['vehicle'],r['booking']+'-route',f'本次用车 {r["actual_km"]} km，规划 {metres/1000:.1f} km，超出10%范围 {excess:.1f} km，待核实',r['person'])
                c.execute("UPDATE issues SET kind='里程',description=?,status='open',result='',closed='' WHERE id=?",(f'本次用车 {r["actual_km"]} km，规划 {metres/1000:.1f} km，超出10%范围 {excess:.1f} km，待核实',iid))
            elif status=='unverified':
                issue(c,r['vehicle'],r['booking']+'-route',reason,r['person'],'里程资料')
                c.execute("UPDATE issues SET kind='里程资料',description=?,status='open',result='',closed='' WHERE id=?",(reason,iid))
