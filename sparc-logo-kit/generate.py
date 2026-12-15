import os
Y="#FFC300";K="#0B0B0B";W="#FFFFFF"
def icon(c,a,sw=3.2):
    return f'''<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="{sw}">
<g stroke="{c}"><rect x="15" y="7" width="30" height="34" rx="5"/><rect x="19.5" y="12" width="21" height="11" rx="2"/>
<path d="M21 29h18M21 34h18M15 15h-5v9M45 15h5v9"/><path d="M17 41v6h6v-6M37 41v6h6v-6"/></g>
<g stroke="{a}"><path d="M5 58 L22 52 L31 55 L56 41"/><path d="M48.5 40.2 L56 41 L53.6 48.2"/></g></g>'''
def tile(bg,c,a,s=64): return f'<rect width="64" height="64" rx="14" fill="{bg}"/>'+icon(c,a)
F='font-family="Montserrat, \'Helvetica Neue\', Arial, sans-serif"'
def svg(w,h,body,bg=None):
    b=f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><title>SPARC</title>{b}{body}</svg>\n'
def word(x,y,size,col,anchor="start"): return f'<text x="{x}" y="{y}" {F} font-size="{size}" font-weight="700" letter-spacing="{size*0.12:.1f}" fill="{col}" text-anchor="{anchor}">SPARC</text>'
def sub(x,y,size,col,anchor="start",t="SERVICE-CONTRACT ANALYTICS"): return f'<text x="{x}" y="{y}" {F} font-size="{size}" font-weight="500" letter-spacing="{size*0.18:.1f}" fill="{col}" text-anchor="{anchor}">{t}</text>'
v={ # name: (icon_body, text, subtext, bg)
 "dark":(icon(Y,Y),W,"#BDBDBD",K),
 "light":(tile(Y,K,K),K,"#555555",None),
 "yellow":(icon(K,K),K,"#3A2E00",Y),
 "mono-white":(icon(W,W),W,W,None),
 "mono-black":(icon(K,K),K,K,None)}
for n,(ic,tc,sc,bg) in v.items():
    open(f"sparc-icon-{n}.svg","w").write(svg(64,64,ic,bg))
    open(f"sparc-horizontal-{n}.svg","w").write(svg(400,96,f'<g transform="translate(12,12) scale(1.125)">{ic}</g>'+word(104,60,44,tc)+sub(106,82,10.5,sc),bg))
    open(f"sparc-stacked-{n}.svg","w").write(svg(320,250,f'<g transform="translate(96,10) scale(2)">{ic}</g>'+word(166,182,48,tc,"middle")+sub(162,208,10.5,sc,"middle")+sub(162,230,9,sc,"middle","DAIMLER TRUCK"),bg))
# favicon: chunkier strokes
open("sparc-favicon.svg","w").write(svg(64,64,f'<rect width="64" height="64" rx="14" fill="{K}"/>'+icon(Y,Y,4.5)))
# preview sheet
cells="".join(f'<div class="c" style="background:{"#f2f2f2" if "black" in f or "light" in f else "#222"}"><img src="{f}"><p>{f}</p></div>' for f in sorted(os.listdir(".")) if f.endswith(".svg"))
open("preview.html","w").write(f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>SPARC logo kit</title><style>body{{font-family:Arial;background:#111;color:#ddd;margin:24px}}.g{{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}}.c{{padding:16px;border-radius:8px;text-align:center}}.c img{{max-width:100%;height:120px}}p{{font-size:12px;color:#888}}</style></head><body><h1>SPARC logo kit</h1><div class="g">{cells}</div></body></html>')
