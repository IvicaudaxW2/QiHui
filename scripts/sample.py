# Lichess January 2013 rated standard chess, CC0. See docs/policy.md.
import io,re,zstandard,sys,json
with open(sys.argv[1],'rb') as f, open(sys.argv[2],'w', encoding='utf8') as out:
    meta={}
    for line in io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f),encoding='utf8'):
        if line.startswith('[Event '): meta={}
        if line.startswith('['):
            k,v=line.split(' ',1)
            if k in ['[WhiteElo','[BlackElo','[TimeControl']: meta[k]=v.strip()[1:-2]
        if not line.startswith('1. '): continue
        try: w,b,clock=[int(meta[k].split('+')[0]) for k in ['[WhiteElo','[BlackElo','[TimeControl']]
        except (KeyError,ValueError): continue
        if clock<180 or (min(w,b)>=1400 and max(w,b)<1650): continue
        san=re.sub(r'\{[^}]*\}|\d+\.+|[?!]','',line).split()[:-1]
        if len(san)>=16: out.write(json.dumps([w,b,san])+'\n')
