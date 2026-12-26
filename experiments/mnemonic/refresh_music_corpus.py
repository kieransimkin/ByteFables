"""Refresh public music evidence from Kieran's own website.

No raw lyric text is published in the resulting artifact. All dates and
status labels are source observations, not independent release verification.
"""
import argparse, hashlib, json, re, time, unicodedata
from collections import Counter
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from bs4 import BeautifulSoup
HOST="kieransimkin.co.uk"
ROOT="https://"+HOST
CATALOGUES={"Kieran Simkin":ROOT+"/my-songs/","Bass Ben & Friends":ROOT+"/bass-ben/"}
LIMIT=2_000_000
MAX_PAGES=160
def digest(s):return hashlib.sha256(s.encode("utf-8")).hexdigest()
def tokens(s):
    # Preserve ASCII lexical surfaces only. Do not strip accents into
    # potentially different words or treat punctuation as encoded data.
    return re.findall(r"(?<![A-Za-zÀ-ÖØ-öø-ÿ])[a-z]{2,64}(?![A-Za-zÀ-ÖØ-öø-ÿ])",unicodedata.normalize("NFC",s).lower())
def local_url(href,base):
    u=urlsplit(urljoin(base,href))
    if u.scheme!="https" or u.netloc!=HOST or not u.path.startswith("/") or u.query:return None
    return urlunsplit((u.scheme,u.netloc,u.path,"",""))
class LocalRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not local_url(newurl,req.full_url):raise ValueError("Off-site redirect rejected")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(url):
    if not local_url(url,ROOT):raise ValueError("Non-catalogue host")
    op=build_opener(LocalRedirect())
    with op.open(Request(url,headers={"User-Agent":"ByteFables music research/1.0 (public catalogue metadata)"}),timeout=25) as r:
        if not local_url(r.geturl(),url) or "text/html" not in r.headers.get("Content-Type",""):raise ValueError("Not local HTML")
        data=r.read(LIMIT+1)
    if len(data)>LIMIT:raise ValueError("HTML exceeds cap")
    return data.decode("utf-8","replace")
def catalogue(html,artist):
    soup=BeautifulSoup(html,"html.parser")
    base=CATALOGUES[artist];out={}
    if artist=="Kieran Simkin":
        for h in soup.select("h2"):
            a=h.find("a",href=True)
            if not a:continue
            url=local_url(a["href"],base)
            if not url or url in CATALOGUES.values() or not re.fullmatch(r"/[^/]+/",urlsplit(url).path):continue
            context=[]
            for sib in h.next_siblings:
                if getattr(sib,"name",None) in ("h1","h2","h3","a"):break
                if getattr(sib,"get_text",None):context.append(sib.get_text(" ",strip=True))
                if len(" ".join(context))>300:break
            # Cards may wrap title and release date in separate children.
            date=re.search(r"(?:Future\s*[·•-]\s*)?\d{1,2}\s+[A-Za-z]+\s+20\d{2}"," ".join(context))
            if not date:
                parent=h.parent.get_text(" ",strip=True)
                date=re.search(r"(?:Future\s*[·•-]\s*)?\d{1,2}\s+[A-Za-z]+\s+20\d{2}",parent)
            out[url]={"title":a.get_text(" ",strip=True),"artist":artist,"releaseLabel":date.group(0) if date else None}
    else:
        for a in soup.select("a[href]"):
            url=local_url(a["href"],base)
            if not url or not re.fullmatch(r"/bass-ben/[^/]+/",urlsplit(url).path):continue
            title=a.find(["h2","h3","h4"])
            # Links often contain badges, title and description. Individual
            # release pages provide the authoritative h1.
            out[url]={"title":title.get_text(" ",strip=True) if title else None,"artist":artist,"releaseLabel":None}
    return out
def lyric_sections(soup,default):
    rows=[]
    # Bass Ben album track lyrics and many personal press pages use
    # explicit details/summary. Only explicit lyric containers are read.
    for d in soup.select("details"):
        s=d.find("summary",recursive=False)
        if not s:continue
        label=s.get_text(" ",strip=True)
        preceding=d.find_previous(["h2","h3","h4"])
        under_lyrics=preceding and re.search(r"\blyrics\b|\bsing along\b",preceding.get_text(" ",strip=True),re.I)
        if not re.search(r"\blyrics\b",label,re.I) and not under_lyrics:continue
        title=re.sub(r"\s*lyrics\s*[+−-]?\s*$","",label,flags=re.I).strip(" +−-") or default
        chunks=[x.get_text(" ",strip=True) for x in d.find_all(recursive=False) if x is not s]
        text=" ".join(chunks).strip()
        if text:rows.append((title,text))
    if rows:return rows
    # Legacy solo pages with a heading and verse paragraphs or a single
    # lyrics div: stop at the next same/higher-level heading.
    for h in soup.find_all(["h2","h3","h4"]):
        if not re.fullmatch(r"lyrics(?:\s*[·:–-].*)?",h.get_text(" ",strip=True),re.I):continue
        chunks=[]
        for sib in h.next_siblings:
            if getattr(sib,"name",None) in ("h1","h2","h3","h4","section","footer","nav"):break
            if getattr(sib,"get_text",None):chunks.append(sib.get_text(" ",strip=True))
        text=" ".join(chunks).strip()
        if text:rows.append((default,text))
    return rows
