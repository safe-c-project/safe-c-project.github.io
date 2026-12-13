// Docs search: build.ts writes /docs/search.json (one entry per h2/h3 section of every
// docs page) and each docs page gets a search box that loads it on first open.
// No service and no dependency: the whole index is small enough to fetch once.

export type Entry = { u: string; p: string; h: string; t: string };

const text = (html: string) =>
  html.replace(/<a class="anchor"[^>]*>#<\/a>/g, "").replace(/<\/?(code|a|em|strong|b|i|span|mark|kbd)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();

// Splits a rendered page at its h2/h3 headings. Text before the first one is the page's own entry.
export function sections(pageUrl: string, title: string, html: string): Entry[] {
  const out: Entry[] = [];
  const re = /<(h[23]) id="([^"]+)">([\s\S]*?)<\/\1>/g;
  let last = 0, cur: { u: string; h: string } = { u: pageUrl, h: title };
  const push = (end: number) => {
    const t = text(html.slice(last, end));
    if (t || cur.u !== pageUrl) out.push({ u: cur.u, p: title, h: cur.h, t: t.slice(0, 6000) });
  };
  for (let m; (m = re.exec(html)); ) {
    push(m.index);
    cur = { u: `${pageUrl}#${m[2]}`, h: text(m[3]!) };
    last = m.index + m[0].length;
  }
  push(html.length);
  return out;
}

export const SEARCH_CSS = `
.top .sbtn{margin-left:auto}.top .sbtn+nav{margin-left:0}
.sbtn{display:flex;align-items:center;gap:8px;background:#13263b;border:1px solid #23415f;color:#c9d6e4;border-radius:8px;padding:5px 10px;font:inherit;font-size:14px;cursor:pointer}
.sbtn:hover{color:#fff;border-color:#3b6189}
.sbtn kbd{font:12px ui-monospace,Menlo,monospace;color:#8fa6bd;border:1px solid #2c4a69;border-radius:4px;padding:0 5px}
.sbtn svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2}
.sdlg{position:fixed;inset:0;z-index:50;background:rgba(8,20,34,.55);display:none;align-items:flex-start;justify-content:center;padding:9vh 14px 14px}
.sdlg.open{display:flex}
.sbox{background:#fff;width:100%;max-width:640px;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:hidden;display:flex;flex-direction:column;max-height:76vh}
.sbox input{border:0;border-bottom:1px solid var(--line);padding:16px 18px;font:inherit;font-size:17px;outline:none;color:var(--ink)}
.sres{overflow:auto;padding:6px 0}
.sres a{display:block;padding:10px 18px;text-decoration:none;color:var(--ink)}
.sres a.sel,.sres a:hover{background:#eef4fa}
.sres b{display:block;color:var(--navy);font-size:15px}
.sres small{display:block;color:var(--muted);font-size:12.5px;margin:1px 0 3px}
.sres span{display:block;font-size:13.5px;color:#3b4b5b;line-height:1.5}
.sres mark{background:#fde3bf;color:inherit;border-radius:2px}
.snone{padding:16px 18px;color:var(--muted);font-size:14px}
@media (max-width:860px){.sbtn kbd,.sbtn .sl{display:none}}
`;

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
export const SEARCH_BUTTON = `<button class="sbtn" type="button" aria-label="Search the docs">${ICON}<span class="sl">Search</span><kbd>/</kbd></button>`;
export const SEARCH_DIALOG = `<div class="sdlg" role="dialog" aria-label="Search the docs"><div class="sbox"><input type="search" placeholder="Search the docs" autocomplete="off" spellcheck="false"><div class="sres"></div></div></div>`;

// Client side. Plain JS in a string; no template literals inside so it embeds safely.
export const SEARCH_JS = String.raw`(function(){
var dlg=document.querySelector(".sdlg"),inp=dlg.querySelector("input"),res=dlg.querySelector(".sres"),idx=null,sel=0,hits=[];
function load(){if(idx)return Promise.resolve(idx);return fetch("/docs/search.json").then(function(r){return r.json()}).then(function(j){idx=j.map(function(e){e.hl=e.h.toLowerCase();e.tl=e.t.toLowerCase();e.pl=e.p.toLowerCase();return e});return idx})}
function esc(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function mark(s,terms){var o=esc(s);terms.forEach(function(w){var e=esc(w).replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");o=o.replace(new RegExp("("+e+")","ig"),"<mark>$1</mark>")});return o}
function snippet(e,terms){var i=-1;for(var k=0;k<terms.length&&i<0;k++)i=e.tl.indexOf(terms[k]);if(i<0)return e.t.slice(0,150);var a=Math.max(0,i-60),s=e.t.slice(a,a+170);return(a>0?"… ":"")+s+(a+170<e.t.length?" …":"")}
function score(e,q,terms){var s=0;for(var k=0;k<terms.length;k++){var w=terms[k],h=e.hl.indexOf(w),t=e.tl.indexOf(w);if(h<0&&t<0&&e.pl.indexOf(w)<0)return 0;if(h>=0)s+=h===0?30:20;if(e.pl.indexOf(w)>=0)s+=4;if(t>=0){s+=5;var n=e.tl.split(w).length-1;s+=Math.min(n,6)}}if(e.hl.indexOf(q)>=0)s+=40;else if(e.tl.indexOf(q)>=0)s+=10;return s}
function render(){var q=inp.value.trim().toLowerCase();if(!q){res.innerHTML="";hits=[];return}var terms=q.split(/\s+/);
hits=idx.map(function(e){return[score(e,q,terms),e]}).filter(function(x){return x[0]>0}).sort(function(a,b){return b[0]-a[0]}).slice(0,12).map(function(x){return x[1]});
sel=0;if(!hits.length){res.innerHTML='<div class="snone">No results for “'+esc(inp.value.trim())+'”</div>';return}
res.innerHTML=hits.map(function(e,i){return'<a'+(i===0?' class="sel"':"")+'><b>'+mark(e.h,terms)+'</b><small>'+esc(e.p)+'</small><span>'+mark(snippet(e,terms),terms)+'</span></a>'}).join("");res.querySelectorAll("a").forEach(function(a,i){a.href=hits[i].u})}
function move(d){var a=res.querySelectorAll("a");if(!a.length)return;a[sel].classList.remove("sel");sel=(sel+d+a.length)%a.length;a[sel].classList.add("sel");a[sel].scrollIntoView({block:"nearest"})}
function open(){dlg.classList.add("open");inp.focus();inp.select();load().then(render)}
function close(){dlg.classList.remove("open")}
document.querySelector(".sbtn").addEventListener("click",open);
dlg.addEventListener("click",function(e){if(e.target===dlg)close()});
res.addEventListener("click",function(e){if(e.target.closest("a"))close()});
inp.addEventListener("input",function(){load().then(render)});
inp.addEventListener("keydown",function(e){if(e.key==="ArrowDown"){e.preventDefault();move(1)}else if(e.key==="ArrowUp"){e.preventDefault();move(-1)}else if(e.key==="Enter"){var a=res.querySelectorAll("a")[sel];if(a){close();location.href=a.href}}});
document.addEventListener("keydown",function(e){var t=e.target.tagName;if(e.key==="Escape"&&dlg.classList.contains("open"))close();else if((e.key==="/"&&t!=="INPUT"&&t!=="TEXTAREA")||(e.key==="k"&&(e.metaKey||e.ctrlKey))){e.preventDefault();open()}});
})();`;
