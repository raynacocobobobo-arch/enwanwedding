"""Regression for HRPM timed schedules and cross-month active project selection (synthetic)."""
import ast, datetime as dt, re, pathlib, json
ROOT=pathlib.Path(__file__).resolve().parents[1]
module=ast.parse((ROOT/'app.py').read_text())
names={'scheduled_slot','project_text','project_number','schedule_snapshot','project_records','project_day_slots','get_projects','bookable_projects','booking_project'}
funcs=[x for x in module.body if (isinstance(x,ast.FunctionDef) and x.name in names) or (isinstance(x,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ('ACTIVE_PROJECT_STAGES','TERMINAL_PROJECT_STAGES') for t in x.targets))]
fixture={};ns={'dt':dt,'re':re,'DEMO':True,'ROOT':ROOT,'read':lambda _:fixture}
exec(compile(ast.Module(body=funcs,type_ignores=[]),'<project functions>','exec'),ns)
d='2026-12-14'
def item(day=d,**kw):return {'date':day,**kw}
def project(row,timeline=(),**kw):return {'row':row,'project_uid':'p'+str(row),'project_no':'N'+str(row),'name':'P'+str(row),'timeline':list(timeline),'stage':'拍摄中'}|kw
fixture['months']={'2026-11':{'projects':[project(8),project(9),project(10,stage='已交付'),project(11,stage='已回款'),project(12,project_uid='x')],'staff':[]},'2026-12':{'projects':[
 project(1,[item(content='memo'),item('2026-12-15',content='AC')]),
 project(2,[item(start='9:00',end='12:00',address='A'),item(content='memo',address='WRONG'),item(start='14:00',end='18:00',address='A')]),
 project(3),project(4,[item(start='25:00',end='26:00'),item(start='10:00',end='09:00'),item('2026-12-32',start='08:00',end='18:00')]),
 project(5,[item(start='09:00',end='10:00')],stage='已取消'),project(6,[item(start='09:00',end='10:00')],address='fallback'),project(7,[item(start='09:00',end='10:00')],project_no=''),
 project(9,stage='已结项'),project(10),project(12,project_uid='y'),project(13,stage='未排期'),project(14,stage='未知'),project(15,stage='暂停/取消'),project(16,project_no='无编号'),project(17),project(17)],'staff':[{'assignments':[item(project_row=1,content='memo'),item('2026-12-16',project_row=3,start='8:00',end='18:00')]}]}}
r=ns['get_projects']('2026-12','');assert set(r)=={d,'2026-12-16'},r
assert [p['number'] for p in r[d]]==['N2','N6'],r
assert r[d][0]['start']=='09:00' and r[d][0]['end']=='18:00' and r[d][0]['addresses']==['A'];assert r[d][1]['addresses']==['fallback']
rows=ns['bookable_projects'](d,'');assert {p['number'] for p in rows}=={'N1','N2','N3','N4','N6','N8'},rows
assert all(p['scheduled'] for p in rows[:2]);assert ns['booking_project'](d,'','number:N8')['number']=='N8'
for n in ['N7','N9','N10','N11','N12','N13','N14','N15','N16','N17']:
 try:ns['booking_project'](d,'','number:'+n)
 except ValueError:pass
 else:raise AssertionError(n)
# Employee projection does not include project_uid; canonical project number remains identical.
for m in fixture['months'].values():
 for p in m['projects']:p.pop('project_uid',None)
assert ns['booking_project'](d,'','number:N8','N8')['number']=='N8'
try:ns['booking_project'](d,'','number:N8','N2')
except ValueError:pass
else:raise AssertionError('tampered number')
fixture['partial']='2026-12'
try:ns['bookable_projects'](d,'')
except ValueError:pass
else:raise AssertionError('partial upstream')
print('PASS: active status, no number, cross-month selection, closed copies, duplicate IDs, valid dated slots, staff projection, tampered submit, incomplete upstream')
