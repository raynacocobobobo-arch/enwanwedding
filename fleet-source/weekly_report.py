"""Deterministic weekly summary; no AI and no employee GPS tracking."""
import datetime as dt, json, os
from collections import defaultdict, Counter
import app, mileage, places

def bounds(day=None):
    end=mileage.week_start(day or app.now().date());return end-dt.timedelta(days=7),end

def admins():
    return app.role_members('admin')

def report(c,day=None,include_finance=True):
    first,end=bounds(day);lo=first.isoformat()+'T00:00:00';hi=end.isoformat()+'T00:00:00'
    vs={v['id']:v for v in app.vehicles(c)}
    per=defaultdict(lambda:{'trips':0,'km':0,'excess':0,'unknown':0,'office':0,'expense':0.0,'hours':0.0})
    people=defaultdict(lambda:{'trips':0,'hours':0.0,'office':0})
    freq=Counter();poi_ref={};checks=set()
    for r in c.execute("SELECT DISTINCT vehicle FROM mileage_readings WHERE kind='weekly' AND at>=? AND at<?",(lo,hi)):checks.add(r['vehicle'])
    trips=c.execute("SELECT b.*,r.actual_km,r.metres,r.status AS route_status,r.original,r.destinations,r.parking AS route_parking FROM bookings b LEFT JOIN mileage_route_details r ON r.booking=b.id WHERE b.started IS NOT NULL AND b.started<? AND (b.returned IS NULL OR b.returned>=?)",(hi,lo)).fetchall()
    for b in trips:
        v=per[b['vehicle']];project=json.loads(b['project']);office=not bool(project.get('number'))
        start=max(b['started'],lo);stop=min(b['returned'] or hi,hi)
        if stop>start:
            v['hours']+=(app.parse(stop)-app.parse(start)).total_seconds()/3600
            drivers=[(d['person'],d['at']) for d in c.execute('SELECT person,at FROM drivers WHERE booking=? ORDER BY at,recorded',(b['id'],))]
            if b['person']=='劳务':drivers=[(b['actual_person'] or b['person'],b['started'])]
            elif not drivers:drivers=[(b['person'],b['started'])]
            for i,(person,at) in enumerate(drivers):
                a=max(at,start);z=min(drivers[i+1][1] if i+1<len(drivers) else stop,stop)
                if z>a:people[person]['hours']+=(app.parse(z)-app.parse(a)).total_seconds()/3600
        if not b['returned'] or not lo<=b['returned']<hi:continue
        v['trips']+=1;v['office']+=int(office);actual=b['actual_person'] or b['person'];people[actual]['trips']+=1;people[actual]['office']+=int(office)
        if b['actual_km'] is not None:v['km']+=b['actual_km']
        if b['route_status']=='excess' and b['metres'] is not None:v['excess']+=max(0,b['actual_km']-b['metres']*1.1/1000)
        if vs.get(b['vehicle'],{}).get('kind')!='bike' and b['route_status'] not in ('normal','excess'):v['unknown']+=1
        # Count each POI once per completed trip, not per click or search.
        orig=json.loads(b['original']) if b['original'] else {'destinations':json.loads(b['destinations'] or '[]')}
        seen=set()
        for ref in [*orig.get('destinations',[]),b['route_parking']]:
            if not places.REF.fullmatch(ref or ''):continue
            p=places.get(c,ref)
            if p['poi'] in seen:continue
            seen.add(p['poi']);freq[p['poi']]+=1;poi_ref[p['poi']]=ref
    for k in c.execute("SELECT vehicle,data FROM cases WHERE kind='expense' AND status='closed'"):
        d=json.loads(k['data']);date=str(d.get('date') or '')[:10]
        if first.isoformat()<=date<end.isoformat():
            try:per[k['vehicle']]['expense']+=float(d.get('amount') or 0)
            except (TypeError,ValueError):pass
    recommendations=[]
    for poi,count in freq.most_common():
        p=places.get(c,poi_ref[poi])
        if count>=3 and not p['favorite']:recommendations.append(p|{'count':count})
    rows=[{'id':vid,'name':vs[vid]['name'],**{k:round(x,1) if isinstance(x,float) else x for k,x in val.items()}} for vid,val in per.items() if vid in vs]
    required=[v['id'] for v in vs.values() if mileage.weekly_required(c,v)]
    # Current open issues are intentionally reported separately from last week's completed trips.
    issues=c.execute("SELECT COUNT(*) FROM issues WHERE status='open' AND kind IN ('里程','里程资料')").fetchone()[0]
    result={'start':first.isoformat(),'end':(end-dt.timedelta(days=1)).isoformat(),'vehicles':rows,'people':[{'name':n,**(d|{'hours':round(d['hours'],1)})} for n,d in sorted(people.items(),key=lambda x:-x[1]['hours'])],'recommendations':recommendations,'trips':sum(x['trips'] for x in rows),'km':sum(x['km'] for x in rows),'excess':round(sum(x['excess'] for x in rows),1),'unknown':sum(x['unknown'] for x in rows),'expense':round(sum(x['expense'] for x in rows),2),'checked':len(checks),'current_required':len(required),'open_issues':issues}

    if not include_finance:
        result.pop("expense",None)
        for v in rows:v.pop("expense",None)
    return result
