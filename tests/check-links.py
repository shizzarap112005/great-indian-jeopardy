"""Opens every source link in the question bank and reports any that fail. Run: python3 tests/check-links.py"""
import re, subprocess, sys, json, urllib.request, urllib.parse, concurrent.futures as cf, time, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
code = 'const o={};Object.values(QUESTION_BANK.byId).forEach(q=>q.sources.forEach(s=>{if(s[1])(o[s[1]]=o[s[1]]||[]).push(q.id)}));(typeof print==="function"?print:console.log)(JSON.stringify(o))'
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
links = json.loads(subprocess.check_output([jsc, "js/questions.js", "-e", code]))
def check(u):
    r = "?"
    for n in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(u, safe=":/%?=&()_#,"), headers={"User-Agent": "Mozilla/5.0 link-check"}), timeout=15) as f: return u, f.status
        except urllib.error.HTTPError as e:
            r = e.code
            if r != 429: return u, r
        except Exception as e: r = str(e)
        time.sleep(3 + 3 * n)
    return u, r
with cf.ThreadPoolExecutor(4) as p: res = list(p.map(check, links))
bad = [(u, r, links[u]) for u, r in res if r != 200]
print(len(res) - len(bad), "links work,", len(bad), "need a look"); [print(*b) for b in bad]
