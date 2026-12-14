"""Manual odometer readings, weekly physical checks, and asynchronous route estimates."""
import datetime as dt, json, math, os, re, secrets, urllib.parse, urllib.request
import app, places


def init(c):
    c.execute('''CREATE TABLE IF NOT EXISTS mileage_readings(id TEXT PRIMARY KEY,vehicle TEXT NOT NULL,booking TEXT,kind TEXT NOT NULL,person TEXT NOT NULL,at TEXT NOT NULL,km INTEGER NOT NULL,previous_id TEXT,delta INTEGER)''')
    c.execute('CREATE INDEX IF NOT EXISTS mileage_vehicle_at ON mileage_readings(vehicle,at)')
    c.execute('CREATE UNIQUE INDEX IF NOT EXISTS mileage_booking_kind ON mileage_readings(booking,kind) WHERE booking IS NOT NULL')
    c.execute('''CREATE TABLE IF NOT EXISTS mileage_routes(booking TEXT PRIMARY KEY,origin TEXT,destinations TEXT,parking TEXT,status TEXT NOT NULL,metres INTEGER,actual_km INTEGER,reason TEXT,updated TEXT NOT NULL)''')
    # Sidecar metadata keeps the V1.2.1 core tables insert-compatible on rollback.
    c.execute('CREATE TABLE IF NOT EXISTS mileage_reading_flags(id TEXT PRIMARY KEY,accepted INTEGER NOT NULL)')
    c.execute("CREATE TABLE IF NOT EXISTS mileage_route_meta(booking TEXT PRIMARY KEY,original TEXT,extra TEXT NOT NULL DEFAULT '[]',attempts INTEGER NOT NULL DEFAULT 0,retry_at TEXT,reviewed INTEGER NOT NULL DEFAULT 0)")
    c.execute('CREATE VIEW IF NOT EXISTS mileage_reading_details AS SELECT r.*,r.rowid AS rid_order,COALESCE(f.accepted,1) AS accepted FROM mileage_readings r LEFT JOIN mileage_reading_flags f ON f.id=r.id')
    c.execute("CREATE VIEW IF NOT EXISTS mileage_route_details AS SELECT r.*,m.original,COALESCE(m.extra,'[]') AS extra,COALESCE(m.attempts,0) AS attempts,m.retry_at,COALESCE(m.reviewed,0) AS reviewed FROM mileage_routes r LEFT JOIN mileage_route_meta m ON m.booking=r.booking")
    c.execute("CREATE TABLE IF NOT EXISTS mileage_start_baselines(booking TEXT PRIMARY KEY,km INTEGER,source TEXT NOT NULL,reading_id TEXT,at TEXT)")
    c.execute("INSERT OR IGNORE INTO settings VALUES('mileage_started',?)",(app.stamp(),))


def enabled(v): return v['kind']!='bike'

def parse_km(value):
    if isinstance(value,bool) or not re.fullmatch(r'[0-9]{1,7}',str(value or '') if value!=0 else '0'):
        raise ValueError('请输入仪表盘累计里程（整数公里）')
    return int(value)

def latest(c,vid,kind=None):
    return c.execute('SELECT * FROM mileage_reading_details WHERE vehicle=? AND accepted=1'+(' AND kind=?' if kind else '')+' ORDER BY at DESC,rid_order DESC LIMIT 1',(vid,kind) if kind else (vid,)).fetchone()

def issue(c,vid,ref,description,person,kind="里程"):
    iid='mileage-'+ref
    c.execute('INSERT OR IGNORE INTO issues VALUES(?,?,?,?,?,?,?,?,?)',(iid,vid,kind,description,person,app.stamp(),'open','',''))

