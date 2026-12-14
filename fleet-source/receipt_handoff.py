"""Weekly private receipt handoff; originals are removed only after confirmed receipt and closure."""
import csv, datetime as dt, decimal, hashlib, io, json, os, pathlib, re, zipfile
import app, business, local_storage

LIMIT = 32_000_000
PREFIX = 'receipt_pending/'
PATH = re.compile(r'receipt_pending/[a-f0-9]{24}/[a-f0-9]{64}\.(pdf|png|jpg|jpeg)$')
def init(c):
    c.executescript("""
    CREATE TABLE IF NOT EXISTS receipt_batches(id TEXT PRIMARY KEY,cutoff TEXT NOT NULL,created TEXT NOT NULL,summary TEXT NOT NULL,parts INTEGER NOT NULL,ack_by TEXT DEFAULT '',ack_at TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS receipt_items(evidence_id TEXT PRIMARY KEY,batch_id TEXT NOT NULL,part INTEGER NOT NULL,path TEXT NOT NULL,sha TEXT NOT NULL,snapshot TEXT NOT NULL,purge_state TEXT NOT NULL DEFAULT 'held');
    CREATE TABLE IF NOT EXISTS receipt_downloads(batch_id TEXT,part INTEGER,person TEXT,at TEXT,PRIMARY KEY(batch_id,part,person));
    """)
def recipient_names():
    return {s.strip() for s in os.getenv('FLEET_RECEIPT_RECIPIENTS','').split(',') if s.strip()}
def allowed(u):
    return bool(u and u.get('write') and business.finance(u) and u.get('name') in recipient_names())
def recipients():
    return sorted(n for n in recipient_names() if allowed(app.account_rights(n)))
def recovery_root(data):
    return local_storage.receipt_recovery_root(data)
def store(path,raw):
    if not PATH.fullmatch(path): raise ValueError('凭证暂存路径异常')
    # Separate short-lived recovery copy; never included in normal long-term backups.
    mirror=recovery_root(app.DATA)/path
    local_storage.atomic_bytes(mirror,raw)
    local_storage.atomic_bytes(app.DATA/path,raw)
def cutoff_for(at):
    sunday=at.date()+dt.timedelta(days=(6-at.weekday())%7)
    end=dt.datetime.combine(sunday,dt.time(20))
    if at>=end: end+=dt.timedelta(days=7)
    return end
def clean_name(s):
    return re.sub(r'[^A-Za-z0-9\u4e00-\u9fff_.-]+','_',str(s or '未登记')).strip('._')[:48] or '未登记'
def csv_bytes(header,rows):
    def safe(x):
        s=str(x if x is not None else '')
        return "'"+s if s.lstrip().startswith(('=','+','-','@')) else s
    out=io.StringIO(newline='');w=csv.writer(out);w.writerow(header)
    for row in rows:w.writerow([safe(x) for x in row])
    return ('\ufeff'+out.getvalue()).encode()
def money(s):
    try:
        n=decimal.Decimal(str(s))
        return n if n.is_finite() and 0<=n<=10_000_000 else None
    except (decimal.InvalidOperation,ValueError,TypeError):return None
def snapshot(c,e):
    k=business.row(c,'cases',e['case_id']);d=json.loads(k['data']);v=app.vehicle(c,k['vehicle'])
    booking=c.execute('SELECT person FROM bookings WHERE id=?',(d.get('booking'),)).fetchone() if d.get('booking') else None
    # Never treat OCR estimates as confirmed expenditure.
    fields=(d.get('recognition') or {}).get('fields') or {}
    amount=d.get('amount') if k['kind']!='insurance' else d.get('premium')
    if amount in (None,''):amount=fields.get('amount') or fields.get('premium') or ''
    category=d.get('category') or d.get('kind') or k['kind']
    if category=='待核验':category=fields.get('category') or category
    return {'case':k['id'],'kind':k['kind'],'status':k['status'],'vehicle':v['plate'],'person':booking[0] if booking else d.get('assigned') or e['by_person'],'uploaded_by':e['by_person'],'uploaded':e['created'],'business_date':d.get('date') or d.get('when') or d.get('starts') or fields.get('date') or '','category':category,'amount':str(amount or ''),'project':(d.get('project') or {}).get('number',''),'original':e['name'],'proof_type':e['category'],'sha':e['sha'],'id':e['id']}
