#!/usr/bin/env python3
"""Check the assembled public release, without rebuilding firmware or changing banks."""
import argparse
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import unquote, urlparse
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.meta = {}

    def handle_starttag(self, tag, attrs):
        self.links.extend(v for k, v in attrs if k in ('href', 'src') and v)
        if tag=='meta':
            a=dict(attrs)
            self.meta[a.get('property',a.get('name'))]=a.get('content')


class InstallerLayout(HTMLParser):
    def __init__(self):
        super().__init__()
        self.boxes = []
        self.summaries = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'section' or 'guide-box' in a.get('class', '').split() or a.get('id') in {'novidades-versao', 'preparacao', 'instalar', 'depois-instalacao', 'recuperacao'}:
            self.boxes.append((a.get('id'), tag, 'open' in a))
        if tag == 'summary':
            self.summaries.append(a)


def check_installer_layout(html, release):
    layout = InstallerLayout()
    layout.feed(html)
    assert layout.boxes == [
        ('novidades-versao', 'section', False),
        ('preparacao', 'details', False),
        ('instalar', 'section', False),
        ('depois-instalacao', 'details', False),
        ('recuperacao', 'details', False),
    ], 'Installer order, fixed boxes or default-collapsed sections changed; see AGENTS.md'
    assert all(a.get('data-pt') and a.get('data-en') for a in layout.summaries[:3]), 'Guide summaries need PT/EN labels'
    highlights = re.search(r'<section[^>]*id="novidades-versao".*?</section>', html, re.S).group()
    assert release['version'] in highlights and release['edition'] in highlights, 'Release box must show current version and edition'


def check_pocket_downloads(assets):
    release_directory = None
    for link in assets:
        url = urlparse(link)
        folder, _ = url.path.rsplit('/', 1)
        match = re.fullmatch(
            r'/4t59m4f784-creator/SMKSYNTH-Pocket-Studio/releases/download/[^/]+',
            folder,
        )
        assert url.scheme == 'https' and url.netloc == 'github.com' and match, f'Unpinned download: {link}'
        directory = f'https://github.com{folder}'
        assert release_directory in (None, directory), 'Pocket Studio downloads point to different releases'
        release_directory = directory

    with urlopen(f'{release_directory}/SHA256SUMS.txt', timeout=30) as response:
        checksums = {name: sha for sha, name in (line.split() for line in response.read().decode().splitlines())}

    for link in sorted(assets):
        name = urlparse(link).path.rsplit('/', 1)[1]
        with urlopen(link, timeout=30) as response:
            payload_sha = hashlib.sha256(response.read()).hexdigest()
        assert checksums.get(name) == payload_sha, f'Pocket Studio checksum mismatch: {name}'


