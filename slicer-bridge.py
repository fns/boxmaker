#!/usr/bin/env python3
"""BoxMaker-only local 3MF handoff. No LAN listener, shell, arbitrary commands or paths."""
import argparse, io, json, math, os, plistlib, re, subprocess, time, urllib.parse, uuid, zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from xml.etree import ElementTree as ET

HOST='127.0.0.1'
PORT=47823
ORIGINS={'http://localhost:8000','http://127.0.0.1:8000'}
APP_CANDIDATES=(Path('/Applications/PrusaSlicer.app'),
                Path('/Applications/Original Prusa Drivers/PrusaSlicer.app'),
                Path.home()/'Applications/PrusaSlicer.app')
APP=Path(os.environ['BOXMAKER_PRUSASLICER_APP']).expanduser() if os.environ.get('BOXMAKER_PRUSASLICER_APP') else next((p for p in APP_CANDIDATES if p.is_dir()),APP_CANDIDATES[0])
SLICER=APP/'Contents/MacOS/PrusaSlicer'
SLICER_PREFS=Path.home()/'Library/Application Support/PrusaSlicer/PrusaSlicer.ini'
MAX_BYTES=16*1024*1024
MAX_MODEL=64*1024*1024
NS='{http://schemas.microsoft.com/3dmanufacturing/core/2015/02}'
ENTRIES={'[Content_Types].xml','_rels/.rels','3D/3dmodel.model'}
OUT=Path.home()/'Downloads'/'BoxMaker - Slicer plates'
TAGS=plistlib.dumps(['Orange\n1'],fmt=plistlib.FMT_BINARY).hex()
DRY_RUN=False

def validate(data):
    with zipfile.ZipFile(io.BytesIO(data),'r') as z:
        names=z.namelist()
        if len(names)!=3 or set(names)!=ENTRIES: raise ValueError('Only BoxMaker generic mesh-only 3MF files are allowed.')
        if any(i.file_size>MAX_MODEL or i.flag_bits&1 for i in z.infolist()): raise ValueError('Invalid or excessively large model.')
        if z.getinfo('_rels/.rels').file_size>4096 or z.getinfo('[Content_Types].xml').file_size>8192: raise ValueError('Unexpected package metadata.')
        raw=z.read('3D/3dmodel.model')
        for s in (raw,z.read('_rels/.rels'),z.read('[Content_Types].xml')):
            if b'<!DOCTYPE' in s.upper() or b'<!ENTITY' in s.upper(): raise ValueError('XML declarations are not allowed.')
        relations=ET.fromstring(z.read('_rels/.rels'))
        if len(relations)!=1 or relations[0].attrib.get('Target')!='/3D/3dmodel.model' or relations[0].attrib.get('TargetMode','Internal')!='Internal': raise ValueError('Invalid package relationship.')
        root=ET.fromstring(raw)
        if root.tag!=NS+'model' or root.attrib.get('unit')!='millimeter': raise ValueError('Expected millimeter mesh model.')
        allowed={'model','metadata','resources','basematerials','base','object','mesh','vertices','vertex','triangles','triangle','build','item'}
        if any(not e.tag.startswith(NS) or e.tag[len(NS):] not in allowed for e in root.iter()): raise ValueError('Unexpected model element.')
        res=root.find(NS+'resources');build=root.find(NS+'build')
        if res is None or build is None: raise ValueError('Missing model resources or build.')
        ids=set(); nv=nt=0
        for o in res.findall(NS+'object'):
            ident=o.attrib.get('id');mesh=o.find(NS+'mesh')
            if not ident or ident in ids or mesh is None or o.attrib.get('type')!='model': raise ValueError('Invalid mesh object.')
            ids.add(ident)
            v=mesh.find(NS+'vertices');t=mesh.find(NS+'triangles')
            if v is None or t is None or not len(v) or not len(t): raise ValueError('Empty mesh.')
            nv+=len(v);nt+=len(t)
            if nv>1000000 or nt>2000000 or len(ids)>80: raise ValueError('Model exceeds mesh limits.')
            for q in v:
                if q.tag!=NS+'vertex' or any(not math.isfinite(float(q.attrib[k])) or abs(float(q.attrib[k]))>2000 for k in ('x','y','z')): raise ValueError('Invalid vertex.')
            for q in t:
                if q.tag!=NS+'triangle' or any(not 0<=int(q.attrib[k])<len(v) for k in ('v1','v2','v3')): raise ValueError('Invalid triangle.')
        if not ids or not len(build): raise ValueError('No printable model.')
        for item in build:
            if item.tag!=NS+'item' or item.attrib.get('objectid') not in ids: raise ValueError('Invalid build item.')
            tr=item.attrib.get('transform','').split()
            if tr and (len(tr)!=12 or any(not math.isfinite(float(x)) or abs(float(x))>2000 for x in tr)): raise ValueError('Invalid transform.')
    return len(ids)

def sanitized(raw):
    name=urllib.parse.unquote(raw or 'BoxMaker plate.3mf')[:160]
    name=re.sub(r'[^\w .-]','_',name,flags=re.UNICODE).strip(' .-')
    if not name.lower().endswith('.3mf'): name+=' .3mf'
    return name[:120].removesuffix('.3mf').rstrip(' .-')+'.3mf'

