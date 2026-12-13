"""Insurance projection from reviewed policies; date-only legacy data stays separate."""
import json


def summarize(rows, at):
    result = {}
    for kind in sorted({r['kind'] for r in rows}):
        group = sorted((r for r in rows if r['kind'] == kind), key=lambda r: (r['starts'], r['ends']))
        active = [r for r in group if r['starts'] <= at < r['ends']]
        future = [r for r in group if r['starts'] > at]
        past = [r for r in group if r['ends'] <= at]
        start = min((r['starts'] for r in active), default=None)
        end = max((r['ends'] for r in active), default=None)
        if end:
            for r in future:
                if r['starts'] <= end < r['ends']:
                    end = r['ends']
        next_policy = future[0] if future else None
        result[kind] = {
            'status': 'active' if active else 'gap' if future else 'expired',
            'current_start': start, 'current_end': end,
            'next_start': next_policy['starts'] if next_policy else None,
            'next_end': next_policy['ends'] if next_policy else None,
            'last_end': max((r['ends'] for r in past), default=None),
        }
    return result


def view(c, v, at):
    if v['kind'] == 'bike':
        return v
    rows = c.execute('SELECT kind,starts,ends FROM policies WHERE vehicle=?', (v['id'],)).fetchall()
    by_kind = summarize(rows, at)
    v = dict(v, insurance_by_kind=by_kind, insurance_source='policies' if '交强险' in by_kind else 'legacy')
    if '交强险' in by_kind:
        # Preserve the imported legacy dates as provenance, not as verified cover.
        v.setdefault('insurance_legacy', {'start': v.get('insurance_start'), 'end': v.get('insurance_end')})
        p = by_kind['交强险']
        v.update(insurance_start=p['current_start'][:10] if p['current_start'] else None,
                 insurance_end=p['current_end'][:10] if p['current_end'] else None)
    return v


def refresh(c, at, vid=None):
    sql = 'SELECT id,data FROM vehicles' + (' WHERE id=?' if vid is not None else '')
    for row in c.execute(sql, (str(vid),) if vid is not None else ()).fetchall():
        old = json.loads(row['data'])
        new = view(c, old, at)
        if old != new:
            c.execute('UPDATE vehicles SET data=? WHERE id=?', (json.dumps(new, ensure_ascii=False), row['id']))
