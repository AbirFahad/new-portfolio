"""Fill the Motion Work page from a YouTube playlist.

Reads the playlist's public feed, keeps a list of the videos in .github/motion-videos.json,
and rewrites the cards between the MOTION markers in motion-work.html.
The first #saas, #product or #service in a video's description picks its filter group.

Run:  python .github/scripts/motion_sync.py            (uses PLAYLIST_ID from the workflow)
      python .github/scripts/motion_sync.py --selftest
"""
import html, json, os, re, sys, urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAGE = os.path.join(ROOT, 'motion-work.html')
STORE = os.path.join(ROOT, '.github', 'motion-videos.json')
NS = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015',
      'media': 'http://search.yahoo.com/mrss/'}
CATS = {'saas': 'AI SaaS', 'product': 'Product', 'service': 'Service'}
FEED_MAX = 15  # YouTube's feed only lists the newest 15 videos of a playlist


def parse_feed(xml_text):
    """Feed XML -> list of videos, newest first."""
    out = []
    for e in ET.fromstring(xml_text).findall('a:entry', NS):
        desc = e.findtext('media:group/media:description', '', NS) or ''
        tag = re.search(r'#(saas|product|service)\b', desc, re.I)
        text = re.sub(r'#\w+', '', desc).strip().split('\n')[0].strip()
        out.append({
            'id': e.findtext('yt:videoId', '', NS),
            'title': (e.findtext('a:title', '', NS) or '').strip(),
            'cat': tag.group(1).lower() if tag else '',
            'text': text[:180].rstrip() + ('…' if len(text) > 180 else ''),
            'date': (e.findtext('a:published', '', NS) or '')[:10],
        })
    return [v for v in out if v['id']]


def merge(old, feed):
    """New feed wins for videos it lists. Videos missing from the feed are dropped only when the
    feed is complete (under 15 items); otherwise they may just be older than the feed shows."""
    ids = {v['id'] for v in feed}
    keep = [] if len(feed) < FEED_MAX else [v for v in old if v['id'] not in ids]
    return feed + keep


def thumb(vid, check=True):
    """Wide 1280x720 thumbnail when YouTube has one, else the 320x180 one that always exists."""
    big = 'https://i.ytimg.com/vi/%s/maxresdefault.jpg' % vid
    if check:
        try:
            urllib.request.urlopen(urllib.request.Request(big, method='HEAD'), timeout=15)
            return big, 1280, 720
        except Exception:
            pass
    return 'https://i.ytimg.com/vi/%s/mqdefault.jpg' % vid, 320, 180


def card(v, check=True):
    e = lambda s: html.escape(s, quote=True)
    src, w, h = v.get('thumb') or thumb(v['id'], check)
    v['thumb'] = [src, w, h]
    label = CATS.get(v['cat'], 'Motion')
    return ('    <article class="pj vd reveal" data-cat="%s">\n'
            '      <button class="pj-shot vd-play" type="button" data-yt="%s" aria-label="Play: %s">\n'
            '        <img src="%s" alt="" width="%d" height="%d" loading="lazy">\n'
            '        <span class="vd-btn" aria-hidden="true">▶</span>\n'
            '      </button>\n'
            '      <div class="pj-b">\n'
            '        <span class="t-cat">%s</span>\n'
            '        <h2>%s</h2>\n%s'
            '      </div>\n'
            '    </article>\n') % (e(v['cat']), e(v['id']), e(v['title']), e(src), w, h, e(label), e(v['title']),
                                   ('        <p>%s</p>\n' % e(v['text'])) if v['text'] else '')


