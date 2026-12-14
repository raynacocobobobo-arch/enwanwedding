"""Idempotent notifications; no automatic AI decisions or production DB writes outside fleet."""
import maintenance,recognition,business,app,mileage,weekly_report,datetime as dt,urllib.request,urllib.parse,json,os,sys,pathlib
from app import db,now,stamp,vehicles,read,HOME,BASE
DRY=os.getenv('FLEET_NOTIFY','0')!='1' or '--dry' in sys.argv

def queue(c,key,person,msg):
 if person:c.execute('INSERT OR IGNORE INTO notices(key,person,message,state,next,updated) VALUES(?,?,?,?,?,?)',(key,person,msg,'pending',stamp(),stamp()))
def repeat_key(e,person):
 return 'maint-repeat|'+e['id'].rsplit(':',1)[0]+'|'+person+'|'
def weekly_message(report,person):
 rights=app.account_rights(person);money=f'，已归档费用 {report["expense"]:.2f} 元' if rights and business.finance(rights) else ''
 return f'上周车辆总结（{report["start"]}—{report["end"]}）：完成 {report["trips"]} 次，登记 {report["km"]} km，超额待核算 {report["excess"]} km，路线未核实 {report["unknown"]} 次，已核对 {report["checked"]} 辆{money}。高频地点建议 {len(report["recommendations"])} 个，打开管理查看。'
def generate():
 n=now();today=n.date();ds=today.isoformat();month=ds[:7]
 with db(True) as c:
  vs={v['id']:v for v in vehicles(c)}
  for b in c.execute("SELECT * FROM bookings WHERE status='active'").fetchall():
   driver=business.current(c,b);v=vs[b['vehicle']];label=v['name']+' '+v['plate'];end=app.parse(b['end']);remaining=(end-n).total_seconds()/60
   if 0<=remaining<=30:queue(c,'return:'+b['id']+':'+b['end']+':'+driver,driver,f'{label} 预计 {b["end"].replace("T"," ")} 归还。请按时还车'+('并接上充电设备。' if v['kind']=='ev' else '。')+' 如需续用请在应用调整。')
   if remaining<0:
    queue(c,'overdue:'+b['id']+':'+ds+':'+driver,driver,f'{label} 已超出预约时间，请还车或办理续用。')
    for nxt in c.execute("SELECT * FROM bookings WHERE vehicle=? AND status='reserved' AND start<=? AND end>?",(b['vehicle'],(n+dt.timedelta(minutes=30)).isoformat(),stamp())).fetchall():
     for p in {nxt['person'],v.get('manager')}:queue(c,'collision:'+b['id']+':'+nxt['id']+':'+str(p),p,f'{label} 尚未归还，可能影响下一次预约，请协调。')
  admins=weekly_report.admins();start=mileage.week_start(today)
  due=[v['name'] for v in vs.values() if mileage.weekly_required(c,v) and mileage.weekly_due(c,v)<=ds]
  if due:
   for person in admins:queue(c,'weekly-check:'+start.isoformat()+':'+person,person,'周一实车里程核对：尚有 '+str(len(due))+' 辆待核对（'+ '、'.join(due)+'）。请到车辆现场查看仪表盘，在安全与保养登记。')
  report=weekly_report.report(c,today)
  for person in admins:
   queue(c,'weekly-report:'+report['start']+':'+person,person,weekly_message(report,person))
  for e in maintenance.events(c,month):
   if e['date']!=ds or e['phase']=='done' or e.get('unverified') or e['kind'] in ('safety','mileage'):continue
   v=vs[e['vehicle']]
   for person in maintenance.recipients(v):
    msg=v['name']+' '+v['plate']+'：'+e['title']+('，资料待确认' if e['unverified'] else '')+'。请在车辆日历查看。'
    if e['phase'] in ('attention','overdue'):
     key=repeat_key(e,person);last=c.execute("SELECT state,updated FROM notices WHERE substr(key,1,?)=? AND state!='obsolete' ORDER BY updated DESC LIMIT 1",(len(key),key)).fetchone()
     if last and (last['state'] in ('pending','retry') or app.parse(last['updated'])>n-dt.timedelta(days=3)):continue
     queue(c,key+ds,person,msg)
    else:queue(c,'maint|'+e['id']+'|'+person,person,msg)
  for i in c.execute("SELECT * FROM issues WHERE status='open'").fetchall():
   v=vs[i['vehicle']];m=v.get('manager');age=(today-app.parse(i['created']).date()).days
   bucket=age//3 if age>=0 else 0
   for person in maintenance.recipients(v):queue(c,f'issue:{i["id"]}:{bucket}:{person}',person,f'{v["name"]} {v["plate"]} 待处理：{i["description"]}。请核实并在车辆管理记录处理结果。')
   if i['kind']=='里程' and business.person(i['reporter']) and app.users().get(i['reporter'],{}).get('role')!='admin':
    queue(c,f'issue:{i["id"]}:{bucket}:{i["reporter"]}',i['reporter'],f'{v["name"]} {v["plate"]}：里程登记有差异，请配合管理员核实。')
   if v.get('key_issue_id')==i['id']:
    last=c.execute("SELECT * FROM bookings WHERE vehicle=? AND started IS NOT NULL ORDER BY started DESC LIMIT 1",(v['id'],)).fetchone()
    if last:
     person=business.current(c,last)
     if business.person(person):queue(c,f'issue:{i["id"]}:{bucket}:{person}',person,f'{v["name"]} {v["plate"]} 钥匙位置待确认，请协助核实上一段用车后的钥匙位置。')
  for k in c.execute("SELECT * FROM cases WHERE status NOT IN ('closed','rejected')").fetchall():
   d=json.loads(k['data']);v=vs[k['vehicle']];st=k['status'];targets=[]
   if k['kind']=='violation':
    if st in ('driver_confirm','handling'):targets=[d.get('assigned')]
    elif st in ('trace','dispute','proof_review'):targets=maintenance.recipients(v)
   elif st=='review':targets=app.role_members('finance')
   for target in targets:
    if target:queue(c,f"case:{k['id']}:{st}:{target}:{ds}",target,f"{v['plate']} · {'交通违法' if k['kind']=='violation' else '车辆资料/费用'} 有待您确认的事项，请打开记录处理。")
  for l in c.execute("SELECT * FROM loans WHERE back_at IS NULL AND due<=?",(stamp(),)).fetchall():
   queue(c,f"loan:{l['id']}:{ds}",l['person'],'车辆证件已超过预计归还时间，请将实物交回财务。')