def make_batches(c,n):
    groups={}
    q="""SELECT e.* FROM evidence e WHERE e.local_path LIKE 'receipt_pending/%'
    AND NOT EXISTS(SELECT 1 FROM receipt_items i WHERE i.evidence_id=e.id) ORDER BY e.created,e.id"""
    for e in c.execute(q).fetchall():
        end=cutoff_for(app.parse(e['created']))
        if end<=n:groups.setdefault(end,[]).append(e)
    for end,rows in sorted(groups.items()):
        # A batch is immutable once created. Any late-arriving rows form a new suffix batch.
        prefix=end.strftime('%Y%m%d')
        existing=c.execute('SELECT COUNT(*) FROM receipt_batches WHERE cutoff=?',(end.isoformat(),)).fetchone()[0]
        bid=prefix if not existing else prefix+'-'+str(existing+1)
        part=1;used=0;items=[];cases={};total_bytes=0
        for e in rows:
            if not PATH.fullmatch(e['local_path']):raise ValueError('凭证暂存路径异常')
            k=business.row(c,'cases',e['case_id']);p=local_storage.evidence_path(app.DATA,e,k)
            size=p.stat().st_size
            if used and used+size>LIMIT:part+=1;used=0
            used+=size;total_bytes+=size;s=snapshot(c,e);cases.setdefault(s['case'],s)
            items.append((e['id'],bid,part,e['local_path'],e['sha'],json.dumps(s,ensure_ascii=False)))
        totals={'closed_expense':'0.00','pending_expense':'0.00','expense_cases':0,'unknown_amount':0,'count':len(items),'bytes':total_bytes,'cases':len(cases),'daily':{}}
        closed=decimal.Decimal(0);pending=decimal.Decimal(0);daily_amounts={};categories={}
        for s in cases.values():
            if s['kind']!='expense':continue
            totals['expense_cases']+=1;a=money(s['amount'])
            if a is None:totals['unknown_amount']+=1;continue
            if s['status'] not in ('closed','review'):continue
            key='closed' if s['status']=='closed' else 'pending'
            if key=='closed':closed+=a
            else:pending+=a
            for grouping,label in ((daily_amounts,s['business_date'][:10] or '日期待核验'),(categories,s['category'])):
                row=grouping.setdefault(label,{'closed':decimal.Decimal(0),'pending':decimal.Decimal(0)})
                row[key]+=a
        for e in rows:
            day=e['created'][:10];totals['daily'][day]=totals['daily'].get(day,0)+1
        totals['by_business_date']={k:{x:str(v.quantize(decimal.Decimal('.01'))) for x,v in a.items()} for k,a in daily_amounts.items()}
        totals['by_category']={k:{x:str(v.quantize(decimal.Decimal('.01'))) for x,v in a.items()} for k,a in categories.items()}
        totals['closed_expense']=str(closed.quantize(decimal.Decimal('.01')));totals['pending_expense']=str(pending.quantize(decimal.Decimal('.01')))
        c.execute('INSERT INTO receipt_batches(id,cutoff,created,summary,parts) VALUES(?,?,?,?,?)',(bid,end.isoformat(),app.stamp(),json.dumps(totals,ensure_ascii=False),part))
        c.executemany('INSERT INTO receipt_items(evidence_id,batch_id,part,path,sha,snapshot) VALUES(?,?,?,?,?,?)',items)
