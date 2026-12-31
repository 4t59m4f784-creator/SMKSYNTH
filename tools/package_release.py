#!/usr/bin/env python3
"""Package the version in RELEASE.json and assemble the GitHub Pages website."""
from pathlib import Path
import argparse,hashlib,io,json,os,shutil,subprocess,tarfile,zipfile
ROOT=Path(__file__).resolve().parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def radio_sources(z,prefix):
 base=Path(os.environ['SMK_WIRELESS_BASE'])
 for repo,name,pin in ((base,'fm1-base','1842e0b8ba8210474712ef7a00f8c50e0c84411a'),
                       (base/'bsp','fm1-base/bsp','bf64799aec26bf617eefb67b8515357ba3b5d503')):
  archive=subprocess.check_output(['git','-C',str(repo),'archive','--format=tar',pin])
  with tarfile.open(fileobj=io.BytesIO(archive)) as sources:
   for member in sources:
    if member.isfile():
     path=f'{prefix}/vendor/{name}/{member.name}'
     entry=zipfile.ZipInfo(path,date_time=(2026,11,15,0,0,0))
     entry.create_system=3;entry.external_attr=(0o100000|member.mode)<<16
     z.writestr(entry,sources.extractfile(member).read(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)

def package(destination,reuse_release=False):
 info=json.loads((ROOT/'RELEASE.json').read_text());version=info['version'];out=ROOT/'releases'/version;out.mkdir(parents=True,exist_ok=True)
 archive=out/f'SMKSYNTH-{version}-source.zip'
 if not reuse_release:
  with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
   names=subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard'],cwd=ROOT,text=True).splitlines()
   for name in sorted(set(names)):
    p=ROOT/name;rel=Path(name)
    if not p.is_file() or rel.parts[0]=='site' or any(x in rel.parts for x in ['.git','build','experimental','validation','releases','node_modules','__pycache__']):continue
    if p.suffix in ['.zip','.fwsc','.pcm','.smksynth','.wav','.mp4','.pyc','.gz']:continue
    if p.suffix in ['.wasm','.bin'] and not str(rel).startswith(('factory/','web/simulator/')):continue
    if name in ['.github/workflows/physical-controls.yml','tools/check_controls_candidate.py','tools/package_controls_candidate.py']:continue
    entry=zipfile.ZipInfo(f'SMKSYNTH-{version}-source/'+name,date_time=(2026,11,15,0,0,0))
    entry.create_system=3;entry.external_attr=(0o100755 if p.stat().st_mode&0o111 else 0o100644)<<16
    z.writestr(entry,p.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
   if info.get('midi_mode_wifi'):radio_sources(z,f'SMKSYNTH-{version}-source')
  shutil.copy2(ROOT/'RELEASE.json',out/'RELEASE.json')
  assets=sorted(p for p in out.iterdir() if p.is_file() and p.name!='SHA256SUMS.txt')
  (out/'SHA256SUMS.txt').write_text(''.join(sha(p)+'  '+p.name+'\n' for p in assets))
 dest=Path(destination);dest.mkdir(parents=True,exist_ok=True)
 for name in ['index.html','style.css','i18n.js','es.js']:shutil.copy2(ROOT/'web/site'/name,dest/name)
 for source,name in [(ROOT/'web/companion','companion'),(ROOT/'web/install','install'),(ROOT/'web/install-elite','install-elite'),(ROOT/'web/backup','backup'),(ROOT/'web/simulator','simulator'),(ROOT/'docs','docs'),(ROOT/'docs/images','assets'),(out,'downloads')]:shutil.copytree(source,dest/name,dirs_exist_ok=True)
 shutil.copytree(ROOT/'web/mpc',dest/'mpc',dirs_exist_ok=True)
 shutil.copytree(ROOT/'web/3ds',dest/'3ds',dirs_exist_ok=True)
 if (ROOT/'experimental/tuning-tf1').exists():shutil.copytree(ROOT/'experimental/tuning-tf1',dest/'experimental/tuning-tf1',dirs_exist_ok=True)
 for folder in ['sub-osc-su1','endless-midi-su2','endless-midi-su3','endless-midi-ps1','endless-midi-ps2','endless-midi-ps3']:
  if (ROOT/'experimental'/folder).exists():shutil.copytree(ROOT/'experimental'/folder,dest/'experimental'/folder,dirs_exist_ok=True)
 for name in ['README.md','LICENSE','LICENSING.md','CREDITS.md','CHANGELOG.md','RELEASE.json']:shutil.copy2(ROOT/name,dest/name)
 print(json.dumps(dict(destination=str(dest),version=version,source_sha256=sha(archive))))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('destination');p.add_argument('--reuse-release',action='store_true');a=p.parse_args();package(a.destination,a.reuse_release)