def reading(c,v,person,kind,value,booking=None,active=False):
    if not enabled(v):return None
    km=parse_km(value);prev=latest(c,v['id']);delta=km-prev['km'] if prev else None
    rid=secrets.token_hex(12);now=app.stamp()
    # An independent physical check can correct an erroneous earlier self-report;
    # preserve both originals and flag the discrepancy instead of destroying evidence.
    if delta is not None and delta<0 and kind=='start':raise ValueError('里程低于上次登记，请核实；确有异常请联系管理员核对')
    accepted=not (kind=='return' and delta is not None and delta<0)
    c.execute('INSERT INTO mileage_readings VALUES(?,?,?,?,?,?,?,?,?)',(rid,v['id'],booking,kind,person,now,km,prev['id'] if prev else None,delta))
    c.execute('INSERT INTO mileage_reading_flags VALUES(?,?)',(rid,int(accepted)))
    if kind=='start' and delta is not None and delta>0:
        issue(c,v['id'],rid,f'未登记里程 {delta} km（上次 {prev["km"]}，本次出车 {km}），请核实期间用车',person)
    if kind=='weekly' and delta not in (None,0) and (not active or delta<0):
        issue(c,v['id'],rid,f'实车核对差异 {delta:+d} km（系统 {prev["km"]}，实车 {km}），请核实',person)
    if kind=='return' and delta is not None and delta<0:
        issue(c,v['id'],rid,f'还车里程倒退 {abs(delta)} km，请核实登记错误或仪表异常',person)
    if not prev and kind=='start' and v.get('mileage') is not None and km!=v['mileage']:
        issue(c,v['id'],rid,f'首次出车里程与旧台账不同（旧 {v["mileage"]}，本次 {km}），请首次实车核对',person,'里程资料')
    if not prev and kind=='weekly' and v.get('mileage') is not None and km!=v['mileage']:
        issue(c,v['id'],rid,f'首次实车核对：旧台账 {v["mileage"]} km，实车 {km} km（历史差异待核实）',person)
    if accepted:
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
    known=places.snapshot(c,v.get('parking_ref') or v.get('parking') or '')
    requested=places.snapshot(c,origin or '')
    if places.REF.fullmatch(known or ''):
        if requested and requested!=known:raise ValueError('出发地已确认，如有变化请管理员核实停车位置')
        origin=known
    else:origin=requested or known
    dest=[places.snapshot(c,a) for a in destination_list(addresses)]
    if not dest:dest=['未定位']
    # Freeze the last accepted reading without claiming an on-site measurement.
    prev=latest(c,v['id']);baseline=prev['km'] if prev else v.get('mileage')
    if isinstance(baseline,bool) or not isinstance(baseline,int) or baseline<0:baseline=None
    source=prev['kind'] if prev else ('legacy' if baseline is not None else 'unknown')
    c.execute('INSERT INTO mileage_start_baselines VALUES(?,?,?,?,?)',(bid,baseline,source,prev['id'] if prev else None,prev['at'] if prev else None))
    if baseline is None or not prev:issue(c,v['id'],bid+'-baseline','出车基准缺少有效实测记录，请管理员核对仪表盘',person,'里程资料')
    original=app.dump({'origin':origin,'destinations':dest})
    c.execute('INSERT INTO mileage_routes VALUES(?,?,?,?,?,?,?,?,?)',(bid,origin,app.dump(dest),None,'open',None,None,'',app.stamp()))
    c.execute('INSERT INTO mileage_route_meta(booking,original) VALUES(?,?)',(bid,original))
    for ref in [origin,*dest]:places.touch(c,ref,person)

def finish(c,v,b,person,km,parking,extra=''):
    if not enabled(v):return
    end=parse_km(km);start=c.execute("SELECT km FROM mileage_readings WHERE booking=? AND kind='start'",(b['id'],)).fetchone()
    baseline=c.execute('SELECT * FROM mileage_start_baselines WHERE booking=?',(b['id'],)).fetchone()
    if not start and baseline and baseline['km'] is not None:start=baseline
    if start and start['km'] is not None and end<start['km']:raise ValueError('还车里程不能低于出车里程，请核对仪表盘累计里程')
    end=reading(c,v,person,'return',end,b['id'])
    row=c.execute('SELECT * FROM mileage_routes WHERE booking=?',(b['id'],)).fetchone()
    places.touch(c,parking,person)
    if not start or not row or (baseline and baseline['source'] in ('legacy','unknown')) or end<start['km'] or not c.execute("SELECT accepted FROM mileage_reading_details WHERE booking=? AND kind='return'",(b['id'],)).fetchone()[0]:
        issue(c,v['id'],b['id'],'本次用车里程无法完整核算（缺少有效出车基准或里程倒退），请核实',person)
        c.execute("UPDATE mileage_routes SET status='unverified',reason='起止里程不完整',updated=? WHERE booking=?",(app.stamp(),b['id']))
        return
    additions=[places.snapshot(c,a) for a in destination_list(extra)]
    # Additions are claims, not automatic authorization to increase the original allowance.
    for ref in additions:places.touch(c,ref,person)
    c.execute("INSERT INTO mileage_route_meta(booking,extra) VALUES(?,?) ON CONFLICT(booking) DO UPDATE SET extra=excluded.extra",(b['id'],app.dump(additions)))
    c.execute("UPDATE mileage_routes SET parking=?,actual_km=?,status='pending',updated=? WHERE booking=?",(parking,end-start['km'],app.stamp(),b['id']))
    if additions:issue(c,v['id'],b['id']+'-extra','途中新增公务地点，待核实后方可调整合理里程',person)

