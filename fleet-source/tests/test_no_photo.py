"""Isolated hash-only receipt regression."""
import base64, hashlib, json, os, pathlib, sys, tempfile
from unittest.mock import patch
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as tmp:
    os.environ.update(FLEET_DATA=tmp,FLEET_DEMO='1',FLEET_RECOGNITION_ENABLE='0')
    import app,business,local_storage,receipt_ocr
    with app.db() as c:
        c.execute('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)')
        c.execute("INSERT INTO settings VALUES('seeded','1')")
    app.init()
    u={'name':'演示管理员','admin':True,'real_admin':True,'finance':True}
    v=dict(id='1',kind='car',name='测试车',plate='TEST-1',insurance_start='2026-01-01',insurance_end='2027-01-01',inspection_end='2031-01-01',verified=True,enabled=True,authorized=['演示管理员'],manager='',location='测试')
    raw=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAelFZAAAAABJRU5ErkJggg==')
    f={'name':'synthetic.png','data':base64.b64encode(raw).decode()}
    x={'action':'create','kind':'expense','vehicle':'1','category':'加油','amount':'58.60','date':'2026-01-01','file':f}
    with app.db(True) as c:
        c.execute('INSERT INTO vehicles VALUES(?,?)',('1',app.dump(v)))
        i=business.mutate(c,'/api/case',u,x)['id']
        e=c.execute('SELECT * FROM evidence WHERE case_id=?',(i,)).fetchone()
        assert e['local_path']=='' and e['sha']==hashlib.sha256(raw).hexdigest()
        assert business.state(c,u)['cases'][0]['files']==[]
        business.mutate(c,'/api/case',u,{'id':i,'action':'finish','verified':True})
        j=business.mutate(c,'/api/case',u,x)['id']
        assert json.loads(business.row(c,'cases',j)['data'])['duplicate']
        m=business.mutate(c,'/api/case',u,{k:v for k,v in x.items() if k!='file'})['id']
        business.mutate(c,'/api/case',u,{'id':m,'action':'finish','verified':True})
        pdf={'name':'policy.pdf','data':base64.b64encode(b'%PDF-1.4 synthetic').decode()}
        p=business.mutate(c,'/api/case',u,{'action':'create','kind':'insurance','vehicle':'1','policy_kind':'交强险','file':pdf})['id']
        assert c.execute('SELECT local_path FROM evidence WHERE case_id=?',(p,)).fetchone()[0]
    assert not list(app.DATA.rglob('*.png'))
    assert local_storage.verify(app.DATA)['closed_archives']==2
    with tempfile.TemporaryDirectory() as backups:
        assert not list(local_storage.backup(app.DATA,pathlib.Path(backups)).rglob('*.png'))
    assert receipt_ocr.fields_from_text('expense','加油\n实付金额：58.60\n2026-01-01')=={'amount':'58.60','date':'2026-01-01','category':'加油'}
    with patch('receipt_ocr.shutil.which',return_value=None):
        assert receipt_ocr.propose('expense',raw,'.png')['error']
    print('PASS hash-only evidence, duplicates, manual entry, backup, retained PDF and OCR fallback')
