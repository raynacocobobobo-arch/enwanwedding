"""Synthetic integration test; no network or real company data."""
import base64, datetime as dt, io, os, pathlib, sys, tempfile, zipfile
from unittest.mock import patch
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as tmp:
    os.environ.update(FLEET_DATA=tmp,FLEET_DEMO='1',FLEET_RECEIPT_RECIPIENTS='测试财务甲,测试财务乙,测试车辆管理员,测试只读财务',FLEET_NOTIFY='0')
    import app,business,receipt_handoff as h,local_storage
    with app.db() as c:
        c.execute('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)')
        c.execute("INSERT INTO settings VALUES('seeded','1')")
    app.init()
    u={'name':'演示管理员','admin':True,'real_admin':True,'finance':True,'write':True}
    fin={'name':'测试财务甲','admin':False,'real_admin':False,'finance':True,'write':True}
    fin2={**fin,'name':'测试财务乙'}
    admin_only={**fin,'name':'测试车辆管理员','admin':True,'finance':False}
    readonly={**fin,'name':'测试只读财务','write':False}
    nonrecipient={**fin,'name':'非接收财务'}
    rights={a['name']:a for a in (fin,fin2,admin_only,readonly,nonrecipient,u)}
    assert h.allowed(fin) and h.allowed(fin2)
    assert not any(h.allowed(a) for a in (admin_only,readonly,nonrecipient,u,None))
    with patch('app.account_rights',side_effect=rights.get):
        assert h.recipients()==sorted([fin['name'],fin2['name']])
    assert h.cutoff_for(dt.datetime(2026,12,13,19,59)).isoformat()=='2026-12-13T20:00:00'
    assert h.cutoff_for(dt.datetime(2026,12,13,20)).isoformat()=='2026-12-20T20:00:00'
    v=dict(id='1',kind='car',name='测试车',plate='TEST-1',insurance_start='2026-01-01',insurance_end='2027-01-01',inspection_end='2031-01-01',verified=True,enabled=True,authorized=['演示管理员'],manager='',location='测试')
    raw=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAelFZAAAAABJRU5ErkJggg==')
    payload={'action':'create','kind':'expense','vehicle':'1','category':'加油','amount':'58.60','date':'2026-01-01','file':{'name':'synthetic.png','data':base64.b64encode(raw).decode()}}
    with app.db(True) as c:
        c.execute('INSERT INTO vehicles VALUES(?,?)',('1',app.dump(v)))
        i=business.mutate(c,'/api/case',u,payload)['id']
        j=business.mutate(c,'/api/case',u,payload)['id']
        e=c.execute('SELECT * FROM evidence WHERE case_id=?',(i,)).fetchone()
        assert e['local_path'].startswith('receipt_pending/')
        assert (app.DATA/e['local_path']).is_file()
        business.mutate(c,'/api/case',u,{'id':i,'action':'finish','verified':True})
        assert not list((app.DATA/'finance_archive').rglob('*.png'))
        c.execute("UPDATE evidence SET created='2026-12-13T19:59:00'")
        h.make_batches(c,dt.datetime(2026,12,13,19,59))
        assert c.execute('SELECT COUNT(*) FROM receipt_batches').fetchone()[0]==0
        h.make_batches(c,dt.datetime(2026,12,13,20));h.make_batches(c,dt.datetime(2026,12,13,20))
        assert c.execute('SELECT COUNT(*) FROM receipt_batches').fetchone()[0]==1
        assert h.state(c,fin)['allowed'] and h.state(c,fin2)['allowed']
        admin_state=h.state(c,admin_only)
        assert admin_state is not None and not admin_state['allowed']
        assert admin_state['batches'][0]['summary']['closed_expense']=='58.60'
        ordinary={**admin_only,'admin':False,'name':'普通员工'}
        assert h.state(c,ordinary) is None
        assert not h.state(c,readonly)['allowed'] and not h.state(c,nonrecipient)['allowed']
        with patch('app.account_rights',side_effect=rights.get):
            assert h.valid_notice(c,'20261213',fin['name'])
            assert not h.valid_notice(c,'20261213',admin_only['name'])
        for denied in (admin_only,readonly,nonrecipient,u):
            for operation in (lambda: h.package(c,denied,'20261213',1),lambda: h.acknowledge(c,denied,{'id':'20261213','saved':True})):
                try:operation()
                except ValueError:pass
                else:raise AssertionError('unauthorized receipt access')
        try:h.acknowledge(c,fin,{'id':'20261213','saved':True})
        except ValueError:pass
        else:raise AssertionError('confirmation without download')
        try:h.package(c,{**fin,'name':'其他人'},'20261213',1)
        except ValueError:pass
        else:raise AssertionError('unauthorized download')
        z=zipfile.ZipFile(io.BytesIO(h.package(c,fin,'20261213',1)))
        assert len([n for n in z.namelist() if n.endswith('.png')])==2
        h.downloaded(c,fin,'20261213',1)
        progress=h.state(c,admin_only)['batches'][0]['recipient_progress']
        assert next(p['downloaded'] for p in progress if p['person']==fin['name'])==1
        assert next(p['downloaded'] for p in progress if p['person']==fin2['name'])==0
        try:h.acknowledge(c,fin2,{'id':'20261213','saved':True})
        except ValueError:pass
        else:raise AssertionError('one recipient cannot use another recipient download records')
        h.acknowledge(c,fin,{'id':'20261213','saved':True});h.mark_cleanup(c)
        assert h.state(c,fin2)['batches'][0]['ack_by']==fin['name']
    h.finish_cleanup()
    with app.db() as c:
        assert c.execute('SELECT local_path FROM evidence WHERE case_id=?',(i,)).fetchone()[0]==''
        assert c.execute('SELECT local_path FROM evidence WHERE case_id=?',(j,)).fetchone()[0]
    assert not (app.DATA/e['local_path']).exists()
    assert not (h.recovery_root(app.DATA)/e['local_path']).exists()
    assert local_storage.verify(app.DATA)['closed_archives']==1
    with tempfile.TemporaryDirectory() as backups:
        b=local_storage.backup(app.DATA,pathlib.Path(backups))
        assert not list(b.rglob('*.png'))
        assert local_storage.verify(b,metadata_only=True)['pending_receipts_omitted']==1
    print('PASS: Sunday cutoff, idempotent batch, authorization, download confirmation, closed-only cleanup, short-lived recovery, metadata-only backup')