def week_start(day):return day-dt.timedelta(days=day.weekday())
def weekly_due(c,v):
    today=app.now().date();start=week_start(today)
    r=latest(c,v['id'],'weekly')
    return (start+dt.timedelta(days=7) if r and app.parse(r['at']).date()>=start else start).isoformat()

def weekly_required(c,v):
    return enabled(v)  # Include stopped/unopened motor vehicles in physical checks.

def state(c,v):
    if not enabled(v):return {'mileage_required':False}
    r=latest(c,v['id']);a=latest(c,v['id'],'weekly')
    return {'mileage_required':True,'last_mileage':r['km'] if r else v.get('mileage'),'last_mileage_source':r['kind'] if r else 'legacy','last_mileage_at':r['at'] if r else None,'last_weekly':a['at'] if a else None,'weekly_due':weekly_due(c,v),'weekly_required':weekly_required(c,v)}

class MapTemporary(ValueError):pass

def amap(path,params):
    key=os.getenv('FLEET_AMAP_KEY','').strip()
    if not key:raise MapTemporary('高德接口未配置')
    url='https://restapi.amap.com/'+path+'?'+urllib.parse.urlencode(dict(params,key=key))
    try:
        with urllib.request.urlopen(url,timeout=8) as r:j=json.load(r)
    except Exception:raise MapTemporary('高德接口暂不可用') from None
    if j.get('status')!='1':raise MapTemporary('高德接口未成功返回')
    return j

def coordinate(address):
    with app.db() as c:p=places.resolve(c,address)
    if p:return p['location']
    raise ValueError('地点尚未通过高德确认')

def estimate_details(row,geometry=False):
    destinations=json.loads(row['destinations'])
    if not row['origin'] or not row['parking'] or not destinations:raise ValueError('出发地、目的地或还车地点待补')
    pts=[coordinate(x) for x in [row['origin'],*destinations,row['parking']]]
    total=0;seconds=0;duration_known=True;outbound_metres=0;outbound_seconds=0;outbound_known=True;lines=[];complete=True
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        if a==b:continue
        j=amap('v3/direction/driving',{'origin':a,'destination':b,'strategy':0,'extensions':'all' if geometry else 'base'})
        p=j.get('route',{}).get('paths',[])
        if not p:raise ValueError('无法规划驾车路线')
        metres=int(p[0]['distance'])
        if metres<0:raise ValueError('规划距离无效')
        total+=metres
        outbound=i<len(pts)-2
        if outbound:outbound_metres+=metres
        try:
            duration=int(p[0]['duration']);assert duration>=0;seconds+=duration
            if outbound:outbound_seconds+=duration
        except (KeyError,TypeError,ValueError,AssertionError):
            duration_known=False
            if outbound:outbound_known=False
        if geometry:
            coords=[places.location(x) for step in p[0].get('steps',[]) for x in str(step.get('polyline','')).split(';')]
            coords=[x for x in coords if x]
            if len(coords)<2:complete=False
            else:lines.extend(coords)
    if total<=0:raise ValueError('规划里程为零，需核实地址')
    result={'metres':total,'seconds':seconds if duration_known else None}
    if geometry:
        result.update(outbound_metres=outbound_metres,outbound_seconds=outbound_seconds if outbound_known else None)
        # AMap static-map overlay is only drawn from returned road geometry, never invented straight lines.
        if complete and len(lines)>=2:
            count=min(110,len(lines));sample=[lines[round(i*(len(lines)-1)/(count-1))] for i in range(count)]
            marks=[f'mid,0x1B8762,A:{pts[0]}']+[f'mid,0x2762B6,{i}:{coord}' for i,coord in enumerate(pts[1:-1],1)]
            result['map_params']={'size':'600*300','traffic':'1','markers':'|'.join(marks),'paths':'5,0x2864C5,0.85,,:'+';'.join(sample)}
    return result

