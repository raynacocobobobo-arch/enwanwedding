"""Test actual AST booking and extension predicates at policy boundaries."""
import ast, datetime as dt, pathlib
source=(pathlib.Path(__file__).resolve().parents[1]/'app.py').read_text()
tree=ast.parse(source)
checks=[x for x in ast.walk(tree) if isinstance(x,ast.If)]
booking=next(x.test for x in checks if ast.unparse(x.test).startswith('e <= s or') and 'timedelta' in ast.unparse(x.test))
extend=next(x.test for x in checks if ast.unparse(x.test).startswith("e <= parse(b['end'])") and 'conflict' in ast.unparse(x.test))
now=dt.datetime(2026,12,14,16,0)
h=dt.timedelta(hours=1);sec=dt.timedelta(seconds=1)
def reject(s,e):return eval(compile(ast.Expression(booking),'<booking>','eval'),dict(dt=dt,n=now,s=s,e=e))
assert not reject(now,now+24*h)
assert reject(now,now+24*h+sec)
assert not reject(now-2*h,now+22*h)
assert reject(now-2*h-sec,now+1*h)
assert reject(now,now)
assert reject(now,now-sec)
assert not reject(now-h,now-sec) # exact production rule permits retrospective reservation; it cannot start once ended
def extension(e,conf=False):
 b={'start':now.isoformat(),'end':(now+2*h).isoformat(),'vehicle':'1','id':'test'}
 return eval(compile(ast.Expression(extend),'<extend>','eval'),dict(dt=dt,b=b,e=e,now=lambda:now,parse=dt.datetime.fromisoformat,conflict=lambda *args:conf,c=None))
assert not extension(now+24*h)
assert extension(now+24*h+sec)
assert extension(now+2*h)
assert extension(now+3*h,True)
print('PASS: booking 24h/2h boundaries, reverse/zero time, retrospective rule, extension 24h and conflict')
