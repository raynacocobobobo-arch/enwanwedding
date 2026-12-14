"""Regression for HRPM schedule candidates. Synthetic fixtures only."""
import ast, datetime as dt, re, pathlib, json
ROOT=pathlib.Path(__file__).resolve().parents[1]
# Extract pure project functions, avoid importing app's DB/bootstrap side effects.
tree=ast.parse((ROOT/'app.py').read_text())
funcs=[x for x in tree.body if isinstance(x,ast.FunctionDef) and x.name in ('scheduled_slot','get_projects')]
fixture={}
ns={'dt':dt,'re':re,'DEMO':True,'ROOT':ROOT,'read':lambda _:fixture}
exec(compile(ast.Module(body=funcs,type_ignores=[]),'<project functions>','exec'),ns)
d='2026-12-14'
def item(day=d,**kw):return {'date':day,**kw}
def project(row, timeline, **kw):return {'row':row,'project_uid':'p'+str(row),'project_no':'N'+str(row),'name':'P'+str(row),'timeline':timeline,**kw}
fixture['months']={'2026-12':{'projects':[
 project(1,[item(content='memo'),item('2026-12-15',content='AC')],staff_by_date={d:[{'name':'A'}]}),
 project(2,[item(start='9:00',end='12:00',address='A'),item(content='memo',address='WRONG'),item(start='14:00',end='18:00',address='A')]),
 project(3,[],staff_by_date={'2026-12-16':[]}),
 project(4,[item(start='25:00',end='26:00'),item(start='13:60',end='14:00'),item(start='10:00',end='09:00'),item(start=None,end='18:00'),item('2026-12-32',start='08:00',end='18:00')]),
 project(5,[item(start='09:00',end='10:00')],stage='已取消'),
 project(6,[item(start='09:00',end='10:00')],address='fallback'),
 {'name':'missing row','timeline':[]},
 project(7,[item(start='08:00',end='18:00')],project_no_override='unused'),
 ],'staff':[{'assignments':[item(project_row=1,content='memo'),item('2026-12-16',project_row=3,start='8:00',end='18:00'),item(project_row=4,start='12:00',end='12:00'),item(project_row=None,start='08:00',end='18:00'),item('2027-01-01',project_row=3,start='08:00',end='18:00')]}]}}
fixture['months']['2026-12']['projects'][-1]['project_no']=''
r=ns['get_projects']('2026-12','')
assert set(r)=={d,'2026-12-16'},r
assert [p['uid'] for p in r[d]]==['p2','p6','p7'],r
assert r[d][0]['start']=='09:00' and r[d][0]['end']=='18:00' and r[d][0]['addresses']==['A']
assert r[d][1]['addresses']==['fallback'] and r[d][2]['number']==''
assert r['2026-12-16'][0]['uid']=='p3'
print('PASS: memo-only dates, valid timeline, valid staff assignment, duplicates, invalid times/dates, cancelled projects, missing number, address filtering, cross-month filtering')