def ld(videos):
    """Search data so Google can list the videos (VideoObject per video)."""
    items = [{'@type': 'VideoObject', 'name': v['title'], 'description': v['text'] or v['title'],
              'thumbnailUrl': v['thumb'][0], 'uploadDate': v['date'] + 'T00:00:00+00:00',
              'embedUrl': 'https://www.youtube-nocookie.com/embed/' + v['id'],
              'contentUrl': 'https://www.youtube.com/watch?v=' + v['id']} for v in videos if v['date']]
    if not items:
        return ''
    data = json.dumps({'@context': 'https://schema.org', '@type': 'ItemList',
                       'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'item': it}
                                           for i, it in enumerate(items)]}, ensure_ascii=False, indent=1)
    return '<script type="application/ld+json">\n' + data.replace('</', '<\\/') + '\n</script>\n'


def render(page, videos, check=True):
    cards = ''.join(card(v, check) for v in videos)
    page = re.sub(r'(<!-- MOTION:START -->\n).*?(\s*<!-- MOTION:END -->)', lambda m: m.group(1) + cards.rstrip('\n') + m.group(2), page, count=1, flags=re.S)
    return re.sub(r'(<!-- MOTION-LD:START -->\n).*?(<!-- MOTION-LD:END -->)', lambda m: m.group(1) + ld(videos) + m.group(2), page, count=1, flags=re.S)


def main():
    pid = os.environ.get('PLAYLIST_ID', '').strip()
    if not pid:
        print('No PLAYLIST_ID set, nothing to do.')
        return
    url = 'https://www.youtube.com/feeds/videos.xml?playlist_id=' + pid
    try:
        xml_text = urllib.request.urlopen(url, timeout=30).read().decode('utf-8')
        feed = parse_feed(xml_text)
    except Exception as err:  # never wipe the page because YouTube had a bad moment
        print('Could not read the playlist feed, leaving the page as it is:', err)
        return
    old = json.load(open(STORE, encoding='utf-8')) if os.path.exists(STORE) else []
    known = {v['id']: v for v in old}
    for v in feed:  # reuse the thumbnail already found, so it isn't checked every run
        if v['id'] in known and known[v['id']].get('thumb'):
            v['thumb'] = known[v['id']]['thumb']
    videos = merge(old, feed)
    page = open(PAGE, encoding='utf-8').read()
    new = render(page, videos)
    if new != page:
        open(PAGE, 'w', encoding='utf-8', newline='').write(new)
    json.dump(videos, open(STORE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('%d videos on the page.' % len(videos))


def selftest():
    xml_text = '''<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
<entry><yt:videoId>AAA</yt:videoId><title>Launch &lt;film&gt;</title><published>2026-12-01T10:00:00+00:00</published>
<media:group><media:description>#SaaS A demo for a tool.
second line</media:description></media:group></entry>
<entry><yt:videoId>BBB</yt:videoId><title>Plain</title><published>2026-11-01T10:00:00+00:00</published>
<media:group><media:description></media:description></media:group></entry></feed>'''
    f = parse_feed(xml_text)
    assert [v['id'] for v in f] == ['AAA', 'BBB'], f
    assert f[0]['cat'] == 'saas' and f[0]['text'] == 'A demo for a tool.' and f[0]['title'] == 'Launch <film>', f[0]
    assert f[1]['cat'] == '' and f[1]['text'] == ''
    # short feed = complete: a video removed from the playlist leaves the page
    assert [v['id'] for v in merge([{'id': 'OLD'}], f)] == ['AAA', 'BBB']
    # full feed: older videos are kept
    full = [{'id': str(i)} for i in range(FEED_MAX)]
    assert len(merge([{'id': 'OLD'}], full)) == FEED_MAX + 1
    page = 'x<!-- MOTION:START -->\n<!-- MOTION:END -->y<!-- MOTION-LD:START -->\n<!-- MOTION-LD:END -->z'
    out = render(page, f, check=False)
    assert out.count('class="pj vd reveal"') == 2 and 'Launch &lt;film&gt;' in out and 'data-cat="saas"' in out
    assert '"@type": "VideoObject"' in out and render(out, f, check=False) == out  # same input, same page
    assert render(out, [], check=False) == page  # empty playlist empties the page again
    print('selftest ok')


if __name__ == '__main__':
    selftest() if '--selftest' in sys.argv else main()
