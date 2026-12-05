#!/usr/bin/env python3
"""Offline checks for the redesign's static assets and release hooks."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, unquote
import re, sys, colorsys, subprocess
root = Path(__file__).resolve().parent.parent
pages = 'index play world market chronicle media devlog support account download community'.split()
stubs = {'houses':'world.html#houses','shop':'market.html#exchange','library':'chronicle.html#library','wallpapers':'media.html#wallpapers'}
errors = []
class Parser(HTMLParser):
 def __init__(self):
  super().__init__(); self.refs=[]; self.h1=0; self.lang=False; self.skip=False; self.css=[]; self.ids=set()
 def handle_starttag(self, tag, attrs):
  a=dict(attrs)
  if a.get('id'): self.ids.add(a['id'])
  if tag=='html': self.lang=bool(a.get('lang'))
  if tag=='h1': self.h1+=1
  if tag=='a' and a.get('href')=='#main': self.skip=True
  if tag=='link' and a.get('rel')=='stylesheet': self.css.append(a.get('href',''))
  self.refs += [a[k] for k in ('href','src') if a.get(k)]
# IDs created by the protected runtime scripts may be listed here when linked.
# No runtime-only fragment targets are currently used by these pages.
runtime_ids = {}
try:
 tracked = [root / p for p in subprocess.check_output(['git','ls-files','-z'], cwd=root).decode().split('\0') if p]
except (OSError, subprocess.CalledProcessError):
 tracked = [p for p in root.rglob('*') if p.is_file() and '.git' not in p.relative_to(root).parts]
for p in tracked:
 if p.is_file() and p.suffix != '.md' and not p.relative_to(root).parts[0] in ('docs','scripts') and b'TO CONFIRM' in p.read_bytes(): errors.append(f'{p.relative_to(root)}: TO CONFIRM')
for name in pages + list(stubs) + ['beta','forum','register','forgot']:
 p=root/(name+'.html'); text=p.read_text(); parser=Parser(); parser.feed(text)
 if name in pages and (parser.h1!=1 or not parser.lang or not parser.skip or not parser.css): errors.append(f'{name}: missing h1, lang, skip link or stylesheet')
 if 'PROPOSED / DRAFT redesign prototype · not live' in text: errors.append(f'{name}: draft ribbon')
for p in sorted(p for p in tracked if p.parent == root and p.suffix == '.html' and p.is_file()):
 name=p.stem; parser=Parser(); parser.feed(p.read_text())
 for ref in parser.refs:
  u=urlparse(ref)
  if u.scheme or u.netloc or u.path.startswith('/download/'): continue
  target=((root if u.path.startswith('/') else p.parent) / unquote(u.path.lstrip('/'))) if u.path else p
  if target.is_dir(): target=target/'index.html'
  if not target.is_file():
   errors.append(f'{name}: missing {ref}'); continue
  if u.fragment and target.is_file() and target.suffix == '.html':
   dest=Parser(); dest.feed(target.read_text())
   fragment=unquote(u.fragment)
   if fragment not in dest.ids and fragment not in runtime_ids.get(target.name, set()): errors.append(f'{name}: missing fragment {ref}')
# Check all stylesheets actually linked by the redesign pages. Brass and the
# warm neutrals in the palette are explicitly permitted.
allowed = {"0b0c0b","1c1b19","2a2825","3a372f","5a513f","f5f1e8","cfc8b8","a9a292","b89b62","d2bc8a","7a6640","81704f","e6d5aa","f2e9d6","1b1c1a","171817"}
styles=set()
for name in pages:
 parser=Parser(); parser.feed((root/(name+'.html')).read_text()); styles.update(parser.css)
for style in styles:
 css=(root/style).read_text()
 for token in re.findall(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)', css):
  value=token.lower()
  try:
   if value.startswith('#'):
    h=value[1:]; h=''.join(c*2 for c in h) if len(h) in (3,4) else h
    h=h[:6]
    if h in allowed: continue
    rgb=tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
    hue, saturation, _ = colorsys.rgb_to_hsv(*rgb); hue *= 360
   elif value.startswith('rgb'):
    parts=re.findall(r'[\d.]+%?',value); rgb=tuple(float(v[:-1])/100 if v.endswith('%') else float(v)/255 for v in parts[:3]); hue,saturation,_=colorsys.rgb_to_hsv(*rgb); hue*=360
   else:
    parts=re.findall(r'[\d.]+%?',value); hue=float(parts[0])%360; saturation=float(parts[1].rstrip('%'))/100
   if saturation > .2 and (15 <= hue < 55 or 180 <= hue < 260): errors.append(f'{style}: prohibited colour {token}')
  except (ValueError, IndexError): errors.append(f'{style}: cannot parse colour {token}')
for name,target in stubs.items():
 if target not in (root/(name+'.html')).read_text(): errors.append(f'{name}: incorrect redirect')
for name in ['hero-wide.webp','hero-tall.webp']:
 if (root/'assets/art'/name).stat().st_size>=60000: errors.append(f'{name}: too large')
if not (root/'assets/font/OFL.txt').is_file(): errors.append('font license missing')
app=(root/'js/app.js').read_text(); download=(root/'download.html').read_text(); support=(root/'support.html').read_text()
fallback_keys = ['version_name', 'version_code', 'size_bytes', 'published_at', 'apk_sha256', 'source_commit', 'required']
def fallback_values(text, pattern, name):
 match = re.search(pattern, text, re.DOTALL)
 if not match:
  errors.append(f'{name}: release fallback object missing')
  return {}
 values = {}
 for key in fallback_keys:
  entries = re.findall(r'\b' + re.escape(key) + r'\s*:\s*([^,\n}]+)', match.group(1))
  if len(entries) != 1 or not re.fullmatch(r'"[^"\n]*"|\d+|true|false', entries[0].strip()):
   errors.append(f'{name}: missing or invalid fallback key {key}')
  else:
   values[key] = entries[0].strip()
 return values
app_fallback = fallback_values(app, r'\bANDROID_RELEASE_FALLBACK\s*=\s*\{(.*?)\}', 'js/app.js')
support_fallback = fallback_values((root/'js/support.js').read_text(), r'window\.AKALYNTH_ANDROID_RELEASE\s*\|\|\s*\{(.*?)\}', 'js/support.js')
for key in fallback_keys:
 if key in app_fallback and key in support_fallback and app_fallback[key] != support_fallback[key]:
  errors.append(f'release fallback mismatch: {key}')
for fact in ['0.1.31-prod-v25','2026120505','2f178ec57db5f991dc0a4fbe7d3fe1f993868cdeac1aebd7a31c55526974a5af','7ffc96f78bcd2117956eed0819f3f3081a492708','47716d7964aba535224ec336ead9c3499ab1f5bac5b485fa59ec9fd08d7c4980']:
 if fact not in app or fact not in download: errors.append('release fact mismatch: '+fact)
if 'size_bytes: 43762586' not in app or 'data-android-size>41.7 MiB' not in download: errors.append('release size mismatch')
if '/download/akalynth-beta-v25.apk.sha256' not in support: errors.append('support checksum missing')
if errors:
 print('\n'.join(errors), file=sys.stderr); sys.exit(1)
print('Offline redesign checks passed.')
