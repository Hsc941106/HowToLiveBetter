(()=>{
'use strict';
const $=id=>document.getElementById(id);
const q=$('q'), chapters=[...document.querySelectorAll('.book-chapter')];
const cards=[...document.querySelectorAll('.entry-card')];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=k=>{try{return JSON.parse(localStorage.getItem('hltb-reader-'+k));}catch{return null;}};
const set=(k,v)=>{try{localStorage.setItem('hltb-reader-'+k,JSON.stringify(v));}catch{}};
const index=cards.map(card=>({id:card.id,title:card.querySelector('h3').textContent,chapter:card.closest('section'),grade:card.dataset.grade,ratio:card.dataset.ratio,text:card.textContent.replace(/\s+/g,' ').trim(),card}));
index.forEach(e=>{e.lower=e.text.toLocaleLowerCase();});
let last=get('position'),current=chapters[0],mode='directory',results=[],limit=30,timer,scrollTimer;
function findSaved(){
 if(!last)return null;
 return index.find(e=>e.title===last.title&&e.chapter.dataset.no===String(last.chapter))||index.find(e=>e.title===last.title)||null;
}
function updateResume(){
 const e=findSaved();
 $('resume').innerHTML=e?'<span><b>继续上次阅读</b><small>'+esc(e.chapter.dataset.title)+' · '+esc(e.title)+'</small></span><span aria-hidden="true">▸</span>':'<span><b>开始阅读</b><small>从第一章开始</small></span><span aria-hidden="true">▸</span>';
}
function nav(){
 $('toc-button').classList.toggle('active',mode==='directory');
 $('search-button').classList.toggle('active',mode==='search');
 $('read-button').classList.toggle('active',mode==='read');
}
function show(view){
 mode=view;
 $('directory-view').hidden=view!=='directory';
 $('reading-view').hidden=view!=='read';
 $('search-view').hidden=view!=='search'; nav();
}
function replaceURL(hash){
 try{const url=new URL(location.href);url.hash=hash;url.search='';history.replaceState(null,'',url);}catch{}
}
function savePosition(e){
 if(!e)return;
 last={title:e.title,chapter:e.chapter.dataset.no,id:e.id};set('position',last);updateResume();
 document.querySelectorAll('[data-entry]').forEach(a=>a.classList.toggle('current',a.dataset.entry===e.id));
}
function clearHighlights(){document.querySelectorAll('.entry-card mark').forEach(m=>m.replaceWith(document.createTextNode(m.textContent)));cards.forEach(c=>c.normalize());}
function highlight(root,terms){
 if(!terms.length)return;
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){return n.parentElement.closest('script,style,mark')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
 const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
 const re=new RegExp(terms.slice().sort((a,b)=>b.length-a.length).map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gi');
 nodes.forEach(n=>{let m,lastIndex=0,matched=false;const text=n.nodeValue,frag=document.createDocumentFragment();re.lastIndex=0;while((m=re.exec(text))){matched=true;frag.append(document.createTextNode(text.slice(lastIndex,m.index)));const mark=document.createElement('mark');mark.textContent=m[0];frag.append(mark);lastIndex=m.index+m[0].length;}if(matched){frag.append(document.createTextNode(text.slice(lastIndex)));n.replaceWith(frag);}});
}
function closeDialog(dialog){if(dialog.open)dialog.close();document.body.classList.remove('modal-open');}
function openDialog(dialog){dialog.showModal();document.body.classList.add('modal-open');}
function openChapter(chapter,entry=null,terms=[]){
 clearTimeout(scrollTimer); clearHighlights();current=chapter;
 chapters.forEach(c=>c.hidden=c!==chapter);show('read');
 closeDialog($('toc-dialog'));q.value='';
 const e=entry||index.find(x=>x.chapter===chapter);
 savePosition(e);replaceURL(entry?entry.id:chapter.id);
 highlight(entry?.card||chapter,terms);
 requestAnimationFrame(()=>{(entry?.card||chapter).scrollIntoView({block:'start'});});
}
function resume(){const e=findSaved();openChapter(e?.chapter||chapters[0],e);}
function directory(){q.value='';show('directory');replaceURL('directory');updateResume();window.scrollTo({top:0});}
function terms(){return [...new Set(q.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean))].slice(0,20);}
function snippet(e,ts){
 const first=ts.map(t=>e.lower.indexOf(t)).filter(i=>i>=0).sort((a,b)=>a-b)[0]||0;
 const start=Math.max(0,first-30);return (start?'…':'')+e.text.slice(start,start+150)+(e.text.length>start+150?'…':'');
}
function renderResults(){
 const ts=terms();$('results').innerHTML=results.slice(0,limit).map(e=>'<button class="result" data-result="'+e.id+'"><small>'+esc(e.chapter.dataset.title)+' · 第 '+e.card.dataset.no+' 条</small><b>'+esc(e.title)+'</b><p>'+esc(snippet(e,ts))+'</p></button>').join('')||( '<p class="empty">没有匹配的条目。试试缩短关键词，或清空筛选条件。</p>');
 highlight($('results'),ts);$('more-results').hidden=results.length<=limit;
}
function search(){
 show('search');limit=30;
 const ts=terms(),grade=$('grade').value,ratio=$('ratio').value,scope=$('scope').value;
 results=index.filter(e=>(scope==='all'||e.chapter===current)&&(!grade||e.grade===grade)&&(!ratio||e.ratio===ratio)&&ts.every(t=>e.lower.includes(t)));
 results.sort((a,b)=>ts.reduce((n,t)=>n+Number(b.title.toLocaleLowerCase().includes(t))-Number(a.title.toLocaleLowerCase().includes(t)),0));
 $('search-title').textContent=q.value.trim()?'查找「'+q.value.trim()+'」':'查找你关心的内容';
 $('result-count').textContent='找到 '+results.length+' 条'+(scope==='chapter'?' · '+current.dataset.title:' · 全书');
 renderResults();
 try{const url=new URL(location.href);url.hash='search';url.search='';if(q.value)url.searchParams.set('q',q.value);if(scope!=='all')url.searchParams.set('scope',scope);if(grade)url.searchParams.set('grade',grade);if(ratio)url.searchParams.set('ratio',ratio);history.replaceState(null,'',url);}catch{}
}
document.querySelector('.search-form').addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);search();q.blur();});
q.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{search();window.scrollTo({top:0});},130);});
['scope','grade','ratio'].forEach(id=>$(id).addEventListener('change',search));
$('filter-toggle').onclick=()=>{const hidden=$('filters').hidden;$('filters').hidden=!hidden;$('filter-toggle').setAttribute('aria-expanded',String(hidden));};
$('reset').onclick=()=>{q.value='';$('scope').value='all';$('grade').value='';$('ratio').value='';search();};
$('more-results').onclick=()=>{limit+=30;renderResults();};
$('results').addEventListener('click',event=>{const b=event.target.closest('[data-result]');if(!b)return;const e=index.find(x=>x.id===b.dataset.result);if(e)openChapter(e.chapter,e,terms());});
document.addEventListener('click',event=>{
 const a=event.target.closest('[data-entry],[data-chapter]');if(!a)return;event.preventDefault();
 if(a.dataset.entry){const e=index.find(x=>x.id===a.dataset.entry);if(e)openChapter(e.chapter,e);}
 else{const c=chapters.find(c=>c.dataset.no===a.dataset.chapter);if(c)openChapter(c);}
});
document.querySelector('.brand').addEventListener('click',event=>{event.preventDefault();directory();});
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{const next=chapters[chapters.indexOf(current)+Number(b.dataset.step)];if(next)openChapter(next);});
$('resume').onclick=resume;$('read-button').onclick=resume;
$('toc-button').onclick=()=>{
 openDialog($('toc-dialog'));
 const group=[...$('toc-dialog').querySelectorAll('.chapter-group')].find(d=>d.querySelector('[data-chapter]').dataset.chapter===current.dataset.no);
 if(group){group.open=true;requestAnimationFrame(()=>group.scrollIntoView({block:'nearest'}));}
};
$('close-toc').onclick=()=>closeDialog($('toc-dialog'));
$('search-button').onclick=()=>{search();window.scrollTo({top:0});q.focus();};
$('settings-button').onclick=()=>openDialog($('settings-dialog'));
$('close-settings').onclick=()=>closeDialog($('settings-dialog'));
['toc-dialog','settings-dialog'].forEach(id=>{
 const dialog=$(id);dialog.addEventListener('close',()=>document.body.classList.remove('modal-open'));
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDialog(dialog);}});
});
const sizeButtons=[...document.querySelectorAll('[data-size]')];
function setSize(size){if(![17,19,21].includes(Number(size)))size=17;document.documentElement.style.setProperty('--reading-size',size+'px');sizeButtons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.size)===Number(size))));try{localStorage.setItem('hltb-reader-size',size);}catch{}}
sizeButtons.forEach(b=>b.onclick=()=>setSize(Number(b.dataset.size)));setSize(Number(get('size'))||17);
$('theme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('hltb-reader-theme',t);}catch{}};
addEventListener('scroll',()=>{if(mode!=='read')return;clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{const list=index.filter(e=>e.chapter===current);const y=document.querySelector('.topbar').getBoundingClientRect().bottom+24;const e=list.find(e=>e.card.getBoundingClientRect().bottom>y)||list.at(-1);savePosition(e);},180);},{passive:true});
function navigate(){
 const hash=location.hash.slice(1),params=new URLSearchParams(location.search);
 if(params.has('q')||hash==='search'){
  q.value=params.get('q')||'';['scope','grade','ratio'].forEach(id=>{if(params.has(id))$(id).value=params.get(id);});
  const e=findSaved();if(e)current=e.chapter;search();return;
 }
 const entry=index.find(e=>e.id===hash);if(entry){openChapter(entry.chapter,entry);return;}
 const chapter=chapters.find(c=>c.id===hash);if(chapter){openChapter(chapter);return;}
 directory();
}
addEventListener('hashchange',navigate);updateResume();navigate();
})();