def valid_notice(c,r):
 key=r['key'];parts=key.split(':')
 if app.fleet_access(app.users().get(r['person']))=='hidden':return False
 if parts[0]=='book':
  b=c.execute('SELECT * FROM bookings WHERE id=?',(parts[1],)).fetchone()
  return bool(b and b['status'] not in ('cancelled','expired') and r['person'] in app.booking_recipients(app.vehicle(c,b['vehicle'])))
 if parts[0]=='receipts':
  import receipt_handoff
  return len(parts)>=3 and receipt_handoff.valid_notice(c,parts[1],r['person'])
 if parts[0]=='weekly-report':return r['person'] in weekly_report.admins() and parts[1]==weekly_report.bounds()[0].isoformat()
 if parts[0]=='weekly-check':return r['person'] in weekly_report.admins() and parts[1]==mileage.week_start(now().date()).isoformat() and any(mileage.weekly_required(c,v) and mileage.weekly_due(c,v)<=now().date().isoformat() for v in vehicles(c))
 if key.startswith('maint-repeat|'):
  return any(key.startswith(repeat_key(e,r['person'])) and not e.get('unverified') and e['date']==now().date().isoformat() and e['phase'] in ('attention','overdue') and r['person'] in maintenance.recipients(app.vehicle(c,e['vehicle'])) for e in maintenance.events(c,now().strftime('%Y-%m')))
 if key.startswith('maint|'):
  return any(key=='maint|'+e['id']+'|'+r['person'] and not e.get('unverified') and e['date']==now().date().isoformat() and e['phase']!='done' and r['person'] in maintenance.recipients(app.vehicle(c,e['vehicle'])) for e in maintenance.events(c,now().strftime('%Y-%m')))
 if parts[0].isdigit() and len(parts)>1 and parts[1] in ('insurance_end','inspection_end','service_date','km'):return False
 if parts[0]=='case':
  k=c.execute('SELECT status,data,kind FROM cases WHERE id=?',(parts[1],)).fetchone()
  if k and k['kind'] in ('expense','insurance') and r['person'] not in app.role_members('finance'):return False
  return bool(k and k['status']==parts[2] and (parts[2] not in ('driver_confirm','handling') or json.loads(k['data']).get('assigned')==r['person']))
 if parts[0]=='loan':return bool(c.execute('SELECT 1 FROM loans WHERE id=? AND back_at IS NULL AND due<=?',(parts[1],stamp())).fetchone())
 if parts[0] in ('return','overdue','collision'):
  b=c.execute('SELECT * FROM bookings WHERE id=? AND status=\'active\'',(parts[1],)).fetchone()
  if not b:return False
  if parts[0]=='return':return key=='return:'+b['id']+':'+b['end']+':'+r['person'] and business.current(c,b)==r['person']
  if parts[0]=='overdue':return b['end']<stamp() and business.current(c,b)==r['person']
  return bool(c.execute("SELECT 1 FROM bookings WHERE id=? AND status='reserved' AND end>?",(parts[2],stamp())).fetchone()) and b['end']<stamp()
 if parts[0]=='check':return not bool(c.execute('SELECT 1 FROM checks WHERE vehicle=? AND at LIKE ?',(parts[1],parts[2]+'%')).fetchone())
 if parts[0]=='issue':return bool(c.execute("SELECT 1 FROM issues WHERE id=? AND status='open'",(parts[1],)).fetchone())
 return True
