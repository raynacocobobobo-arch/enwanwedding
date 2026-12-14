"""Local persistent archive and backup utilities. No external file service."""
import hashlib, json, os, pathlib, shutil, sqlite3, tempfile, datetime

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def atomic_bytes(path, content):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd, name = tempfile.mkstemp(dir=path.parent, prefix='.pending-')
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(content); f.flush(); os.fsync(f.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name): os.unlink(name)

def seed_documents(data, seed, rows):
    for row in rows:
        key = row['id']; target = data/'docs'/key; source = seed/'docs'/key
        if not target.exists() and source.is_file():
            atomic_bytes(target, source.read_bytes())
            if digest(target) != digest(source): raise RuntimeError('历史档案迁移校验失败')

def evidence_path(data, evidence, case):
    if not evidence['local_path']:raise ValueError('仅保留识别记录及哈希，请向财务核对原件')
    source = data/evidence['local_path']
    if case['status'] == 'closed':
        archive = json.loads(case['data']).get('archive')
        if not archive: raise ValueError('已结单事项缺少归档索引，请联系管理员')
        source = data/archive/(evidence['sha']+source.suffix)
    if not source.is_file() or digest(source) != evidence['sha']:
        raise ValueError('凭证缺失或校验失败，请联系管理员恢复备份')
    return source

def verify(data):
    with sqlite3.connect(data/'fleet.sqlite') as c:
        c.row_factory=sqlite3.Row
        if c.execute('PRAGMA quick_check').fetchone()[0]!='ok':raise RuntimeError('数据库校验失败')
        counts={'documents':0,'evidence':0,'closed_archives':0}
        for r in c.execute('SELECT id FROM documents'):
            if not (data/'docs'/r['id']).is_file():raise RuntimeError('档案缺失: '+r['id'])
            counts['documents']+=1
        for k in c.execute('SELECT * FROM cases'):
            for e in c.execute('SELECT * FROM evidence WHERE case_id=?',(k['id'],)):
                if e['local_path']:evidence_path(data,e,k)
                counts['evidence']+=1
            if k['status']=='closed':
                d=json.loads(k['data']); manifest=data/d['archive']/'manifest.json'
                m=json.loads(manifest.read_text());
                if m['case']['id']!=k['id']:raise RuntimeError('归档索引不匹配')
                hash_only={e['id']:e['sha'] for e in c.execute("SELECT id,sha FROM evidence WHERE case_id=? AND local_path=''",(k['id'],))}
                archived={e['id']:e['sha256'] for e in m.get('evidence',[]) if e.get('retention')=='hash_only'}
                if hash_only!=archived:raise RuntimeError('仅识别凭证哈希归档不匹配')
                counts['closed_archives']+=1
        return counts

def backup(data, dest):
    data=data.resolve();dest=dest.resolve()
    if dest==data or data in dest.parents:raise ValueError('备份目标不能位于业务数据目录内')
    dest.mkdir(parents=True, exist_ok=True, mode=0o700)
    tmp=pathlib.Path(tempfile.mkdtemp(prefix='.fleet-backup-',dir=dest))
    try:
        # Reserve the SQLite writer lock while copying files and a separate read snapshot.
        # All business file mutations use the same writer lock.
        with sqlite3.connect(data/'fleet.sqlite',timeout=30) as lock:
            lock.execute('BEGIN IMMEDIATE')
            with sqlite3.connect(data/'fleet.sqlite') as src, sqlite3.connect(tmp/'fleet.sqlite') as out:
                src.backup(out)
            for name in ('docs','evidence','finance_archive','report.json'):
                p=data/name
                if p.is_dir():shutil.copytree(p,tmp/name)
                elif p.is_file():shutil.copy2(p,tmp/name)
            lock.rollback()
        counts=verify(tmp)
        atomic_bytes(tmp/'backup_manifest.json',json.dumps(counts,ensure_ascii=False).encode())
        final=dest/('fleet-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
        tmp.rename(final);return final
    except Exception:
        shutil.rmtree(tmp,ignore_errors=True);raise

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('action',choices=['verify','backup']);p.add_argument('data',type=pathlib.Path);p.add_argument('destination',type=pathlib.Path,nargs='?');a=p.parse_args()
    print(json.dumps(verify(a.data),ensure_ascii=False) if a.action=='verify' else backup(a.data,a.destination))
