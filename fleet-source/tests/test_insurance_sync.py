"""Self-contained reviewed-policy integration test; synthetic records only."""
import os, sys, tempfile, pathlib, datetime as dt, json, base64, sqlite3
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as d:
    os.environ.update(FLEET_DATA=d, FLEET_DEMO='1', FLEET_NOTIFY='0')
    import app, business, insurance, maintenance
    # Initialize an empty synthetic database, without importing private seed files.
    with app.db() as c:
        c.execute('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)')
        c.execute("INSERT INTO settings VALUES('seeded','1')")
    app.init()
    clock=dt.datetime(2026,12,13,12)
    app.now=lambda:clock
    business.now=app.now
    v=dict(id='1',kind='car',name='测试车',plate='TEST-1',insurance_start='2026-01-01',insurance_end='2027-01-01',inspection_end='2030-01-01',verified=True,enabled=True,authorized=['演示管理员'],manager='',check_cycle='',location='测试')
    with app.db(True) as c:c.execute('INSERT INTO vehicles VALUES(?,?)',('1',app.dump(v)))
    admin={'name':'演示管理员','admin':True,'finance':True}
    def create(kind,number,starts,ends):
        with app.db(True) as c:
            k=business.mutate(c,'/api/case',admin,{'action':'create','kind':'insurance','vehicle':'1','policy_kind':kind,'file':{'name':'test.pdf','data':base64.b64encode(b'%PDF-test '+number.encode()).decode()}})['id']
        with app.db(True) as c:
            business.mutate(c,'/api/case',admin,{'id':k,'action':'finish','verified':True,'number':number,'starts':starts,'ends':ends,'premium':'100'})
            r=business.row(c,'cases',k); assert r['status']=='closed' and (app.DATA/json.loads(r['data'])['archive']/'manifest.json').exists()
    def stored():
        with app.db() as c:return json.loads(c.execute("SELECT data FROM vehicles WHERE id='1'").fetchone()[0])
    create('商业险','C1','2027-01-01T00:00:00','2028-01-01T00:00:00')
    s=stored(); assert s['insurance_end']=='2027-01-01' and s['insurance_by_kind']['商业险']['next_end']=='2028-01-01T00:00:00'
    with app.db() as c:
        assert any('台账' in e['title'] for e in maintenance.events(c,'2027-01'))
        assert app.blocked(c,app.vehicle(c,'1'),'演示管理员')==''
    create('交强险','A1','2026-12-01T00:00:00','2027-12-01T00:00:00')
    assert stored()['insurance_end']=='2027-12-01' and stored()['insurance_legacy']['end']=='2027-01-01'
    create('交强险','A2','2027-12-01T00:00:00','2028-12-01T00:00:00')
    assert stored()['insurance_end']=='2028-12-01'
    create('交强险','A3','2029-01-01T00:00:00','2030-01-01T00:00:00')
    assert stored()['insurance_end']=='2028-12-01'
    with app.db() as c:
        assert app.insured_until(c,app.vehicle(c,'1'),dt.datetime(2028,11,30))
        assert not app.insured_until(c,app.vehicle(c,'1'),dt.datetime(2028,12,2))
    clock=dt.datetime(2028,12,15)
    with app.db() as c:
        assert app.vehicle(c,'1')['insurance_end'] is None and app.blocked(c,app.vehicle(c,'1'),'演示管理员')
    app.init();assert stored()['insurance_end'] is None
    clock=dt.datetime(2029,1,1)
    app.init();assert stored()['insurance_start']=='2029-01-01' and stored()['insurance_end']=='2030-01-01'
    # Reject writes on finance archive integrity failure; policy and vehicle summary remain unchanged.
    with app.db(True) as c:
        k=business.mutate(c,'/api/case',admin,{'action':'create','kind':'insurance','vehicle':'1','policy_kind':'交强险','file':{'name':'test.pdf','data':base64.b64encode(b'%PDF-broken').decode()}})['id']
        e=c.execute('SELECT local_path FROM evidence WHERE case_id=?',(k,)).fetchone();(app.DATA/e['local_path']).write_bytes(b'bad')
    try:
        with app.db(True) as c:business.mutate(c,'/api/case',admin,{'id':k,'action':'finish','verified':True,'number':'BAD','starts':'2030-01-01T00:00:00','ends':'2031-01-01T00:00:00','premium':'100'})
    except ValueError:pass
    else:raise AssertionError('corrupt evidence must block approval')
    with app.db() as c:
        assert not c.execute("SELECT 1 FROM policies WHERE number='BAD'").fetchone()
        assert business.row(c,'cases',k)['status']=='review'
    assert stored()['insurance_end']=='2030-01-01'
    print('PASS per-kind writeback, legacy provenance, continuous renewal, coverage gaps, effective-date rollover, calendar, archive failure rollback')
