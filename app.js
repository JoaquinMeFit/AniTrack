const API='https://graphql.anilist.co';
const STORE='anitrack-library-v1';
const STORE_NEW='anitrack-library-v2';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titleOf=a=>a.title?.english||a.title?.romaji||a.title?.native||'Anime sin título';
let library=[], catalog=[], currentAnime=null, activeGenre='', searchMode='popular', page=1, hasNext=true, busy=false, installPrompt=null, ratingValue=0, selectedEpisodes=new Set();

function loadLibrary(){
  try{
    const newer=localStorage.getItem(STORE_NEW);
    const older=localStorage.getItem(STORE);
    library=JSON.parse(newer||older||'[]');
    if(!Array.isArray(library))library=[];
    library=library.map(a=>({...a,score:Number(a.score)||0,progress:Number(a.progress)||0,favorite:!!a.favorite}));
    localStorage.setItem(STORE_NEW,JSON.stringify(library));
  }catch{library=[]}
}
function saveLibrary(){localStorage.setItem(STORE_NEW,JSON.stringify(library));localStorage.setItem(STORE,JSON.stringify(library));renderAll()}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}
function nav(view){document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id===view+'View'));document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));window.scrollTo({top:0,behavior:'smooth'});renderAll();if(view==='discover'&&!catalog.length)loadCatalog(true)}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.view)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.go)));
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();nav('home')});

