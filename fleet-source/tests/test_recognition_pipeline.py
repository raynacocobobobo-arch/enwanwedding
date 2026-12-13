"""Exercise the integration contract with an offline model stub, not a real model."""
import base64, json, os, pathlib, sys, tempfile, threading
from http.server import HTTPServer, BaseHTTPRequestHandler
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
requests=[]
class Stub(BaseHTTPRequestHandler):
    def do_POST(self):
        requests.append(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
        payload={'choices':[{'message':{'content':json.dumps({'number':'SYNTHETIC-POLICY','starts':'2026-01-01T00:00:00','ends':'2030-01-01T00:00:00','premium':'100.00','kind':'交强险','unexpected':'must not persist'},ensure_ascii=False)}}]}
        body=json.dumps(payload).encode();self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(body)
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as d:
    server=HTTPServer(('127.0.0.1',0),Stub);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        os.environ.update(FLEET_DATA=d,FLEET_DEMO='1',FLEET_NOTIFY='0',FLEET_RECOGNITION_ENABLE='1',FLEET_VISION_ENABLE='1',FLEET_RECOGNITION_URL=f'http://127.0.0.1:{server.server_port}/stub',FLEET_RECOGNITION_MODEL='offline-test-stub')
        import app,business,recognition
        with app.db() as c:
            c.execute('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)');c.execute("INSERT INTO settings VALUES('seeded','1')")
        app.init();u={'name':'演示管理员','admin':True,'finance':True}
        v=dict(id='1',kind='car',name='测试车',plate='TEST-1',insurance_start='2026-01-01',insurance_end='2027-01-01',inspection_end='2031-01-01',verified=True,enabled=True,authorized=['演示管理员'],manager='',location='测试')
        # Synthetic 1x1 PNG; nothing from the company goes to the stub.
        png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAelFZAAAAABJRU5ErkJggg=='
        with app.db(True) as c:
            c.execute('INSERT INTO vehicles VALUES(?,?)',('1',app.dump(v)))
            k=business.mutate(c,'/api/case',u,{'action':'create','kind':'insurance','vehicle':'1','policy_kind':'交强险','file':{'name':'synthetic.png','data':png}})['id']
        recognition.run()
        with app.db() as c:
            case=business.row(c,'cases',k);suggest=json.loads(case['data'])['recognition']['fields'];assert case['status']=='review' and 'unexpected' not in suggest and len(requests)==1
            assert c.execute('SELECT COUNT(*) FROM policies').fetchone()[0]==0 and app.vehicle(c,'1')['insurance_end']=='2027-01-01'
        with app.db(True) as c:business.mutate(c,'/api/case',u,dict(suggest,id=k,action='finish',verified=True))
        with app.db() as c:
            case=business.row(c,'cases',k);assert case['status']=='closed' and app.vehicle(c,'1')['insurance_end']=='2030-01-01';assert (app.DATA/json.loads(case['data'])['archive']/'manifest.json').is_file()
        print('PASS mock model: original -> proposal -> human confirmation -> policy writeback and verified local archive; real model accuracy not tested')
    finally:server.shutdown();server.server_close()
