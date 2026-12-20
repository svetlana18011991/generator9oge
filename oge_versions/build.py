from pathlib import Path
import re, json, os, sys, time, subprocess, urllib.parse
def git(*a):return subprocess.check_output(['git',*a])
head=git('rev-parse','HEAD').decode().strip()
now=int(time.time())
out=Path(sys.argv[1])
out.mkdir()
versions={}
if len(sys.argv)>2:
 prev=json.loads(Path(sys.argv[2]).read_text())
 assert prev['active']==sys.argv[3][:12]
 for k,v in prev['versions'].items():
  assert re.fullmatch('[a-f0-9]{40}',v['sha']) and v['sha'][:12]==k
  if not v['retired']:v['retired']=now
  if now-v['retired']<23*86400:versions[k]=v
versions[head[:12]]={'sha':head,'retired':None}
def tree(sha):
 files={}
 for e in git('ls-tree','-rz',sha).split(b'\0'):
  if not e:continue
  meta,name=e.split(b'\t',1)
  name=name.decode()
  if any(p.startswith('.') for p in Path(name).parts) or name.split('/')[0] in ('tests','CNAME','oge_versions'):continue
  if meta.startswith(b'100'):files[name]=meta.split()[-1].decode()
 return files
def put(name,data):
 p=out/name;p.parent.mkdir(parents=True,exist_ok=True)
 if isinstance(data,str):data=data.encode()
 p.write_bytes(data)
current=tree(head)
for name,oid in current.items():
 if name not in ('index.html','v.html'):put(name,git('cat-file','blob',oid))
for k,v in versions.items():
 files=tree(v['sha'])
 html=git('cat-file','blob',files['index.html']).decode()
 def replace(m):
  name=urllib.parse.unquote(urllib.parse.urlsplit(m[2]).path).removeprefix('./')
  if name not in files:return m[0]
  oid=files[name]
  if current.get(name)!=oid:
   name='oge-objects/'+oid+Path(name).suffix
   if not (out/name).exists():put(name,git('cat-file','blob',oid))
  return m[1]+name+'?v='+oid[:16]+m[3]
 html=re.sub(r'(<script\b[^>]*?\bsrc=["\x27])([^"\x27]{1,250})(["\x27])',replace,html,flags=re.I)
 html=html.replace('<head>','<head><script>window.ogeVersion="'+k+'";</script>',1)
 if k==head[:12]:put('index.html',html)
 put('oge-archive/'+k+'/index.html',html.replace('<head>','<head><base href="../../">',1))
put('v.html','''<!doctype html><meta charset="utf-8"><title>ОГЭ · Вариант ученика</title><p>Открываем вариант…</p><script>const m=location.hash.match(/^#([a-f0-9]{12})\\.([a-zA-Z0-9_-]+)$/);if(m&&'''+json.dumps(list(versions))+'''.includes(m[1]))location.replace('oge-archive/'+m[1]+'/index.html#student='+m[2]);else document.querySelector('p').textContent='Срок действия ссылки истёк или ссылка указана не полностью. Обратитесь к учителю.'</script>''')
put('oge-release.json',json.dumps(dict(active=head[:12],versions=versions)))
put('.nojekyll','')
size=sum(x.stat().st_size for x in out.rglob('*') if x.is_file())
print('Size:',size,'versions:',len(versions))
if size>950000000:raise ValueError('Publication too large')