def page_record(html,meta,url):
    soup=BeautifulSoup(html,"html.parser")
    h=soup.find("h1")
    title=meta["title"] if meta["artist"]=="Kieran Simkin" and meta["title"] else h.get_text(" ",strip=True) if h else meta["title"]
    if not title:raise ValueError("Missing release title")
    lyrics=lyric_sections(soup,title)
    date=meta["releaseLabel"]
    if not date:
        match=re.search(r"(?:Release date|Available|Releases|Coming)\s*:?\s*(\d{1,2}\s+[A-Za-z]+\s+20\d{2})",soup.get_text(" ",strip=True),re.I)
        if match:date=match.group(1)
    counts=Counter(tokens(title));lyric_counts=Counter();tracks=[];seen=set()
    for name,body in lyrics:
        ts=tokens(body);key=digest(" ".join(ts))
        if not ts:continue
        counts.update(tokens(name))
        if key not in seen:lyric_counts.update(ts);seen.add(key)
        tracks.append({"title":name,"lyricDigest":key,"tokenCount":len(ts)})
    # Track titles with no exposed lyric section are still evidence:
    # read structured list entries only when a heading identifies a track list.
    if meta["artist"]=="Bass Ben & Friends":
        for h2 in soup.find_all(["h2","h3"]):
            if not re.search(r"pick a track|track list|tracklist",h2.get_text(" ",strip=True),re.I):continue
            lst=h2.find_next("ol")
            if lst:
                for li in lst.find_all("li",recursive=False):
                    t=li.find(["h3","h4","strong"])
                    if t:
                        name=t.get_text(" ",strip=True);counts.update(tokens(name))
                        if not any(x["title"]==name for x in tracks):tracks.append({"title":name,"lyricDigest":None,"tokenCount":0})
    return {"url":url,"artist":meta["artist"],"title":title,"releaseLabel":date,"forthcomingLabel":bool(date and "future" in date.lower()),"htmlSha256":digest(html),"tracks":tracks,"titleWords":dict(sorted(counts.items())),"lyricWords":dict(sorted(lyric_counts.items()))}
def refresh(get=fetch):
    found={}
    for artist,url in CATALOGUES.items():
        entries=catalogue(get(url),artist)
        if not entries:raise ValueError("Empty catalogue: "+artist)
        found.update(entries)
    if len(found)>MAX_PAGES:raise ValueError("Catalogue exceeds crawl cap; update reviewed limit")
    pages=[];errors=[]
    for url,meta in sorted(found.items()):
        try:pages.append(page_record(get(url),meta,url))
        except Exception as e:errors.append({"url":url,"error":str(e)[:240]})
    totals=Counter()
    for p in pages:totals.update(p["titleWords"]);totals.update(p["lyricWords"])
    return {"schema":"BFL-music-corpus/0","catalogues":CATALOGUES,"pagesDiscovered":len(found),"pages":pages,"errors":errors,"wordCounts":dict(sorted(totals.items())),"warning":"Public titles and explicit lyric sections only; not a complete discography guarantee. Counts may include alternate mixes and repeated lyrics across pages. No raw lyric sequences retained. Future-labelled public pages are included."}
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",required=True);a=p.parse_args()
    def polite(url):
        time.sleep(.2);return fetch(url)
    result=refresh(polite)
    Path(a.output).write_text(json.dumps(result,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    print(json.dumps({"schema":result["schema"],"pagesDiscovered":result["pagesDiscovered"],"pagesFetched":len(result["pages"]),"lyricsPages":sum(bool(p["lyricWords"]) for p in result["pages"]),"forthcomingLabel":sum(p["forthcomingLabel"] for p in result["pages"]),"artists":dict(Counter(p["artist"] for p in result["pages"])),"words":len(result["wordCounts"]),"errors":result["errors"]},indent=2))
    if result["errors"]:raise SystemExit("Incomplete music snapshot; do not build derived codebooks")
if __name__=="__main__":main()
