"""Optional AI management summary. Aggregate-only payload; no model writes or notifications."""
import app,os,json,urllib.request,datetime as dt
from pathlib import Path
app.init()
with app.db() as c:
 v=app.vehicles(c); now=app.now(); month=now.strftime('%Y-%m'); stats={'month':month,'vehicles':len(v),'bookings':c.execute('SELECT count(*) FROM bookings WHERE start LIKE ?',(month+'%',)).fetchone()[0],'active':c.execute("SELECT count(*) FROM bookings WHERE status='active'").fetchone()[0],'open_safety':c.execute("SELECT count(*) FROM issues WHERE status='open' AND kind='安全'").fetchone()[0],'open_other':c.execute("SELECT count(*) FROM issues WHERE status='open' AND kind='普通'").fetchone()[0],'unverified':sum(not x['verified'] for x in v),'missing_manager':sum(not x['manager'] for x in v)}
report={'stats':stats,'generated':app.stamp(),'mode':'规则汇总','summary':'请优先核实安全问题、车辆证件与负责人；没有真实记录不得推断车辆使用率。'}
if os.getenv('FLEET_AI_ENABLE')=='1':
 url=os.getenv('FLEET_AI_URL','');key=os.getenv('FLEET_AI_KEY','');model=os.getenv('FLEET_AI_MODEL','')
 if not url.startswith('https://') or not key or not model:raise RuntimeError('AI配置不完整')
 req=urllib.request.Request(url,headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'},data=json.dumps({'model':model,'messages':[{'role':'system','content':'你是企业车辆管理分析助手。根据匿名统计写简短的异常和建议，不编造记录，不做审批或安全结论。'},{'role':'user','content':json.dumps(stats,ensure_ascii=False)}]}).encode())
 with urllib.request.urlopen(req,timeout=40) as r:report.update(mode='AI辅助',summary=json.load(r)['choices'][0]['message']['content'])
p=app.DATA/'report.json';tmp=p.with_suffix('.tmp');tmp.write_text(json.dumps(report,ensure_ascii=False));tmp.replace(p)
