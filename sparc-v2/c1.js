const { chromium } = require('playwright');
// node positions on AI half
const N=[[200,120],[250,110],[290,140],[230,165],[275,195],[215,215],[300,240],[250,250],[205,280],[290,290],[240,310],[300,330]];
const E=[[0,1],[1,2],[0,3],[1,3],[2,4],[3,4],[3,5],[4,6],[5,7],[4,7],[6,7],[5,8],[7,9],[8,10],[9,10],[9,11],[10,11],[6,9],[2,6]];
let net=E.map(([a,b])=>`<line x1="${N[a][0]}" y1="${N[a][1]}" x2="${N[b][0]}" y2="${N[b][1]}"/>`).join('');
let nodes=N.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3==0?7:5}" fill="url(#node)"/>`).join('');
const svg=`<svg viewBox="0 0 400 420" width="560">
<defs>
 <linearGradient id="cer" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9d4cb"/><stop offset=".6" stop-color="#f7f4ee"/><stop offset="1" stop-color="#ebe6dc"/></linearGradient>
 <linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c958a"/><stop offset="1" stop-color="#c5beb2"/></linearGradient>
 <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d4a4f"/><stop offset="1" stop-color="#1c2427"/></linearGradient>
 <radialGradient id="node" cx=".35" cy=".3"><stop offset="0" stop-color="#bff3ea"/><stop offset="1" stop-color="#0f7d73"/></radialGradient>
 <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc35a"/><stop offset="1" stop-color="#e07a1f"/></linearGradient>
 <linearGradient id="barS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8661a"/><stop offset="1" stop-color="#9a4810"/></linearGradient>
 <filter id="sh"><feGaussianBlur stdDeviation="10"/></filter>
 <clipPath id="L"><rect x="0" y="0" width="200" height="420"/></clipPath>
</defs>
<ellipse cx="200" cy="395" rx="150" ry="12" fill="#0003" filter="url(#sh)"/>
<!-- analytics bars rising from roof, AI side -->
<g>
 <rect x="208" y="70" width="22" height="30" fill="url(#bar)"/><polygon points="230,70 238,64 238,94 230,100" fill="url(#barS)"/><polygon points="208,70 216,64 238,64 230,70" fill="#ffd98f"/>
 <rect x="243" y="45" width="22" height="55" fill="url(#bar)"/><polygon points="265,45 273,39 273,94 265,100" fill="url(#barS)"/><polygon points="243,45 251,39 273,39 265,45" fill="#ffd98f"/>
 <rect x="278" y="15" width="22" height="85" fill="url(#bar)"/><polygon points="300,15 308,9 308,94 300,100" fill="url(#barS)"/><polygon points="278,15 286,9 308,9 300,15" fill="#ffd98f"/>
 <path d="M190 92 L219 62 L254 40 L289 8" stroke="#0f7d73" stroke-width="2.5" fill="none" stroke-dasharray="5 4"/>
</g>
<!-- SOLID LEFT HALF: Actros-style flat-front cab -->
<g clip-path="url(#L)">
 <path d="M80 110 Q80 98 92 98 L308 98 Q320 98 320 110 L322 360 L78 360 Z" fill="url(#cer)"/>
 <rect x="70" y="98" width="12" height="262" rx="4" fill="url(#side)"/>
 <path d="M96 118 L304 118 L298 196 L102 196 Z" fill="url(#glass)"/>
 <path d="M110 124 L170 124 L120 190 L106 190 Z" fill="#ffffff14"/>
 <rect x="56" y="140" width="16" height="44" rx="4" fill="#2a3134"/>
 ${[0,1,2,3,4].map(i=>`<rect x="122" y="${222+i*16}" width="156" height="8" rx="3" fill="#3a4245"/>`).join('')}
 <rect x="84" y="312" width="232" height="34" rx="6" fill="#cfc9be"/>
 <rect x="96" y="320" width="46" height="14" rx="4" fill="#fff6dc"/><rect x="96" y="320" width="46" height="14" rx="4" fill="none" stroke="#8d877c"/>
 <rect x="94" y="346" width="40" height="34" rx="8" fill="#26292b"/>
</g>
<!-- AI RIGHT HALF: wireframe + neural net -->
<g fill="none" stroke="#0f7d73" stroke-width="1.6" opacity=".9">
 <path d="M200 98 L308 98 Q320 98 320 110 L322 360 L200 360"/>
 <path d="M200 118 L304 118 L298 196 L200 196"/>
 ${[0,1,2,3,4].map(i=>`<line x1="200" y1="${226+i*16}" x2="278" y2="${226+i*16}" stroke-dasharray="3 4"/>`).join('')}
 <rect x="200" y="312" width="116" height="34" rx="6"/>
 <rect x="258" y="320" width="46" height="14" rx="4"/>
 <rect x="266" y="346" width="40" height="34" rx="8"/>
 <rect x="328" y="140" width="16" height="44" rx="4"/>
</g>
<g stroke="#14a596" stroke-width="1.4" opacity=".75">${net}</g>
${nodes}
<line x1="200" y1="92" x2="200" y2="384" stroke="#f7f4ee" stroke-width="3"/>
<circle cx="200" cy="240" r="9" fill="#ffc35a" stroke="#f7f4ee" stroke-width="3"/>
</svg>`;
const html=`<html><body style="margin:0;width:1600px;height:1000px;background:radial-gradient(circle at 50% 38%,#f3f1ec,#dcd8cf);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Helvetica Neue',Arial,sans-serif;color:#1f2a2c">
${svg}
<div style="font-size:96px;font-weight:700;letter-spacing:.22em;margin:6px 0 0 .22em">SPARC</div>
<div style="font-size:21px;letter-spacing:.16em;text-transform:uppercase;color:#5d6a6b;margin-top:10px">Service-contract Portfolio Analytics &amp; Risk Console</div>
</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:2});await p.setContent(html);await p.screenshot({path:'concept-1-intelligent-truck.png'});await b.close();})();
