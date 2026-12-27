// Shared by the CMS catch-all and Next's unmatched page fallback.
// The requested URL is deliberately omitted from the HTML.
export const lostContent=`<div class="lost">
<nav aria-label="Website"><a href="/" class="brand404"><b>SS</b>Siam Samin<span>.</span></a><a href="/contact">Contact me <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M5 19 19 5M6 5h13v13"/></svg></a></nav>
<main>
<div class="code404" aria-hidden="true">4<svg viewBox="0 0 200 200" fill="none">
<circle cx="100" cy="100" r="97" stroke="#8fb7a9" stroke-width="1"/>
<circle cx="100" cy="100" r="86" stroke="#75ac9b" stroke-width="7" stroke-dasharray="1 8"/>
<circle cx="100" cy="100" r="74" fill="#e2f2ed" stroke="#c9ded8"/>
<g stroke="#78ab9b" stroke-dasharray="2 5"><path d="M100 26v148M26 100h148"/><circle cx="100" cy="100" r="48"/></g>
<path d="M100 2v11M100 187v11M2 100h11M187 100h11" stroke="currentColor" stroke-width="3"/>
<g class="needle"><path d="M100 30l18 70H82Z" fill="#008269"/><path d="M100 170l18-70H82Z" fill="#10353c"/><circle cx="100" cy="100" r="11" fill="#d6f77c" stroke="#10353c" stroke-width="5"/></g></svg>4</div>
<h1><span>Error 404. </span>Page not found<em>.</em></h1>
<p>The link may be outdated, or the address may have a typo. Try the homepage or explore my work.</p>
<div class="links404"><a href="/">Back to home <b><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M5 19 19 5M6 5h13v13"/></svg></b></a><a href="/case-study">View case studies →</a></div>
</main>
<footer><span>Siam Samin</span><a href="/services">Services</a><a href="/about">About</a></footer>
</div>`
export const lostCss=`
@font-face{font-family:SS404;src:url(/static/services/assets/Space-Grotesk-Bold.woff2);font-display:swap;font-weight:700}
@font-face{font-family:DM404;src:url(/static/services/assets/DM-Sans.woff2);font-display:swap}
body{margin:0}
.lost,.lost *{box-sizing:border-box}
.lost{display:flex;flex-direction:column;min-height:100vh;min-height:100svh;isolation:isolate;background:radial-gradient(ellipse 55% 53% at 50% 36%,#dcf4e8,transparent),#f7faf7;color:#0e2b34;padding:0 max(5vw,(100vw - 1170px)/2);font:16px/1.6 DM404,Arial,sans-serif}
.lost nav,.lost footer,.lost a,.links404,.code404{display:flex;align-items:center;gap:12px}
.lost nav,.lost footer{padding:25px 0;font-size:15px}
.lost nav{justify-content:space-between}
.lost footer{border-top:1px solid #d1e2dc;color:#49625d;gap:24px}
.lost footer span{margin-right:auto}
.lost a{text-decoration:none;color:inherit;min-height:44px}
.lost a:hover{color:#00735d;text-decoration:underline;text-underline-offset:5px}
.lost a:focus-visible{outline:3px solid #007963;outline-offset:5px}
.lost .brand404{font:700 21px SS404,Arial;letter-spacing:-.06em;gap:0}
.lost .brand404 span,.lost em{color:#007963;font-style:normal}
.lost .brand404 b,.links404 b{display:grid;place-items:center;border-radius:13px;width:42px;height:42px;color:#d6f77c;background:#10353c;padding-right:3px;letter-spacing:-.15em;margin-right:12px}
.lost main{flex:1;display:flex;align-items:center;justify-content:center;flex-direction:column;width:100%;padding:35px 0 55px;text-align:center}
.code404{font:700 clamp(105px,min(26vw,31vh),270px)/.85 SS404,Arial;letter-spacing:-.07em;margin-right:.07em;gap:.06em}
.code404 svg{width:.78em;height:.78em;display:block;margin-left:.07em}
.needle{transform-origin:100px 100px;transform:rotate(35deg);animation:findNorth 1.6s ease-out}
@keyframes findNorth{from{transform:rotate(-112deg)}60%{transform:rotate(49deg)}80%{transform:rotate(30deg)}}
.lost h1{font:700 clamp(35px,4.7vw,63px)/1.12 SS404,Arial;letter-spacing:-.065em;margin:30px 0 14px}
.lost h1 span{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
.lost p{font-size:clamp(16px,1.4vw,18px);max-width:465px;margin:0;color:#496460;text-wrap:balance}
.links404{margin-top:30px;gap:25px;font-weight:700;flex-wrap:wrap;justify-content:center}
.links404 a:first-child{background:#10353c;color:#fff;padding:8px 9px 8px 22px;border-radius:50px;gap:23px}
.links404 a:first-child:hover{background:#006851;text-decoration:none}
.links404 b{font:21px Arial;color:#10353c;background:#d6f77c;margin:0;letter-spacing:0;border-radius:50%;padding:0;width:36px;height:36px}
@media(max-width:510px){.lost nav,.lost footer{font-size:13px;padding-block:15px}.lost footer{gap:13px}.links404{flex-direction:column;gap:10px}.lost .brand404{font-size:18px}.lost main{padding:36px 0}.lost .brand404 b{width:36px;height:36px;margin-right:7px}}
@media(prefers-reduced-motion:reduce){.needle{animation:none}}`
export function missingPage(){
 return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 · Page not found | Siam Samin</title><meta name="robots" content="noindex"><style>'+lostCss+'</style></head><body>'+lostContent+'</body></html>',{
 status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'"}})
}
