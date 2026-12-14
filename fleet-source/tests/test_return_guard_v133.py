"""Regression: reject mileage rollback before writing any return reading."""
import ast, datetime as dt, json, pathlib, re, secrets, sqlite3, types
ROOT=pathlib.Path(__file__).resolve().parent
if not (ROOT/'mileage.py').exists(): ROOT=ROOT.parent
m=ast.parse((ROOT/'mileage.py').read_text())
app=types.SimpleNamespace(stamp=lambda:'2026-12-14T12:00:00',dump=json.dumps,log=lambda *a:None)
places=types.SimpleNamespace(touch=lambda *a:None,snapshot=lambda c,a:a)
ns={'dt':dt,'json':json,'re':re,'secrets':secrets,'app':app,'places':places}
funcs=[n for n in m.body if isinstance(n,ast.FunctionDef) and n.name in ('init','enabled','parse_km','latest','issue','reading','destination_list','finish')]
exec(compile(ast.Module(body=funcs,type_ignores=[]),'<mileage>','exec'),ns)

def run(start_kind,km,accepted):
    c=sqlite3.connect(':memory:');c.row_factory=sqlite3.Row
    c.executescript('CREATE TABLE settings(k TEXT PRIMARY KEY,v TEXT); CREATE TABLE vehicles(id TEXT PRIMARY KEY,data TEXT); CREATE TABLE issues(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,description TEXT,person TEXT,created TEXT,status TEXT,result TEXT,closed TEXT);')
    ns['init'](c)
    v={'id':'1','kind':'car','mileage':10000};b={'id':'b'}
    c.execute('INSERT INTO vehicles VALUES(?,?)',('1',json.dumps(v)))
    if start_kind=='legacy_start':ns['reading'](c,v,'A','start',10000,'b')
    else:c.execute('INSERT INTO mileage_start_baselines VALUES(?,?,?,?,?)',('b',10000,'weekly',None,None))
    c.execute('INSERT INTO mileage_routes VALUES(?,?,?,?,?,?,?,?,?)',('b','origin','[]',None,'open',None,None,'',app.stamp()))
    c.commit()
    try:
        with c:ns['finish'](c,v,b,'A',km,'parking')
    except ValueError as e:
        assert not accepted and '还车里程不能低于出车里程' in str(e),str(e)
    else:assert accepted,km
    assert c.execute("SELECT COUNT(*) FROM mileage_readings WHERE kind='return'").fetchone()[0]==int(accepted)
    assert json.loads(c.execute('SELECT data FROM vehicles').fetchone()[0])['mileage']==(int(km) if accepted else 10000)
    assert c.execute('SELECT status FROM mileage_routes').fetchone()[0]==('pending' if accepted else 'open')
    if accepted:assert c.execute('SELECT actual_km FROM mileage_routes').fetchone()[0]==int(km)-10000
    c.close()
for source in ('legacy_start','baseline'):
    for km,accepted in [('10500',True),('9000',False),('10000',True)]:run(source,km,accepted)
print('PASS: 6 cases; lower mileage rejects without return reading or vehicle/route mutation; equal and higher accepted')