function card(a){
 const saved=library.find(x=>x.id===a.id), img=a.coverImage?.large||a.image||'';
 return `<article class="poster-card" data-open="${a.id}"><div class="poster-wrap">${img?`<img loading="lazy" src="${esc(img)}" alt="${esc(titleOf(a))}">`:`<div class="loading-card"></div>`}<button class="favorite-toggle ${saved?.favorite?'on':''}" data-heart="${a.id}" aria-label="Alternar favorito">${saved?.favorite?'♥':'♡'}</button></div><div class="poster-title">${esc(titleOf(a))}</div><div class="poster-meta">${a.seasonYear||'—'} ${a.episodes?`· ${a.episodes} ep.`:''}</div></article>`;
}
function renderGrid(el,items){el.innerHTML=items.map(card).join('');el.querySelectorAll('[data-open]').forEach(c=>c.addEventListener('click',e=>{if(e.target.closest('[data-heart]'))return;const id=Number(c.dataset.open);const a=[...library,...catalog].find(x=>x.id===id);if(a)openAnime(a)}));el.querySelectorAll('[data-heart]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();toggleFavorite(Number(b.dataset.heart))}))}
function toggleFavorite(id){let item=library.find(x=>x.id===id);if(item)item.favorite=!item.favorite;else{const a=catalog.find(x=>x.id===id);if(!a)return;item={...a,status:'PLANNING',favorite:true,score:0,progress:0};library.push(item)}saveLibrary();toast('Favoritos actualizados')}
function filterLibrary(){const q=($('#librarySearch').value||'').toLowerCase(),s=$('#statusFilter').value;return library.filter(a=>(s==='ALL'||a.status===s)&&[titleOf(a),a.title?.native,a.title?.romaji].join(' ').toLowerCase().includes(q))}
function renderStats(){
 const done=library.filter(a=>a.status==='COMPLETED'),eps=library.reduce((n,a)=>n+(Number(a.progress)||0),0),mins=library.reduce((n,a)=>n+(Number(a.progress)||0)*(Number(a.duration)||24),0);
 const genres={};library.forEach(a=>(a.genres||[]).forEach(g=>genres[g]=(genres[g]||0)+1));const top=Object.entries(genres).sort((a,b)=>b[1]-a[1]).slice(0,6);
 $('#statsContent').innerHTML=`<div class="stat-grid"><div class="stat-card"><strong>${library.length}</strong><span>En biblioteca</span></div><div class="stat-card"><strong>${done.length}</strong><span>Completados</span></div><div class="stat-card"><strong>${eps}</strong><span>Episodios vistos</span></div><div class="stat-card"><strong>${Math.round(mins/60)} h</strong><span>Horas estimadas</span></div></div><div class="section-heading"><h2>Tus géneros</h2></div>${top.length?top.map(([g,n])=>`<div class="bar-row"><div class="bar-label"><span>${esc(g)}</span><span>${n}</span></div><div class="bar"><i style="width:${100*n/top[0][1]}%"></i></div></div>`).join(''):'<p class="muted small">Tus géneros más vistos aparecerán aquí.'}</p>`;
}
function renderAll(){
 const watching=library.filter(a=>a.status==='WATCHING');
 $('#homeStats').innerHTML=`<div class="stat-pill"><strong>${library.length}</strong><span>En biblioteca</span></div><div class="stat-pill"><strong>${library.filter(a=>a.status==='COMPLETED').length}</strong><span>Completados</span></div><div class="stat-pill"><strong>${library.filter(a=>a.favorite).length}</strong><span>Favoritos</span></div>`;
 renderGrid($('#continueGrid'),watching.slice(0,6));renderGrid($('#libraryGrid'),filterLibrary());renderGrid($('#favoritesGrid'),library.filter(a=>a.favorite));$('#libraryEmpty').hidden=library.length>0;$('#favoritesEmpty').hidden=library.some(a=>a.favorite);renderStats();
 if(catalog.length)renderGrid($('#homeDiscover'),catalog.slice(0,6));
}
$('#librarySearch').addEventListener('input',()=>renderGrid($('#libraryGrid'),filterLibrary()));
$('#statusFilter').addEventListener('change',()=>renderGrid($('#libraryGrid'),filterLibrary()));

async function gql(query,variables={}){const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({query,variables})});if(!r.ok)throw new Error('No se pudo conectar con AniList. Inténtalo de nuevo.');const j=await r.json();if(j.errors)throw new Error(j.errors[0].message);return j.data}
const fields=`id title{romaji english native} coverImage{large} description(asHtml:false) episodes duration seasonYear genres averageScore format status`;
async function fetchPage({search='',genre='',pageNum=1,sort='POPULARITY_DESC'}){
 const query=`query($search:String,$genre:String,$page:Int,$sort:[MediaSort]){Page(page:$page,perPage:30){pageInfo{hasNextPage total}media(search:$search,genre:$genre,type:ANIME,sort:$sort){${fields}}}}`;
 return gql(query,{search:search||null,genre:genre||null,page:pageNum,sort:[sort]});
}
function skeletons(){return '<div class="loading-card"></div>'.repeat(9)}
async function loadCatalog(reset=false){
 if(busy||(!hasNext&&!reset))return;
 busy=true;$('#loadMoreBtn').hidden=true;
 if(reset){page=1;hasNext=true;catalog=[];$('#discoverGrid').innerHTML=skeletons()}
 $('#searchMessage').textContent='Cargando más historias…';
 try{
  const q=$('#animeSearch').value.trim();
  const data=await fetchPage({search:searchMode==='search'?q:'',genre:activeGenre,pageNum:page,sort:searchMode==='search'?'SEARCH_MATCH':'POPULARITY_DESC'});
  const items=data.Page.media||[];catalog=reset?items:catalog.concat(items);hasNext=data.Page.pageInfo.hasNextPage;page++;
  renderGrid($('#discoverGrid'),catalog);$('#searchMessage').textContent=searchMode==='search'?`Resultados para “${q}”.`:'Explora el catálogo de AniList.';
  $('#resultCount').textContent=`${catalog.length}${data.Page.pageInfo.total?` de ${data.Page.pageInfo.total.toLocaleString('es-CL')}`:''} títulos`;
  $('#loadMoreBtn').hidden=!hasNext;
  if(!library.length)renderGrid($('#homeDiscover'),catalog.slice(0,6));
 }catch(e){$('#searchMessage').textContent=e.message;$('#discoverGrid').innerHTML=''}
 finally{busy=false}
}
$('#loadMoreBtn').addEventListener('click',()=>loadCatalog(false));
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();const q=$('#animeSearch').value.trim();if(!q)return;searchMode='search';activeGenre='';document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('active',!c.dataset.genre));loadCatalog(true)});
$('#genreChips').addEventListener('click',e=>{const b=e.target.closest('[data-genre]');if(!b)return;activeGenre=b.dataset.genre;searchMode='popular';$('#animeSearch').value='';document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('active',c===b));loadCatalog(true)});