def request(url,payload=None):
 req=urllib.request.Request(url,data=json.dumps(payload,ensure_ascii=False).encode() if payload else None,headers={'Content-Type':'application/json'})
 with urllib.request.urlopen(req,timeout=12) as r:return json.load(r)
def deliver():
 with db() as c:rows=[dict(r) for r in c.execute("SELECT * FROM notices WHERE state IN ('pending','retry') AND next<=? AND attempts<5 LIMIT 50",(stamp(),))]
 if DRY:print(f'通知未启用；待投递 {len(rows)} 条');return
 cfg=read(HOME/'.hermes/wecom-app-config.json'); mapping=read(HOME/'.hermes/sso/staff_wecom_map.json');nm={}
 for p in mapping.get('people',[]):
  if p.get('name') and p.get('wecom_userid'):nm.setdefault(p['name'],set()).add(p['wecom_userid'])
 tk=request('https://qyapi.weixin.qq.com/cgi-bin/gettoken?'+urllib.parse.urlencode({'corpid':cfg['corpid'],'corpsecret':cfg['corpsecret']})).get('access_token')
 if not tk:raise RuntimeError('企业微信取 token 失败')
 for r in rows:
  with db(True) as c:
   if not valid_notice(c,r):
    c.execute("UPDATE notices SET state='obsolete',updated=? WHERE key=?",(stamp(),r['key']));continue
  try:
   if r['key'].startswith('weekly-report:'):
    with db() as c:r['message']=weekly_message(weekly_report.report(c),r['person'])
   if r['key'].startswith('weekly-check:'):
    with db() as c:
     due=[v['name'] for v in vehicles(c) if mileage.weekly_required(c,v) and mileage.weekly_due(c,v)<=now().date().isoformat()]
    r['message']='周一实车里程核对：尚有 '+str(len(due))+' 辆待核对（'+'、'.join(due)+'）。请现场查看仪表盘，在安全与保养登记。'
   uid=nm.get(r['person'],set())
   if len(uid)!=1:raise ValueError('员工映射不存在或不唯一')
   res=request('https://qyapi.weixin.qq.com/cgi-bin/message/send?'+urllib.parse.urlencode({'access_token':tk}),{'touser':next(iter(uid)),'msgtype':'text','agentid':1000026,'text':{'content':'【恩万车辆】\n'+r['message']+'\n'+BASE+('?' + urllib.parse.urlencode({'case':r['key'].split(':')[1]}) if r['key'].startswith('case:') else '?receipt_handoff=1' if r['key'].startswith('receipts:') else '')}})
   if res.get('errcode')!=0 or res.get('invaliduser'):raise RuntimeError('企业微信拒绝投递')
   state='sent'
  except Exception:state='failed' if r['attempts']>=4 else 'retry'
  with db(True) as c:c.execute('UPDATE notices SET state=?,attempts=attempts+1,next=?,updated=? WHERE key=?',(state,(now()+dt.timedelta(minutes=15)).isoformat(),stamp(),r['key']))
if __name__=='__main__':
 app.init();app.expire();mileage.process_routes()
 import receipt_handoff
 if '--dry' not in sys.argv:
  try:receipt_handoff.run(None if DRY else queue)
  except Exception as e:print('凭证移交任务异常：'+type(e).__name__,file=sys.stderr)
 if DRY:print('通知未启用；不会生成待发送队列')
 else:generate();deliver()
 import document_images
 document_images.cleanup()
 recognition.run()