def state(c,u):
    if not (business.finance(u) or u.get('admin')):return None
    can=allowed(u)
    configured=sorted(recipient_names())
    result=[]
    for r in c.execute('SELECT * FROM receipt_batches ORDER BY (ack_at!=\'\'),cutoff DESC,id DESC'):
        b=dict(r);b['summary']=json.loads(b['summary'])
        b['downloaded']=[x[0] for x in c.execute('SELECT part FROM receipt_downloads WHERE batch_id=? AND person=? ORDER BY part',(b['id'],u['name']))]
        b['recipient_progress']=[{'person':n,'downloaded':c.execute('SELECT COUNT(*) FROM receipt_downloads WHERE batch_id=? AND person=?',(b['id'],n)).fetchone()[0]} for n in configured]
        b['purged']=c.execute("SELECT COUNT(*) FROM receipt_items WHERE batch_id=? AND purge_state='purged'",(b['id'],)).fetchone()[0]
        b['held']=c.execute("SELECT COUNT(*) FROM receipt_items WHERE batch_id=? AND purge_state!='purged'",(b['id'],)).fetchone()[0]
        b['notice_states']=[dict(x) for x in c.execute("SELECT person,state,attempts FROM notices WHERE substr(key,1,?)=?",(len('receipts:'+b['id']+':'),'receipts:'+b['id']+':'))]
        result.append(b)
    return {'allowed':can,'configured':bool(configured),'batches':result}
def get_batch(c,bid):
    b=c.execute('SELECT * FROM receipt_batches WHERE id=?',(bid,)).fetchone()
    if not b:raise ValueError('移交批次不存在')
    return b
def package(c,u,bid,part):
    if not allowed(u):raise ValueError('无凭证移交权限')
    b=get_batch(c,bid)
    if b['ack_at']:raise ValueError('已确认接收，原件可能已清理')
    if not 1<=part<=b['parts']:raise ValueError('分包编号不正确')
    rows=c.execute('SELECT * FROM receipt_items WHERE batch_id=? AND part=? ORDER BY evidence_id',(bid,part)).fetchall()
    out=io.BytesIO();detail=[]
    with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
        for i in rows:
            s=json.loads(i['snapshot']);e=c.execute('SELECT * FROM evidence WHERE id=?',(i['evidence_id'],)).fetchone()
            if not e or e['local_path']!=i['path'] or not PATH.fullmatch(i['path']):raise ValueError('凭证索引异常，无法打包')
            p=local_storage.evidence_path(app.DATA,e,business.row(c,'cases',e['case_id']))
            raw=p.read_bytes()
            if hashlib.sha256(raw).hexdigest()!=i['sha']:raise ValueError('凭证校验失败')
            name=s['uploaded'][:10]+'/'+clean_name(s['vehicle'])+'_'+clean_name(s['person'])+'_'+clean_name(s['category'])+'_'+s['id']+p.suffix
            z.writestr(name,raw)
            detail.append([s['uploaded'],s['business_date'],s['vehicle'],s['person'],s['uploaded_by'],s['project'],s['category'],s['status'],s['amount'],s['case'],s['id'],s['proof_type'],name,s['sha']])
        summary=json.loads(b['summary'])
        z.writestr('每日凭证明细.csv',csv_bytes(['上传时间','业务日期','车牌','关联人员','上传人','项目编号','类别','审核状态','金额（每事项可能多张，请勿逐行相加）','事项ID','凭证ID','凭证类型','文件路径','SHA256'],detail))
        z.writestr('全批次汇总_各分包相同勿重复累加.csv',csv_bytes(['周期截止','凭证数','事项数','已核验费用','待审核费用参考','金额未知费用事项'],[[b['cutoff'],summary['count'],summary['cases'],summary['closed_expense'],summary['pending_expense'],summary['unknown_amount']]]))
        z.writestr('每日凭证数量.csv',csv_bytes(['上传日期','凭证数'],sorted(summary['daily'].items())))
        for filename,key,label in [('每日费用汇总_全批次.csv','by_business_date','业务日期'),('费用类别汇总_全批次.csv','by_category','费用类别')]:
            z.writestr(filename,csv_bytes([label,'已核验费用','待审核费用参考'],[[n,a['closed'],a['pending']] for n,a in sorted(summary.get(key,{}).items())]))
        z.writestr('移交清单.json',json.dumps({'batch':bid,'part':part,'parts':b['parts'],'cutoff':b['cutoff'],'summary':summary,'files':[json.loads(i['snapshot']) for i in rows]},ensure_ascii=False,indent=2))
    return out.getvalue()
