"""Read receipt bytes through stdin; never save images or send them to a remote model."""
import datetime as dt
import re, shutil, subprocess, unicodedata

def read_text(raw, ext):
    cmd = ['pdftotext','-layout','-','-'] if ext == '.pdf' else ['tesseract','stdin','stdout','-l','chi_sim+eng','--psm','6']
    if not shutil.which(cmd[0]):
        raise ValueError('本地识别组件未安装，请人工填写')
    try:
        p = subprocess.run(cmd,input=raw,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=15,check=True)
    except (subprocess.SubprocessError,OSError):
        raise ValueError('识别失败或超时，请人工填写')
    s = unicodedata.normalize('NFKC',p.stdout.decode('utf-8',errors='replace'))[:25000]
    if not s.strip():
        raise ValueError('未识别到文字，请人工填写')
    return s

def fields_from_text(kind,text):
    f = {}
    s = re.sub(r'[ \t]','',text)
    def unique(key,pattern):
        values=set(re.findall(pattern,s))
        if len(values)==1: f[key]=next(iter(values))
    if kind=='expense':
        unique('amount',r'(?:实付金额|实付|支付金额|价税合计|应付金额|合计金额|付款金额|总金额|交易金额|合计)[:：]?[¥￥]?\s*(\d{1,8}(?:\.\d{1,2})?)(?![\d.,])')
        dates=set()
        for y,m,d in re.findall(r'(?<!\d)(20\d{2})[年./-]\s*(\d{1,2})[月./-]\s*(\d{1,2})(?:日)?(?!\d)',s):
            try: dates.add(dt.date(int(y),int(m),int(d)).isoformat())
            except ValueError: pass
        if len(dates)==1: f['date']=next(iter(dates))
        categories={name for name,words in [('充电',('充电',)),('加油',('加油','汽油','柴油')),('停车',('停车','泊车')),('通行',('通行费','高速','ETC')),('维修保养',('维修','保养')),('年检',('年检',)),('保险',('保费','保险'))] if any(w in s for w in words)}
        if len(categories)==1: f['category']=next(iter(categories))
    elif kind=='insurance':
        unique('number',r'保单(?:号码|号|编号)[:：]?([A-Za-z0-9-]{6,60})')
        unique('premium',r'(?:合计保费|总保费|保险费合计|实收保费)[:：]?[¥￥]?\s*(\d{1,8}(?:\.\d{1,2})?)(?![\d.,])')
    return f

def propose(kind,raw,ext):
    try:
        f=fields_from_text(kind,read_text(raw,ext))
        result={'fields':f,'source':'本地OCR' if ext!='.pdf' else '本地PDF文字层'}
        if not f: result['error']='未提取到明确字段，请人工填写'
        return result
    except ValueError as e:
        return {'fields':{},'source':'本地识别','error':str(e)}