function starsMarkup(value){return Array.from({length:5},(_,i)=>{const n=i+1;const half=value>=n-.5&&value<n;const full=value>=n;return `<button class="star-button ${full?'active':''} ${half?'active half':''}" data-star="${n}" aria-label="${n} estrellas">${half?'◐':full?'★':'☆'}</button>`}).join('')}
function updateRating(){const wrap=$('#ratingStars');if(!wrap)return;wrap.innerHTML=starsMarkup(ratingValue);wrap.querySelectorAll('[data-star]').forEach(btn=>btn.addEventListener('click',()=>{const n=Number(btn.dataset.star);ratingValue=ratingValue===n?n-.5:ratingValue===n-.5?0:n;updateRating()}));$('#ratingCaption').textContent=ratingValue?`${ratingValue.toFixed(1)} / 5 estrellas`:'Sin valoración'}
function openAnime(a){
 currentAnime=a;const saved=library.find(x=>x.id===a.id)||{};ratingValue=Number(saved.score)||0;selectedEpisodes=new Set(Array.from({length:Math.min(Number(saved.progress)||0,10000)},(_,i)=>i+1));
 const total=Number(a.episodes)||0,desc=(a.description||'Sin sinopsis disponible.').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&');
 $('#dialogContent').innerHTML=`<div class="detail"><div class="detail-top"><img class="detail-poster" src="${esc(a.coverImage?.large||a.image||'')}" alt=""><div><p class="eyebrow">${esc(a.format||'ANIME')} ${a.seasonYear?'· '+a.seasonYear:''}</p><h2>${esc(titleOf(a))}</h2><p class="muted small">${esc(a.title?.native||'')}<br>★ ${a.averageScore?Math.round(a.averageScore/10)+'/10':'Sin puntuación'} · ${total||'?' } episodios</p><div class="tag-list">${(a.genres||[]).slice(0,6).map(g=>`<span class="tag">${esc(g)}</span>`).join('')}</div></div></div><p class="detail-description">${esc(desc).slice(0,1000)}</p><div class="detail-controls"><label class="field-label">Estado<select id="editStatus" class="select"><option value="PLANNING">Pendiente</option><option value="WATCHING">Viendo</option><option value="COMPLETED">Completado</option><option value="PAUSED">Pausado</option><option value="DROPPED">Abandonado</option></select></label><label class="field-label">Duración por episodio<input id="editDuration" class="search-input" type="number" min="1" max="180" value="${saved.duration||a.duration||24}"></label><div class="rating-block"><span class="field-label">Tu valoración</span><div id="ratingStars" class="rating-stars"></div><span id="ratingCaption" class="rating-caption"></span></div><div class="episode-box"><div class="episode-head"><strong>Episodios vistos</strong><span id="episodeCount" class="rating-caption"></span></div><div id="episodeGrid" class="episode-grid"></div><div class="episode-actions"><button id="markAll" class="secondary-btn">Marcar todos</button><button id="clearEpisodes" class="secondary-btn">Limpiar</button></div><p class="tiny muted">${total?'Selecciona los episodios que ya viste.':'Este anime no informa su cantidad total de episodios; puedes registrar el progreso manualmente.'}</p><div id="manualProgressWrap" ${total?'hidden':''}><input id="manualProgress" class="search-input" type="number" min="0" value="${saved.progress||0}" placeholder="Episodios vistos"></div></div></div><button id="saveAnime" class="primary-btn save-button">Guardar en mi biblioteca</button></div>`;
 $('#editStatus').value=saved.status||'PLANNING';
 function renderEpisodes(){const grid=$('#episodeGrid');if(!total){grid.innerHTML='';$('#episodeCount').textContent=`${selectedEpisodes.size} vistos`;return}grid.innerHTML=Array.from({length:Math.min(total,1500)},(_,i)=>`<button class="episode-btn ${selectedEpisodes.has(i+1)?'seen':''}" data-ep="${i+1}">${i+1}</button>`).join('');grid.querySelectorAll('[data-ep]').forEach(b=>b.addEventListener('click',()=>{const n=Number(b.dataset.ep);selectedEpisodes.has(n)?selectedEpisodes.delete(n):selectedEpisodes.add(n);renderEpisodes()}));$('#episodeCount').textContent=`${selectedEpisodes.size} / ${total}`;}
 updateRating();renderEpisodes();
 $('#markAll').onclick=()=>{selectedEpisodes=new Set(Array.from({length:Math.min(total,1500)},(_,i)=>i+1));renderEpisodes()};
 $('#clearEpisodes').onclick=()=>{selectedEpisodes.clear();renderEpisodes()};
 $('#saveAnime').onclick=()=>{let progress=total?selectedEpisodes.size:Math.max(0,Number($('#manualProgress').value)||0);let status=$('#editStatus').value;if(total&&progress>=total)status='COMPLETED';const item={...a,status,score:ratingValue,progress,duration:Number($('#editDuration').value)||a.duration||24,favorite:!!saved.favorite};const idx=library.findIndex(x=>x.id===a.id);if(idx>=0)library[idx]=item;else library.push(item);saveLibrary();$('#animeDialog').close();toast('Anime guardado en tu biblioteca')};
 $('#animeDialog').showModal();
}
$('#closeDialog').onclick=()=>$('#animeDialog').close();
$('#profileBtn').onclick=()=>$('#profileDialog').showModal();$('#closeProfile').onclick=()=>$('#profileDialog').close();
$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({app:'AniTrack',version:2,library},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='anitrack-backup.json';a.click();URL.revokeObjectURL(a.href);toast('Copia de seguridad exportada')};
$('#importFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.library))throw Error();library=d.library;saveLibrary();toast('Biblioteca importada')}catch{toast('Respaldo no válido')}e.target.value=''});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#installBtn').hidden=false});$('#installBtn').onclick=async()=>{if(installPrompt){installPrompt.prompt();installPrompt=null;$('#installBtn').hidden=true}};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
loadLibrary();renderAll();loadCatalog(true);