def imported_project(dest):
    # PrusaSlicer persists an entry in this section only after opening a project.
    # The unique destination filename avoids accepting a stale previous launch.
    try:
        in_recent=False
        for line in SLICER_PREFS.read_text(encoding='utf-8').splitlines():
            if line.startswith('['):
                in_recent=line.strip()=='[recent_projects]'
            elif in_recent and '=' in line and line.split('=',1)[1].strip()==str(dest):
                return True
    except (OSError, UnicodeError):
        pass
    return False


def open_plate(dest):
    # LaunchServices document events + the user's single_instance preference can
    # silently discard a file. Pass it as a real CLI argument, explicitly opt
    # out of single-instance forwarding, and leave the existing project alone.
    proc=subprocess.Popen([str(SLICER),'--no-single-instance',str(dest)],
                          stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,
                          stderr=subprocess.DEVNULL,start_new_session=True)
    deadline=time.monotonic()+25
    while time.monotonic()<deadline:
        if proc.poll() is not None:
            raise RuntimeError(f'PrusaSlicer exited before confirming import (code {proc.returncode}).')
        if imported_project(dest):
            return proc.pid
        time.sleep(0.25)
    raise RuntimeError('PrusaSlicer launched, but did not confirm opening this plate. The 3MF is saved in Downloads/BoxMaker - Slicer plates; check the new slicer window before retrying.')


class Handler(BaseHTTPRequestHandler):
    server_version='BoxMakerLocal/1.0'
    def log_message(self,fmt,*args): pass
    def allowed(self):
        return self.headers.get('Host') in {f'127.0.0.1:{PORT}',f'localhost:{PORT}'} and self.headers.get('Origin') in ORIGINS
    def cors(self):
        self.send_header('Access-Control-Allow-Origin',self.headers['Origin'])
        self.send_header('Vary','Origin')
        self.send_header('Access-Control-Allow-Methods','POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers','Content-Type, X-BoxMaker-Request, X-BoxMaker-Name')
        if self.headers.get('Access-Control-Request-Private-Network')=='true':self.send_header('Access-Control-Allow-Private-Network','true')
        self.send_header('Cache-Control','no-store')
    def send_json(self,code,obj):
        b=json.dumps(obj).encode('utf-8');self.send_response(code)
        if self.allowed():self.cors()
        self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
    def do_OPTIONS(self):
        if not self.allowed() or self.path!='/open' or self.headers.get('Access-Control-Request-Method')!='POST':return self.send_json(403,{'error':'Origin or route not allowed'})
        self.send_response(204);self.cors();self.send_header('Content-Length','0');self.end_headers()
    def do_GET(self):
        if not self.allowed() or self.path!='/health':return self.send_json(403,{'error':'Not allowed'})
        self.send_json(200,{'ok':SLICER.is_file(),'app':'PrusaSlicer','localOnly':True})
    def do_POST(self):
        if not self.allowed() or self.path!='/open' or self.headers.get('X-BoxMaker-Request')!='1' or self.headers.get('Content-Type')!='application/octet-stream':return self.send_json(403,{'error':'Only the local BoxMaker handoff is allowed'})
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=MAX_BYTES: return self.send_json(413,{'error':'Model is too large or empty'})
            self.connection.settimeout(10);data=self.rfile.read(n)
            if len(data)!=n: raise ValueError('Incomplete upload')
            count=validate(data)
            if DRY_RUN:return self.send_json(200,{'ok':True,'dryRun':True,'objects':count})
            if not SLICER.is_file():raise ValueError('PrusaSlicer is not installed on this Mac')
            OUT.mkdir(exist_ok=True,mode=0o700)
            dest=OUT/(time.strftime('%Y%m%d-%H%M%S')+'-'+uuid.uuid4().hex[:6]+'-'+sanitized(self.headers.get('X-BoxMaker-Name')))
            fd=os.open(dest,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
            with os.fdopen(fd,'wb') as f:f.write(data)
            subprocess.run(['/usr/bin/xattr','-wx','com.apple.metadata:_kMDItemUserTags',TAGS,str(dest)],check=True,timeout=5)
            pid=open_plate(dest)
            self.send_json(200,{'ok':True,'file':str(dest.relative_to(Path.home()/'Downloads')),'objects':count,'pid':pid,'importConfirmed':True})
        except (ValueError,KeyError,ET.ParseError,zipfile.BadZipFile) as e:
            self.send_json(400,{'ok':False,'error':str(e)})
        except Exception as e:
            self.send_json(500,{'ok':False,'error':'Local handoff could not open the saved plate: '+str(e)})

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--dry-run',action='store_true');a.add_argument('--port',type=int,default=PORT);args=a.parse_args();DRY_RUN=args.dry_run;PORT=args.port
    if not 1024<=PORT<=65535:raise SystemExit('Invalid port')
    class Server(ThreadingHTTPServer):
        daemon_threads=True
    Server((HOST,PORT),Handler).serve_forever()