def route_image(params):
    # Static-map permission is optional. Never expose the Web-service key to the browser.
    key=os.getenv('FLEET_AMAP_KEY','').strip()
    if not key or not params:return None
    try:
        import base64
        url='https://restapi.amap.com/v3/staticmap?'+urllib.parse.urlencode(dict(params,key=key))
        with urllib.request.urlopen(url,timeout=4) as r:
            raw=r.read(600001)
        if len(raw)>600000:return None
        mime='image/png' if raw.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if raw.startswith(b'\xff\xd8\xff') else None
        if mime:return 'data:'+mime+';base64,'+base64.b64encode(raw).decode('ascii')
    except Exception:pass
    return None

def estimate(row):return estimate_details(row)['metres']

def process_routes(limit=5):
    # Network requests are deliberately outside SQLite write transactions.
    with app.db() as c:rows=[dict(r) for r in c.execute("SELECT r.*,b.vehicle,b.person FROM mileage_route_details r JOIN bookings b ON b.id=r.booking WHERE r.status='pending' AND (r.retry_at IS NULL OR r.retry_at<=?) ORDER BY r.updated LIMIT ?",(app.stamp(),limit))]
    for r in rows:
        try:
            with app.db() as c:v=app.vehicle(c,r['vehicle'])
            if v['kind']=='truck':raise ValueError('货车路线需要核实货车限行规则')
            metres=estimate(r);reason='';status='normal' if r['actual_km']*10000<=metres*11 else 'excess'
        except MapTemporary:
            with app.db(True) as c:
                if r['attempts']<5:
                    changed=c.execute("UPDATE mileage_routes SET reason='高德暂不可用，自动重试' WHERE booking=? AND status='pending' AND updated=?",(r['booking'],r['updated'])).rowcount
                    if changed:c.execute("INSERT INTO mileage_route_meta(booking,attempts,retry_at) VALUES(?,?,?) ON CONFLICT(booking) DO UPDATE SET attempts=excluded.attempts,retry_at=excluded.retry_at",(r['booking'],r['attempts']+1,(app.now()+dt.timedelta(minutes=15*2**r['attempts'])).isoformat()))
                    continue
            metres=None;reason='高德多次调用失败，路线待核实';status='unverified'
        except (ValueError,TypeError,KeyError,OverflowError):metres=None;reason='路线待核实（地址或地图服务不可用）';status='unverified'
        with app.db(True) as c:
            changed=c.execute("UPDATE mileage_routes SET metres=?,status=?,reason=?,updated=? WHERE booking=? AND status='pending' AND updated=?",(metres,status,reason,app.stamp(),r['booking'],r['updated'])).rowcount
            if not changed:continue
            c.execute('UPDATE mileage_route_meta SET retry_at=NULL WHERE booking=?',(r['booking'],))
            iid='mileage-'+r['booking']+'-route'
            if status=='normal':
                c.execute("UPDATE issues SET status='closed',result='重新核算在合理范围内',closed=? WHERE id=? AND status='open'",(app.stamp(),iid))
            if status=='excess':
                excess=r['actual_km']-metres*1.1/1000
                issue(c,r['vehicle'],r['booking']+'-route',f'自出车基准累计 {r["actual_km"]} km（可能含此前未登记行驶），规划 {metres/1000:.1f} km，超出10%范围 {excess:.1f} km，待核实',r['person'])
                c.execute("UPDATE issues SET kind='里程',description=?,status='open',result='',closed='' WHERE id=?",(f'自出车基准累计 {r["actual_km"]} km（可能含此前未登记行驶），规划 {metres/1000:.1f} km，超出10%范围 {excess:.1f} km，待核实',iid))
            elif status=='unverified':
                issue(c,r['vehicle'],r['booking']+'-route',reason,r['person'],'里程资料')
                c.execute("UPDATE issues SET kind='里程资料',description=?,status='open',result='',closed='' WHERE id=?",(reason,iid))