def downloaded(c,u,bid,part):
    if allowed(u) and not get_batch(c,bid)['ack_at']:
        c.execute('INSERT OR REPLACE INTO receipt_downloads VALUES(?,?,?,?)',(bid,part,u['name'],app.stamp()))
def acknowledge(c,u,x):
    if not allowed(u):raise ValueError('无凭证移交确认权限')
    b=get_batch(c,x.get('id'))
    if b['ack_at']:return {'already':True}
    if x.get('saved') is not True:raise ValueError('请确认所有分包已实际保存')
    got=c.execute('SELECT COUNT(*) FROM receipt_downloads WHERE batch_id=? AND person=?',(b['id'],u['name'])).fetchone()[0]
    if got!=b['parts']:raise ValueError('请先下载本批次全部分包')
    c.execute('UPDATE receipt_batches SET ack_by=?,ack_at=? WHERE id=?',(u['name'],app.stamp(),b['id']))
    app.log(c,u['name'],'receipt_handoff_confirm',{'batch':b['id'],'parts':b['parts']})
    return {}
def mark_cleanup(c):
    # Commit the tombstone before deleting any bytes, so interrupted cleanup is retryable.
    rows=c.execute("""SELECT i.* FROM receipt_items i JOIN receipt_batches b ON b.id=i.batch_id
      JOIN evidence e ON e.id=i.evidence_id JOIN cases k ON k.id=e.case_id
      WHERE b.ack_at!='' AND i.purge_state='held' AND k.status='closed' AND e.local_path=i.path""").fetchall()
    for i in rows:
        if not PATH.fullmatch(i['path']):continue
        c.execute("UPDATE receipt_items SET purge_state='deleting' WHERE evidence_id=?",(i['evidence_id'],))
        c.execute("UPDATE evidence SET local_path='' WHERE id=?",(i['evidence_id'],))
def finish_cleanup():
    with app.db(True) as c:
        for i in c.execute("SELECT * FROM receipt_items WHERE purge_state='deleting'").fetchall():
            if not PATH.fullmatch(i['path']):continue
            try:
                for root in (app.DATA,recovery_root(app.DATA)):
                    p=root/i['path'];p.unlink(missing_ok=True)
                    try:p.parent.rmdir()
                    except OSError:pass
            except OSError:continue
            c.execute("UPDATE receipt_items SET purge_state='purged' WHERE evidence_id=?",(i['evidence_id'],))
def valid_notice(c,bid,person):
    b=c.execute('SELECT ack_at FROM receipt_batches WHERE id=?',(bid,)).fetchone()
    return bool(b and not b['ack_at'] and allowed(app.account_rights(person)))
def run(queue=None):
    with app.db(True) as c:
        make_batches(c,app.now());mark_cleanup(c)
        if queue:
            targets=recipients()
            for b in c.execute("SELECT * FROM receipt_batches WHERE ack_at=''").fetchall():
                s=json.loads(b['summary'])
                msg=f"凭证周移交 {b['cutoff'].replace('T',' ')}：{s['count']}份，{b['parts']}个压缩包，已核验费用 {s['closed_expense']} 元，待审核参考 {s['pending_expense']} 元。请打开车辆管理→每周凭证移交，下载全部分包并确认已保存。金额为本批次凭证关联事项统计。未确认不清理。"
                for person in targets:queue(c,'receipts:'+b['id']+':'+person,person,msg)
    finish_cleanup()
