import datetime as dt, calendar, os
import app, mileage

def events(c,month):
    first=dt.date.fromisoformat(month+'-01'); last=first.replace(day=calendar.monthrange(first.year,first.month)[1]); today=app.now().date(); out=[]
    def emit(v,day,kind,title,ref,phase='due',unverified=False):
        if first<=day<=last:
            out.append(dict(id=f"{v['id']}:{ref}:{phase}:{day}",vehicle=v['id'],date=day.isoformat(),kind=kind,title=title,phase=phase,unverified=bool(unverified)))
    def deadline(v,value,kind,title,ref,tiers,unverified=False):
        if not value:return
        try: due=dt.date.fromisoformat(str(value)[:10])
        except ValueError: emit(v,today,kind,title+'日期需核对',ref,'attention',True);return
        emit(v,due,kind,title,ref,'due',unverified)
        for n in tiers:emit(v,due-dt.timedelta(days=n),kind,title+'（提前'+str(n)+'天）',ref,'reminder',unverified)
        if due<today:emit(v,today,kind,title+'（已到期 '+due.isoformat()+'）',ref,'overdue',unverified)
    for v in app.vehicles(c):
        vid=v['id']
        if mileage.weekly_required(c,v):
            due=dt.date.fromisoformat(mileage.weekly_due(c,v)); emit(v,due,'mileage','每周里程核对','mileage:'+due.isoformat())
            if due<today:emit(v,today,'mileage','每周里程核对逾期','mileage:'+due.isoformat(),'overdue')
            for r in c.execute("SELECT at FROM mileage_readings WHERE vehicle=? AND kind='weekly' AND at LIKE ?",(vid,month+'%')):
                emit(v,dt.date.fromisoformat(r['at'][:10]),'mileage','里程核对已完成','mileage:'+r['at'],'done')
        if v['kind']!='bike':
            for kind,p in v.get('insurance_by_kind',{}).items():
                if p['status']=='active':
                    end=p['current_end']
                    deadline(v,end,'insurance',kind+'到期',kind+':'+end,[60,30,7])
                else:
                    emit(v,today,'insurance',kind+'当前有效期需确认',kind+':gap','attention',True)
                    if p['next_end']:deadline(v,p['next_end'],'insurance',kind+'后续保单到期',kind+':'+p['next_end'],[60,30,7],True)
            if '交强险' not in v.get('insurance_by_kind',{}):
                deadline(v,v.get('insurance_end'),'insurance','保险到期（台账）','insurance:'+str(v.get('insurance_end')),[60,30,7],not v.get('verified') or bool(v.get('audit')))
                if not v.get('insurance_start') or not v.get('insurance_end') or not v['insurance_start']<=today.isoformat()<v['insurance_end'] or v.get('audit'):
                    emit(v,today,'insurance','当前保单资料需确认','insurance:missing','attention',True)
            deadline(v,v.get('inspection_end'),'inspection','年检到期','inspection:'+str(v.get('inspection_end')),[60,30,7],not v.get('verified'))
            if not v.get('inspection_end'):emit(v,today,'inspection','年检日期缺失','inspection:missing','attention',True)
        deadline(v,v.get('service_date'),'service','保养到期','service:'+str(v.get('service_date')),[30,7])
        if v['kind']!='bike' and not v.get('service_date') and not v.get('service_km'):emit(v,today,'service','保养周期未登记','service:missing','attention',True)
        if v.get('service_km') and v.get('mileage') is not None and v['mileage']>=v['service_km']:emit(v,today,'service','已达到保养里程','km:'+str(v['service_km']),'attention')
        for issue in c.execute("SELECT id,created,kind FROM issues WHERE vehicle=? AND status='open' AND kind='安全'",(vid,)):
            emit(v,today,'safety','安全问题未解决，暂停使用',issue['id'],'attention')
        cycle=v.get('check_cycle') or ''
        if cycle:
            start=1 if '1-15' in cycle else 15; due=15 if start==1 else min(30,last.day)
            done=c.execute('SELECT at FROM checks WHERE vehicle=? AND at LIKE ? ORDER BY at DESC',(vid,month+'%')).fetchone()
            if done:emit(v,dt.date.fromisoformat(done['at'][:10]),'check','定期验车已完成',month,'done')
            else:
                emit(v,first.replace(day=start),'check','定期验车开始',month,'reminder')
                emit(v,first.replace(day=due-5),'check','定期验车提前提醒',month,'reminder')
                emit(v,first.replace(day=due),'check','定期验车截止',month)
                if first<=today<=last and today.day>due:emit(v,today,'check','本月验车逾期',month,'overdue')
        elif v['kind']!='bike':emit(v,today,'check','未设置验车周期','check:missing','attention',True)
    return sorted(out,key=lambda e:(e['date'],e['vehicle'],e['kind'],e['phase']))

def recipients(v):
    if v.get('manager') and v['manager'] in app.users() and not app.users()[v['manager']].get('disabled') and app.users()[v['manager']].get('active') is not False:return [v['manager']]
    fallback=os.getenv('FLEET_REMINDER_OWNER','').strip()
    admins=[n for n,u in app.users().items() if u.get('role')=='admin' and not u.get('disabled') and u.get('active') is not False and u.get('permissions',{}).get('fleet') not in ('hidden','r')]
    return [fallback] if fallback in admins else admins
