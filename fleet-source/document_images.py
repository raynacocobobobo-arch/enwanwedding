"""Current document photos only; financial evidence/PDFs are never rewritten."""
import io,hashlib,pathlib,re,json,sys
import app,local_storage
IMAGES={'.jpg','.jpeg','.png','.webp'}

def convert(content):
 try:
  from PIL import Image,ImageOps
 except ImportError:raise ValueError('服务器尚未安装Pillow图片处理组件，请联系管理员；原档案未修改')
 try:
  with Image.open(io.BytesIO(content)) as source:
   if source.width*source.height>40_000_000 or getattr(source,'n_frames',1)!=1:raise ValueError('图片尺寸过大或不是单张证件照片')
   im=ImageOps.exif_transpose(source).convert('RGBA');im.thumbnail((2400,2400),Image.Resampling.LANCZOS)
   bg=Image.new('RGB',im.size,'white');bg.paste(im,mask=im.getchannel('A'));out=io.BytesIO();bg.save(out,'WEBP',quality=90,method=6)
   result=out.getvalue()
  with Image.open(io.BytesIO(result)) as verify:verify.load()
  return result
 except ValueError:raise
 except Exception:raise ValueError('图片无法解码，请重新上传清晰证件照片')

def save(c,v,person,name,ext,content,x):
 old=str(x.get('replace') or '');previous=None
 if old:
  previous=c.execute('SELECT * FROM documents WHERE id=? AND vehicle=?',(old,v['id'])).fetchone()
  if not previous or pathlib.Path(old).suffix.lower() not in IMAGES or ext not in IMAGES or x.get('confirmed') is not True:raise ValueError('仅能替换本车已有图片，且须核对新版证件')
 if ext in IMAGES:
  content=convert(content);ext='.webp';name=pathlib.Path(name).stem+ext
 key=hashlib.sha256(content+v['id'].encode()).hexdigest()[:24]+ext
 local_storage.atomic_bytes(app.DATA/'docs'/key,content)
 c.execute('INSERT OR IGNORE INTO documents VALUES(?,?,?,?,?)',(key,v['id'],name,'财务或管理员上传',0 if old else 1))
 if old:
  c.execute('UPDATE documents SET review=0 WHERE id=?',(key,))
  if old!=key:
   c.execute('DELETE FROM documents WHERE id=?',(old,))
   c.execute('CREATE TABLE IF NOT EXISTS retired_document_images(id TEXT PRIMARY KEY)')
   c.execute('INSERT OR IGNORE INTO retired_document_images VALUES(?)',(old,))
 app.log(c,person,'document_replace' if old else 'document',{'id':key,'replaced':old})
 return {'id':key}

def cleanup():
 # The replacement is already committed. Retry failures on the next worker run.
 # Never delete any file still referenced by the database or any PDF/financial evidence.
 try:
  with app.db(True) as c:
   c.execute('CREATE TABLE IF NOT EXISTS retired_document_images(id TEXT PRIMARY KEY)')
   for r in c.execute('SELECT id FROM retired_document_images').fetchall():
    key=r['id']
    if not re.fullmatch(r'[a-f0-9]{24}\.(jpg|jpeg|png|webp)',key):continue
    if c.execute('SELECT 1 FROM documents WHERE id=?',(key,)).fetchone():continue
    try:(app.DATA/'docs'/key).unlink(missing_ok=True)
    except OSError:continue
    c.execute('DELETE FROM retired_document_images WHERE id=?',(key,))
 except Exception as e:print('旧证件图片清理待重试: '+type(e).__name__,file=sys.stderr)