def check(site, verify_pocket_downloads=False):
    site = site.resolve()
    release = json.loads((ROOT / 'RELEASE.json').read_text())
    version = release['version']

    def digest(path):
        return hashlib.sha256(path.read_bytes()).hexdigest()

    def dependency(page, link):
        url = urlparse(link)
        if url.scheme or url.netloc or not url.path:
            return
        assert not url.path.startswith('/'), f'Project-root URL: {page}: {link}'
        target = (page.parent / unquote(url.path)).resolve()
        assert target.is_relative_to(site), f'Outside public site: {page}: {link}'
        assert target.exists(), f'Missing public dependency: {page}: {link}'

    for folder in ('', 'install', 'backup', 'simulator'):
        page = site / folder / 'index.html'
        source = ROOT / 'web' / (folder or 'site') / 'index.html'
        assert page.read_bytes() == source.read_bytes(), f'Stale public page: {folder or "home"}'
        html = page.read_text()
        assert 'i18n.js' in html, f'Missing language support: {page}'
        if folder == 'install':
            check_installer_layout(html, release)
        parser = Links()
        parser.feed(html)
        if folder in ('', 'install'):
            origin='https://4t59m4f784-creator.github.io/SMKSYNTH/'
            assert parser.meta['og:url']==origin+('install/' if folder else '')
            assert parser.meta['og:image']==origin+'assets/smksynth-social-companion-150.png'
            assert parser.meta['og:image:width']=='1200' and parser.meta['og:image:height']=='630'
            assert parser.meta['twitter:card']=='summary_large_image'
            card=(site/'assets/smksynth-social-companion-150.png').read_bytes()
            assert card[:8]==b'\x89PNG\r\n\x1a\n' and int.from_bytes(card[16:20],'big')==1200 and int.from_bytes(card[20:24],'big')==630
        if folder == '':
            embeds = re.findall(r'youtube(?:-nocookie)?\.com/embed/([A-Za-z0-9_-]+)', html)
            watches = re.findall(r'youtube\.com/watch\?v=([A-Za-z0-9_-]+)', html)
            assert embeds and watches and set(watches) <= set(embeds), 'Demo video link differs from embedded video'
        for link in parser.links:
            dependency(page, link)
            if 'docs/' in link and link.endswith('.md') and not link.endswith('.en.md'):
                dependency(page, link[:-3] + '.en.md')

    pocket_assets = set()
    for entry in ('index.html', 'en.html'):
        page = site / '3ds' / entry
        assert page.read_bytes() == (ROOT / 'web/3ds' / entry).read_bytes(), f'Stale Pocket Studio page: {entry}'
        parser = Links()
        parser.feed(page.read_text())
        for link in parser.links:
            dependency(page, link)
        canonical = 'https://4t59m4f784-creator.github.io/SMKSYNTH/3ds/'
        assert parser.meta['og:url'] == canonical + ('' if entry == 'index.html' else entry)
        image_url = parser.meta['og:image']
        assert image_url.startswith(canonical) and image_url.endswith('.jpg')
        image_name = image_url.removeprefix(canonical)
        assert '/' not in image_name
        image = (page.parent / image_name).read_bytes()
        assert image.startswith(b'\xff\xd8\xff'), 'Pocket Studio social image must be JPEG'
        assert parser.meta.get('twitter:image') == image_url
        assert parser.meta.get('og:image:width') == '1200' and parser.meta.get('og:image:height') == '630'
        assets = {link for link in parser.links if '/releases/download/' in link}
        assert {Path(urlparse(link).path).suffix for link in assets} == {'.cia', '.3dsx'}, f'Missing Pocket Studio downloads: {entry}'
        if pocket_assets:
            assert assets == pocket_assets, 'Pocket Studio downloads differ between PT and EN'
        pocket_assets = assets
    if verify_pocket_downloads:
        check_pocket_downloads(pocket_assets)

    # Archived 1.2.0 must keep working for interrupted installations.
    legacy = site / 'install/legacy-1-2-0/index.html'
    parser = Links()
    parser.feed(legacy.read_text())
    for link in parser.links:
        dependency(legacy, link)

    parser = Links()
    elite = site / 'install-elite/index.html'
    parser.feed(elite.read_text())
    assert 'language.js' in (elite.parent / 'controller.js').read_text()
    for link in parser.links:
        dependency(elite, link)

    for folder in ('install', 'install-elite', 'backup', 'simulator', 'companion'):
        for script in (site / folder).glob('*.js'):
            for link in re.findall(r'''(?:from\s*|fetch\(|addModule\(|new URL\()\s*['"]([^'"]+)['"]''', script.read_text()):
                dependency(script, link)

    assert (site / 'i18n.js').read_bytes() == (ROOT / 'web/site/i18n.js').read_bytes()
    comp=site/'companion'
    for f in (ROOT/'web/companion').rglob('*'):
        if f.is_file() and not f.name.startswith('.'):
            assert digest(comp/f.relative_to(ROOT/'web/companion')) == digest(f), f'Missing Companion file {f}'
    for name in ('index.html','install/index.html'):
        assert 'companion/' in (site/name).read_text()
    pins = json.loads((site / 'install/manifest.json').read_text())
    assert set(pins)=={'pro','elite'}
    for model, config in pins.items():
        for kind in ['release','update']:
            pin=config[kind]
            assert release.get('model_versions', {}).get(model, version) in pin['name'], f'Wrong release label: {model}/{kind}'
            assert pin['product'].startswith(config['model']+'_')
            path=site/'install'/pin['url']
            assert path.stat().st_size==pin['size'] and digest(path)==pin['sha'], f'Invalid package: {model}/{kind}'
    assert digest(site / 'simulator/obervave-voice.wasm') == release['wasm_sha256'], 'Changed simulator WASM'
    assert (site / 'simulator/factory-session.bin').read_bytes() == (ROOT / 'factory/simulator-session.bin').read_bytes(), 'Changed factory session'
    for language in ('PT','EN','ES'):
        for kind in ('Manual','A3'):
            name = f'SMKSYNTH-{kind}-{language}.pdf'
            file = site/'docs/pdf/companion'/name
            preview = 'companion-' + kind + '-' + language + '.png'
            assert file.read_bytes().startswith(b'%PDF-') and digest(file)==digest(ROOT/'docs/pdf/companion'/name), name
            assert digest(site/'assets'/preview)==digest(ROOT/'docs/images'/preview), preview
            assert name in (site/'README.md').read_text(), name
        index = 'README.md' if language=='PT' else f'README.{language.lower()}.md'
        assert (site/'docs'/index).is_file(), index
    assert digest(site/'es.js')==digest(ROOT/'web/site/es.js')
    for language in ('PT', 'EN'):
        for kind in ('Quick-Start', 'Manual'):
            pdf = site / 'docs/pdf' / f'SMKSYNTH-{release.get("documentation_version", version)}-{kind}-{language}.pdf'
            assert pdf.read_bytes().startswith(b'%PDF-'), f'Missing PDF: {pdf}'
    assert (site / 'downloads' / f'SMKSYNTH-{version}-source.zip').is_file()
    print(f'PASS: public {version} pages, PT/EN/ES links, modules, firmware pins, frozen simulator and PDFs')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', nargs='?', type=Path, default=Path('build/public-site'))
    parser.add_argument('--verify-pocket-downloads', action='store_true')
    args = parser.parse_args()
    check(args.site, args.verify_pocket_downloads)
