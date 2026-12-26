const app = document.querySelector('#app');
const themeToggle = document.querySelector('#theme-toggle');
function setDarkMode(enabled){document.body.classList.toggle('dark-mode',enabled);themeToggle.textContent=enabled?'☀️':'🌙';const label=enabled?'Switch to light mode':'Switch to dark mode';themeToggle.setAttribute('aria-label',label);themeToggle.title=label;localStorage.setItem('cdrama-color-mode',enabled?'dark':'light');document.querySelector('meta[name="theme-color"]')?.setAttribute('content',enabled?'#17151b':'#f7f5f0')}
setDarkMode(localStorage.getItem('cdrama-color-mode')==='dark');
themeToggle.addEventListener('click',()=>setDarkMode(!document.body.classList.contains('dark-mode')));
const emojis = ['📖','💋','🦋','💍','🖐️','⚔️','💀','💧','💭','📄','boxed-t'];
const emojiTips = ['Plot point','Kiss','Romantic moment','Wedding','Kabedon','Fight scene','Character death','Made me cry','Thought','Note','Thought (T)'];
const showCategories = [
  {key:'romance_rating',emoji:'❤️',label:'Romance'},
  {key:'butterfly_rating',emoji:'🦋',label:'Chemistry'},
  {key:'action_rating',emoji:'⚔️',label:'Action'},
  {key:'character_rating',emoji:'🙂',label:'Characters'},
  {key:'plot_rating',emoji:'📖',label:'Plot'},
  {key:'visuals_rating',emoji:'👁️',label:'Visuals'},
  {key:'humour_rating',emoji:'😂',label:'Humour'},
  {key:'angst_rating',emoji:'😭',label:'Angst'},
  {key:'angry_rating',emoji:'😡',label:'Frustration'}
];
const journalSpaces=['2 pages','1 page','half page','quarter page','3/4 page'];
const journalSpaceOptions=value=>`<option value="" ${value?'':'selected'}>Not set</option>${journalSpaces.map(space=>`<option value="${space}" ${space===value?'selected':''}>${space}</option>`).join('')}`;
const genres = ['Fantasy','Historical','Modern','Republican','Non-CDrama'];
const journalColors = {'Blue':'#4b78a8','Purple':'#8b63b6','Pink':'#d36d9c','Teal':'#2f9d94','Amber':'#d39a45','Red':'#c95f5f','Green':'#669b6f','Slate':'#758397'};
const genreOptions = current => {
  const value=String(current||'').trim();
  return `<option value="" ${value?'':'selected'}>Any genre</option>${genres.map(g=>`<option value="${g}" ${g===value?'selected':''}>${g}</option>`).join('')}`;
};
const genderOptions = (n,current) => {
  const value=String(current||'').trim().toLowerCase();
  return `<select class="text-input cast-gender" name="cast_${n}_gender" aria-label="Gender for cast member ${n}"><option value="" ${value?'':'selected'}>Unknown</option><option value="male" ${value==='male'?'selected':''}>Male</option><option value="female" ${value==='female'?'selected':''}>Female</option></select>`;
};
const genderSelect = current => {
  const value=String(current||'').trim().toLowerCase();
  return `<select class="text-input cast-gender" aria-label="Actor gender"><option value="" ${value?'':'selected'}>Unknown</option><option value="male" ${value==='male'?'selected':''}>Male</option><option value="female" ${value==='female'?'selected':''}>Female</option></select>`;
};
const actorOptionText = (actor,actors) => {const duplicate=actors.some(other=>Number(other.id)!==Number(actor.id)&&other.name.toLocaleLowerCase()===actor.name.toLocaleLowerCase());return `${actor.name}${actor.english_name?` (${actor.english_name})`:''}${duplicate?` · ${actor.gender==='female'?'F':actor.gender==='male'?'M':'?'}`:''}`};
const actorOptions = (actors,selected) => actors.map(actor=>`<option value="${actor.id}" ${Number(actor.id)===Number(selected)?'selected':''}>${esc(actorOptionText(actor,actors))}</option>`).join('');
const roleTypeOptions = role => ['main','support','guest'].map(value=>`<option value="${value}" ${String(role||'main')===value?'selected':''}>${value[0].toUpperCase()+value.slice(1)}</option>`).join('');
const roleTypeSelect = role => `<select class="text-input cast-role-type" aria-label="Actor role type">${roleTypeOptions(role)}</select>`;
const castEditorRow = (member,actors=[]) => {const selected=actors.some(actor=>Number(actor.id)===Number(member.actor_id)),isNew=!selected;return `<div class="cast-edit-row" data-cast-row><div class="cast-main-row"><select class="text-input cast-actor-select" aria-label="Select existing actor or add a new one"><option value="new" ${isNew?'selected':''}>Add a new actor…</option>${actorOptions(actors,member.actor_id)}</select><input class="text-input cast-name" maxlength="100" aria-label="New actor name" placeholder="Actor name" value="${isNew?esc(member.name||''):''}" ${isNew?'required':'hidden'}>${genderSelect(member.gender)}</div><div class="cast-options-row"><label class="cast-role-field"><span>Role</span>${roleTypeSelect(member.role_type)}</label><label class="cast-flag" title="Show on the summary card (up to 4)"><input type="checkbox" class="cast-summary" ${member.in_summary?'checked':''}> Card</label><label class="cast-flag" title="Include in journal stats"><input type="checkbox" class="cast-journal" ${member.in_journal?'checked':''}> Journal</label><label class="cast-photo-field" ${member.in_journal?'':'hidden'}>Photo <select class="text-input cast-photo-size" aria-label="Journal photo size"><option value="small" ${member.photo_size!=='big'?'selected':''}>Small</option><option value="big" ${member.photo_size==='big'?'selected':''}>Big</option></select></label><span class="cast-actions"><button type="button" class="cast-move" data-move="up" aria-label="Move actor up">↑</button><button type="button" class="cast-move" data-move="down" aria-label="Move actor down">↓</button><button type="button" class="cast-remove" aria-label="Remove actor">×</button></span></div></div>`};
const themes = [
  {accent:'#82947a',soft:'#eef1e9',ink:'#52644d'}, {accent:'#d68d82',soft:'#f8eeeb',ink:'#965f58'},
  {accent:'#7899b5',soft:'#edf2f6',ink:'#526f89'}, {accent:'#c19b59',soft:'#f5f0e5',ink:'#856a38'},
  {accent:'#a48ab5',soft:'#f2eef5',ink:'#756080'}, {accent:'#69a59a',soft:'#eaf3f0',ink:'#4f8178'},
  {accent:'#d28daf',soft:'#f7edf2',ink:'#965d7a'}, {accent:'#8793c2',soft:'#eef0f8',ink:'#5d6998'}
];
let selectedEmoji = emojis[0], selectedRating = 0, toastTimer, detailCacheRevision=0, detailInteractionVersion=0;
for(const eventName of ['click','input','change'])app.addEventListener(eventName,()=>detailInteractionVersion++,{passive:true});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formatShowScore = score => Number(score)===10?'10':Number(score).toFixed(1);
const showPath = (drama,view='tracking') => `/${drama.slug||drama.id}/${view}`;
function goPath(path){history.pushState({},'',path);render()}
const symbol = value => value === 'boxed-t' ? '<span class="boxed-t-symbol" aria-label="T">T</span>' : esc(value);
const momentMark = m => m.inherited?`<a class="rewatch-mark rewatch-source" href="/${m.source_slug||m.source_id}/summary" title="From original: ${esc(m.source_title)}">↗</a>`:m.rewatch_added?`<span class="rewatch-mark rewatch-new" title="New this rewatch">R</span>`:'';
const journalOptions = (journals,selected) => `<option value=""${selected==null||selected===''?' selected':''}>None</option>${journals.map(j=>`<option value="${j.id}" ${Number(j.id)===Number(selected)?'selected':''}>${esc(j.label)}</option>`).join('')}`;
const journalChip = j => j?`<span class="journal-chip" title="${esc(j.label)} journal"><i style="background:${esc(j.color)}"></i>${esc(j.year)}</span>`:'';
const mainTabs = active => `<nav class="show-tabs main-tabs"><a href="/#home/shows" class="${active==='shows'?'active':''}">Shows</a><a href="/#home/summary" class="${active==='summary'?'active':''}">Summary</a><a href="/#home/management" class="${active==='management'?'active':''}">Management</a></nav>`;
const summaryTabs = active => `<nav class="show-tabs section-tabs"><a href="#home/summary/overall" class="${active==='overall'?'active':''}">Overall summary</a><a href="#home/summary/annual" class="${active==='annual'?'active':''}">Annual summary</a><a href="#home/summary/journal" class="${active==='journal'?'active':''}">Journal summary</a></nav>`;
const managementTabs = active => `<nav class="show-tabs section-tabs"><a href="#home/management/validate" class="${active==='validate'?'active':''}">Validate moments</a><a href="#home/management/actors" class="${active==='actors'?'active':''}">Actor management</a></nav>`;
async function api(path, options={}) {
  const method=String(options.method||'GET').toUpperCase();
  const response = await fetch('/api' + path, {headers:{'Content-Type':'application/json'}, ...options});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  if(method!=='GET') clearDetailCache();
  return data;
}
function detailCacheKey(id){return `cdrama-detail:${id}`}
function readDetailCache(id){try{const value=sessionStorage.getItem(detailCacheKey(id));if(!value)return null;const data=JSON.parse(value);return Number(data.id)===Number(id)?data:null}catch{return null}}
function writeDetailCache(id,data){try{sessionStorage.setItem(detailCacheKey(id),JSON.stringify(data))}catch{}}
function clearDetailCache(){detailCacheRevision++;try{for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith('cdrama-detail:'))sessionStorage.removeItem(key)}}catch{}}
function posterFileData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(new Error('Could not read the selected poster image.'));reader.readAsDataURL(file)})}
function showToast(message){const t=document.querySelector('#toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2400)}
function dateLabel(value){const d=new Date(value.replace(' ','T')+'Z');const elapsed=Date.now()-d.getTime();if(elapsed<60000)return 'Just now';if(elapsed<3600000)return `${Math.floor(elapsed/60000)} min ago`;if(elapsed<86400000)return `${Math.floor(elapsed/3600000)} hr ago`;return d.toLocaleDateString(undefined,{month:'short',day:'numeric'})}
const currentYear=()=>new Date().getFullYear();
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
function modal(){location.hash='#show-editor/new'}
async function addJournal(journals,select){
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-backdrop" id="journal-modal"><form class="modal journal-modal" id="journal-form"><h2>Add a journal</h2><p>Physical journals are added rarely; choose a color and year.</p><label class="field-label" for="journal-color">COLOR</label><select class="text-input" id="journal-color" name="color">${Object.keys(journalColors).map(color=>`<option value="${color}" ${color==='Teal'?'selected':''}>${color}</option>`).join('')}</select><label class="field-label" for="journal-year">YEAR</label><input class="text-input" id="journal-year" name="year" type="number" min="1900" max="${currentYear()+1}" step="1" value="${currentYear()}" required><div class="modal-actions"><button type="button" class="quiet-btn" id="journal-cancel">Cancel</button><button class="btn" type="submit">Add journal</button></div></form></div>`);
  const backdrop=document.querySelector('#journal-modal');document.querySelector('#journal-color').focus();document.querySelector('#journal-cancel').onclick=()=>backdrop.remove();backdrop.onclick=e=>{if(e.target===backdrop)backdrop.remove()};
  document.querySelector('#journal-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const created=await api('/journals',{method:'POST',body:JSON.stringify({color:f.get('color'),year:f.get('year')})});journals.push(created);journals.sort((a,b)=>b.year-a.year||b.id-a.id);select.innerHTML=journalOptions(journals,created.id);backdrop.remove();showToast('Journal added')}catch(err){showToast(err.message)}};
}
function forkRewatch(id,d){
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-backdrop" id="fork-modal"><form class="modal" id="fork-form"><h2>Fork a rewatch</h2><p>Create a linked entry for ${esc(d.title)} with its own dates and rating. Moments from the original will appear up to your current episode.</p><label class="field-label" for="fork-title">REWATCH NAME</label><input class="text-input" id="fork-title" name="title" value="${esc(d.title)}" maxlength="120" required><label class="field-label" for="fork-start-date">START DATE</label><input class="text-input" id="fork-start-date" name="watch_start_date" type="date" value="${today()}" required><label class="field-label" for="fork-end-date">END DATE <span style="font-weight:400;letter-spacing:0">(optional)</span></label><input class="text-input" id="fork-end-date" name="watch_end_date" type="date"><label class="field-label" for="fork-score">REWATCH RATING <span style="font-weight:400;letter-spacing:0">(optional · 0–10)</span></label><input class="text-input" id="fork-score" name="show_score" type="number" min="0" max="10" step="0.1" placeholder="Leave blank to rate later"><label class="check-row"><input type="checkbox" name="group_watch"> Group watch</label><div class="modal-actions"><button type="button" class="quiet-btn" id="fork-cancel">Cancel</button><button class="btn" type="submit">Start rewatch</button></div></form></div>`);
  const backdrop=document.querySelector('#fork-modal');document.querySelector('#fork-title').focus();document.querySelector('#fork-title').select();document.querySelector('#fork-cancel').onclick=()=>backdrop.remove();backdrop.onclick=e=>{if(e.target===backdrop)backdrop.remove()};
  document.querySelector('#fork-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),body={title:f.get('title'),watch_start_date:f.get('watch_start_date'),watch_end_date:f.get('watch_end_date'),group_watch:Boolean(f.get('group_watch'))},score=String(f.get('show_score')||'').trim();if(score)body.show_score=Number(score);try{const created=await api(`/dramas/${id}/rewatch`,{method:'POST',body:JSON.stringify(body)});backdrop.remove();showToast('Rewatch started');goPath(showPath(created,'tracking'))}catch(err){showToast(err.message)}};
}
function dramaCard(d,index,completed){
  const theme=themes[d.color_theme%themes.length];
  const rating=Number(d.show_score);
  const dropped=!completed&&Boolean(d.dropped);
  const status=completed?'COMPLETED':(dropped?'DROPPED':'WATCHING');
  const badges=`${d.rewatch?'<span class="card-badge" title="Rewatch">↺ REWATCH</span>':''}${d.group_watch?'<span class="card-badge" title="Group watch">◉ GROUP</span>':''}${d.mini?'<span class="card-badge" title="Mini series">MINI</span>':''}${journalChip(d.journal)}`;
  const episodeLine=`${d.release_year??currentYear()} · ${d.episode_count??'?'} EPISODES`;
  const details=completed?`${episodeLine} · RATED <strong>${formatShowScore(rating)}</strong>`:`${episodeLine} · ${d.moment_count} ${d.moment_count===1?'moment':'moments'}`;
  const facets=showCategories.map((category,order)=>({ ...category, value:Number(d[category.key]||0),order })).filter(category=>category.value>0).sort((a,b)=>Number(a.key==='angry_rating')-Number(b.key==='angry_rating')||b.value-a.value||a.order-b.order);
  const facetLine=completed&&facets.length?`<div class="card-facets">${facets.map(f=>`<span title="${f.label}: ${f.value}/4">${f.emoji}<b>${f.value}</b></span>`).join('')}</div>`:'';
  return `<article class="drama-card" data-id="${d.id}" style="--accent:${theme.accent};--theme-soft:${theme.soft};--theme-ink:${theme.ink}"><div class="card-accent"></div><div class="card-top"><span class="status-chip">${status}</span>${badges}<div class="card-menu-wrap"><button class="card-menu" type="button" data-menu="${d.id}" aria-label="Show options">···</button><div class="card-dropdown" data-dropdown="${d.id}" hidden><button type="button" data-action="edit" data-id="${d.id}">Edit show</button><button type="button" data-action="rate" data-id="${d.id}">${completed?'Change rating':'Rate show'}</button>${completed?'':dropped?`<button type="button" data-action="resume" data-id="${d.id}">Resume watching</button>`:`<button type="button" data-action="drop" data-id="${d.id}">Drop show</button>`}<button type="button" data-action="rewatch" data-id="${d.id}">${d.rewatch?'Unmark rewatch':'Mark rewatch'}</button><button type="button" data-action="group" data-id="${d.id}">${d.group_watch?'Unmark group watch':'Mark group watch'}</button><button type="button" data-action="mini" data-id="${d.id}">${d.mini?'Unmark mini':'Mark mini'}</button><button type="button" data-action="fork" data-id="${d.id}">Fork rewatch</button><div class="menu-separator"></div><button type="button" class="menu-danger" data-action="delete" data-id="${d.id}">Delete show</button></div></div></div><h3>${esc(d.title)}</h3><div class="ep-line">${details}</div>${facetLine}<div class="card-bottom"><span>Updated ${dateLabel(d.updated_at)}</span><span class="card-bottom-meta">${d.url?`<a href="${esc(d.url)}" target="_blank" rel="noopener" class="external" aria-label="Open MDL drama page">↗ &nbsp;MDL</a>`:''}${completed?`<span>✳ &nbsp;Finished ${prettyDate(d.watch_end_date||d.completed_at)}</span>`:`<span>✳ &nbsp;Started ${prettyDate(d.watch_start_date||d.created_at)}</span>`}</span></div></article>`;
}
function bindDramaCards(dramas){
  document.querySelectorAll('.drama-card').forEach(card=>card.onclick=e=>{if(e.target.closest('.external')||e.target.closest('.card-menu-wrap'))return;const drama=dramas.find(item=>item.id===Number(card.dataset.id));if(drama)goPath(showPath(drama,drama.show_score!=null?'summary':'tracking'))});
  document.querySelectorAll('[data-menu]').forEach(button=>button.onclick=e=>{e.stopPropagation();const menu=document.querySelector(`[data-dropdown="${button.dataset.menu}"]`);document.querySelectorAll('.card-dropdown').forEach(other=>{if(other!==menu)other.hidden=true});menu.hidden=!menu.hidden});
  document.querySelectorAll('[data-action]').forEach(button=>button.onclick=async e=>{e.stopPropagation();const id=Number(button.dataset.id),d=dramas.find(item=>item.id===id),action=button.dataset.action;if(!d)return;try{if(action==='edit')await editDrama(id,d);if(action==='rate')rateDrama(id,d.title,d.show_score,d);if(action==='drop'&&confirm(`Drop "${d.title}"? It will move to Dropped without a rating.`)){await api(`/dramas/${id}`,{method:'PUT',body:JSON.stringify({dropped:true})});showToast('Show dropped');render()}if(action==='resume'){await api(`/dramas/${id}`,{method:'PUT',body:JSON.stringify({dropped:false})});showToast('Show back to watching');render()}if(action==='rewatch'||action==='group'||action==='mini'){const field={rewatch:'rewatch',group:'group_watch',mini:'mini'}[action],label={rewatch:'Rewatch',group:'Group watch',mini:'Mini'}[action],enabled=!Boolean(d[field]);await api(`/dramas/${id}`,{method:'PUT',body:JSON.stringify({[field]:enabled})});showToast(`${label} ${enabled?'marked':'unmarked'}`);render()}if(action==='fork')forkRewatch(id,d);if(action==='delete'&&confirm('Delete this drama and all its journal entries?')){await api(`/dramas/${id}`,{method:'DELETE'});showToast('Drama deleted');render()}}catch(err){showToast(err.message)}});
}
function editDrama(id){
  const origin=location.pathname+location.hash;
  if(!location.hash.startsWith('#show-editor/'))sessionStorage.setItem('show-edit-return',JSON.stringify({id:Number(id),path:origin}));
  goPath(`/#show-editor/edit/${id}`);
}
function editReturnPath(id){
  try{const saved=JSON.parse(sessionStorage.getItem('show-edit-return')||'null');if(saved&&saved.id===Number(id)&&/^\/(?:[a-z0-9-]+(?:\/(?:tracking|summary))?)?(?:#(?:home\/shows|library\/(?:completed|dropped)|drama\/\d+(?:\/(?:tracking|summary))?))?$/.test(saved.path))return saved.path}catch(error){}
  return null;
}
function rateDrama(id){location.hash=`#show-rate/${id}`}
async function rateShowPage(id){
  app.classList.remove('detail-view');
  const drama=await api(`/dramas/${id}`);
  const ratingTheme=themes[(Number(drama.color_theme)||0)%themes.length],values={};for(const c of showCategories)values[c.key]=Number(drama[c.key]||0);
  const back=drama.show_score==null?'tracking':'summary';
  app.innerHTML=mainTabs('shows')+`<a class="back-link" href="${showPath(drama,back)}">&larr; &nbsp;Back to ${esc(drama.title)}</a><section class="show-editor-head"><div class="eyebrow">SHOW RATING</div><h1>Rate show</h1><p>${esc(drama.title)}</p></section><form class="panel rate-show-page" id="rate-show-form" style="--drama-accent:${ratingTheme.accent};--drama-soft:${ratingTheme.soft};--drama-ink:${ratingTheme.ink}"><label class="field-label" for="rate-show-score">SHOW RATING &middot; OUT OF 10</label><div class="score-input-wrap"><input class="text-input" id="rate-show-score" name="score" type="number" min="0" max="10" step="0.1" placeholder="8.0" value="${drama.show_score==null?'':Number(drama.show_score).toFixed(1)}" required><span>/ 10</span></div><label class="field-label" for="rating-journal-space">JOURNAL SPACE</label><select class="text-input" id="rating-journal-space" name="journal_space">${journalSpaceOptions(drama.journal_space)}</select><div class="category-rating-list">${showCategories.map(c=>`<div class="category-rating-row"><span class="category-rating-label"><b>${c.emoji}</b> ${c.label}</span><div class="category-rating-choices">${[0,1,2,3,4].map(n=>`<button type="button" class="category-score ${values[c.key]===n?'active':''}" data-rate-category="${c.key}" data-value="${n}" aria-label="${c.label} ${n} out of 4">${n}</button>`).join('')}</div></div>`).join('')}</div><div class="show-editor-actions"><a class="quiet-btn" href="${showPath(drama,back)}">Cancel</a><button class="btn" type="submit">Save rating</button></div></form>`;
  document.querySelector('#rate-show-score').focus();document.querySelectorAll('[data-rate-category]').forEach(button=>button.onclick=()=>{const key=button.dataset.rateCategory;values[key]=Number(button.dataset.value);document.querySelectorAll(`[data-rate-category="${key}"]`).forEach(option=>option.classList.toggle('active',option===button))});
  document.querySelector('#rate-show-form').onsubmit=async e=>{e.preventDefault();const score=Number(new FormData(e.currentTarget).get('score'));if(!Number.isFinite(score)||score<0||score>10){showToast('Enter a score from 0.0 to 10.0');return}try{await api(`/dramas/${id}`,{method:'PUT',body:JSON.stringify({show_score:score,journal_space:new FormData(e.currentTarget).get('journal_space'),...values})});showToast('Show rating saved');goPath(showPath(drama,'summary'))}catch(error){showToast(error.message)}};
}
async function showEditorPage(mode,id,returnTo){
  app.classList.remove('detail-view');
  const [journals,actors,drama]=await Promise.all([api('/journals'),api('/actors'),mode==='new'?Promise.resolve(null):api(`/dramas/${id}`)]);
  const initial=drama||{title:'',episode:0,episode_count:'',release_year:currentYear(),genre:'',notes:'',rewatch:false,group_watch:false,mini:false,journal_id:journals[0]?.id??null,url:'',poster_url:'',poster_file:'',watch_start_date:today(),watch_end_date:'',show_score:null,color_theme:Math.floor(Math.random()*themes.length),cast:[]};
  const legacyReturn=/^#drama\/\d+\/(tracking|summary)$/.exec(returnTo||''),returnView=['tracking','summary'].includes(returnTo)?returnTo:legacyReturn?.[1],libraryReturn=/^#library\/(completed|dropped)$/.test(returnTo||'')?'/'+returnTo:null,returnHash=(mode==='edit'&&editReturnPath(id))||libraryReturn||(returnView&&id?showPath(initial,returnView):'/#home/shows');
  let selectedTheme=Number(initial.color_theme)||0;
  const castList=Array.isArray(initial.cast)?initial.cast:[1,2,3,4].map(n=>({name:initial[`cast_${n}`],gender:initial[`cast_${n}_gender`],in_summary:true,in_journal:true})).filter(c=>c.name);
  const title=mode==='new'?'Add a show':'Edit show';
  app.innerHTML=mainTabs('shows')+`<a class="back-link" href="${esc(returnHash)}">&larr; &nbsp;Back to ${returnHash==='#home/shows'?'shows':esc(initial.title)}</a><section class="show-editor-head"><div class="eyebrow">YOUR WATCHLIST</div><h1>${title}</h1><p>${mode==='new'?'Add the show and all its tracking details.':`Update ${esc(initial.title)} and its tracking details.`}</p></section><form class="show-editor-form" id="show-editor-form"><section class="panel show-editor-section"><h2>SHOW DETAILS</h2><div class="show-editor-fields"><div><label class="field-label" for="editor-title">SHOW NAME</label><input class="text-input" id="editor-title" name="title" value="${esc(initial.title)}" maxlength="120" required></div><div><label class="field-label" for="editor-episode-count">TOTAL EPISODES</label><input class="text-input" id="editor-episode-count" name="episode_count" type="number" min="1" max="9999" step="1" value="${initial.episode_count??''}" required></div><div><label class="field-label" for="editor-release-year">RELEASE YEAR</label><input class="text-input" id="editor-release-year" name="release_year" type="number" min="1900" max="${currentYear()+1}" step="1" value="${initial.release_year??currentYear()}" required></div><div><label class="field-label" for="editor-episode">CURRENT EPISODE</label><input class="text-input" id="editor-episode" name="episode" type="number" min="0" max="9999" step="1" value="${initial.episode??0}"></div><div><label class="field-label" for="editor-genre">GENRE</label><select class="text-input" id="editor-genre" name="genre">${genreOptions(initial.genre)}</select></div><div><label class="field-label" for="editor-url">MDL LINK</label><input class="text-input" id="editor-url" name="url" type="url" value="${esc(initial.url||'')}" maxlength="1000" placeholder="https://…"></div><div><label class="field-label" for="editor-start-date">START DATE</label><input class="text-input" id="editor-start-date" name="watch_start_date" type="date" value="${initial.watch_start_date||String(initial.created_at||today()).slice(0,10)}" required></div><div><label class="field-label" for="editor-end-date">END DATE</label><input class="text-input" id="editor-end-date" name="watch_end_date" type="date" value="${initial.watch_end_date||String(initial.completed_at||'').slice(0,10)}"></div></div><label class="field-label" for="editor-notes">SHOW NOTES <span style="font-weight:400;letter-spacing:0">(optional &middot; shown on summary)</span></label><textarea class="text-input notes-input" id="editor-notes" name="notes" maxlength="1000" placeholder="Short details to remember…">${esc(initial.notes||'')}</textarea></section><section class="panel show-editor-section"><h2>CAST</h2><p class="field-help">Add as many actors as you like. Choose up to four for the summary card.</p><div class="cast-editor" id="cast-editor">${castList.map(member=>castEditorRow(member,actors)).join('')}</div><div class="cast-add-row"><select class="text-input" id="cast-new-select" aria-label="Choose an actor to add"><option value="" selected>Choose an actor to add…</option><option value="new">Create new actor…</option>${actorOptions(actors,'')}</select><div class="cast-create-fields" id="cast-new-fields" hidden><input class="text-input" id="cast-new-name" maxlength="100" placeholder="Actor name" aria-label="New actor name">${genderSelect('')}<select class="text-input cast-role-type" id="cast-new-role" aria-label="Actor role type">${roleTypeOptions(castList.length<2?'main':'support')}</select><button type="button" class="mini-btn" id="cast-add">Create &amp; add</button></div></div></section><section class="panel show-editor-section"><h2>WATCH DETAILS</h2><label class="check-row"><input type="checkbox" name="rewatch" ${initial.rewatch?'checked':''}> Rewatch</label><label class="check-row"><input type="checkbox" name="group_watch" ${initial.group_watch?'checked':''}> Group watch</label><label class="check-row"><input type="checkbox" name="mini" ${initial.mini?'checked':''}> Mini</label><label class="field-label" for="editor-journal-space">JOURNAL SPACE</label><select class="text-input" id="editor-journal-space" name="journal_space">${journalSpaceOptions(initial.journal_space)}</select><label class="field-label" for="editor-journal">PHYSICAL JOURNAL</label><div class="journal-edit-row"><select class="text-input" id="editor-journal" name="journal_id">${journalOptions(journals,initial.journal_id)}</select><button type="button" class="mini-btn" id="add-journal">+ New</button></div><label class="field-label">TMDB POSTER SEARCH</label><div class="tmdb-search-row"><input class="text-input" id="tmdb-query" value="${esc(initial.title)}" placeholder="Show title"><button type="button" class="mini-btn" id="tmdb-search">Find posters</button></div><div id="tmdb-results" class="tmdb-results" aria-live="polite"></div><label class="field-label" for="editor-poster-url">POSTER IMAGE URL</label><input class="text-input" id="editor-poster-url" name="poster_url" type="url" value="${esc(initial.poster_url||'')}" maxlength="1000" placeholder="https://…"><label class="field-label" for="editor-poster-upload">OR UPLOAD POSTER ${initial.poster_file||initial.poster_url?'<span class="poster-associated-indicator">Poster already set</span>':''}</label><input class="text-input poster-upload-input" id="editor-poster-upload" name="poster_upload" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"><span class="field-help">JPEG, PNG, WebP, GIF, HEIC, or HEIF &middot; up to 8 MB &middot; stored in this app</span><label class="field-label">COLOR THEME</label><div class="theme-choices" role="group" aria-label="Color theme">${themes.map((theme,i)=>`<button type="button" class="theme-choice ${i===selectedTheme?'active':''}" data-theme="${i}" aria-label="Color theme ${i+1}" title="Color theme ${i+1}" style="--swatch:${theme.accent};--swatch-soft:${theme.soft}"></button>`).join('')}</div></section><div class="show-editor-actions"><a class="quiet-btn" href="${esc(returnHash)}">Cancel</a><button class="btn" type="submit">${mode==='new'?'Add show':'Save changes'}</button></div></form>`;
  let selectedTmdbPoster='';
  const tmdbQuery=document.querySelector('#tmdb-query'),tmdbResults=document.querySelector('#tmdb-results'),tmdbSearch=document.querySelector('#tmdb-search');
  if(!tmdbQuery.value)document.querySelector('#editor-title').addEventListener('input',e=>{tmdbQuery.value=e.target.value},{once:true});
  const selectPoster=(path,button)=>{selectedTmdbPoster=path;tmdbResults.querySelectorAll('.tmdb-poster-choice').forEach(b=>b.classList.toggle('selected',b===button));document.querySelector('#editor-poster-url').value='';document.querySelector('#editor-poster-upload').value='';showToast('Poster selected. Save the show to download it.')};
  const showPosters=async item=>{tmdbResults.innerHTML='<p>Loading posters…</p>';try{const posters=await api('/tmdb/posters?id='+item.id);tmdbResults.innerHTML=`<div class="tmdb-poster-heading"><button type="button" class="mini-btn" id="tmdb-back">← Results</button><strong>${esc(item.title)} · ${posters.length} posters</strong></div>`+posters.map((poster,i)=>`<button type="button" class="tmdb-result tmdb-poster-choice ${selectedTmdbPoster===poster.poster_path?'selected':''}" data-poster-index="${i}"><img src="https://image.tmdb.org/t/p/w185${esc(poster.poster_path)}" alt="Poster ${i+1}"><span>${esc(poster.language||'No language')}</span></button>`).join('');document.querySelector('#tmdb-back').onclick=()=>tmdbSearch.click();tmdbResults.querySelectorAll('[data-poster-index]').forEach(button=>button.onclick=()=>selectPoster(posters[Number(button.dataset.posterIndex)].poster_path,button))}catch(error){tmdbResults.textContent=error.message}};
  tmdbSearch.onclick=async()=>{const query=tmdbQuery.value.trim();if(!query){tmdbQuery.focus();return}tmdbSearch.disabled=true;tmdbResults.textContent='Searching TMDB…';try{const results=await api('/tmdb/search?query='+encodeURIComponent(query));tmdbResults.innerHTML=results.length?results.map((item,i)=>`<button type="button" class="tmdb-result" data-tmdb-index="${i}"><img src="https://image.tmdb.org/t/p/w185${esc(item.poster_path)}" alt=""><span>${esc(item.title)} ${esc(item.year)}<small>${esc(item.original_title)}</small><small>Browse posters →</small></span></button>`).join(''):'No matching shows found.';tmdbResults.querySelectorAll('[data-tmdb-index]').forEach(button=>button.onclick=()=>showPosters(results[Number(button.dataset.tmdbIndex)]))}catch(error){tmdbResults.textContent=error.message}finally{tmdbSearch.disabled=false}};
  document.querySelector('#editor-poster-url').addEventListener('input',()=>{selectedTmdbPoster='';tmdbResults.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'))});
  document.querySelector('#editor-poster-upload').addEventListener('change',()=>{selectedTmdbPoster='';tmdbResults.querySelectorAll('.selected').forEach(b=>b.classList.remove('selected'))});
  const titleInput=document.querySelector('#editor-title');if(mode==='new')titleInput.focus();
  document.querySelector('#add-journal').onclick=()=>addJournal(journals,document.querySelector('#editor-journal'));
  document.querySelector('#cast-new-select').onchange=e=>{const input=document.querySelector('#cast-new-name'),isNew=e.target.value==='new';input.hidden=!isNew;if(isNew){input.value='';input.focus()}};
  const castAddSelect=document.querySelector('#cast-new-select'),castNewFields=document.querySelector('#cast-new-fields'),castNewName=document.querySelector('#cast-new-name'),castEditor=document.querySelector('#cast-editor');
  let cardDefaultsStopped=Boolean(initial.card_defaults_stopped),journalDefaultsStopped=Boolean(initial.journal_defaults_stopped);
  const addCastMember=(actor,name,gender,roleType)=>{const rows=castEditor.querySelectorAll('[data-cast-row]'),duplicate=actor&&[...rows].some(row=>row.querySelector('.cast-actor-select').value===String(actor.id));if(duplicate){showToast(`${actor.name} is already in this cast.`);return false}const cardSlots=4-castEditor.querySelectorAll('.cast-summary:checked').length;castEditor.insertAdjacentHTML('beforeend',castEditorRow({name:actor?.name||name,actor_id:actor?.id,gender:actor?.gender||gender,in_summary:!cardDefaultsStopped&&cardSlots>0,in_journal:!journalDefaultsStopped,role_type:roleType},actors));document.querySelector('#cast-new-role').value=castEditor.querySelectorAll('[data-cast-row]').length<2?'main':'support';return true};
  castAddSelect.onchange=()=>{if(castAddSelect.value==='new'){castNewFields.hidden=false;castNewName.focus();return}if(!castAddSelect.value)return;const actor=actors.find(item=>Number(item.id)===Number(castAddSelect.value));if(actor&&addCastMember(actor,'',actor.gender,document.querySelector('#cast-new-role').value)){castAddSelect.value='';castNewFields.hidden=true;castNewName.value=''}};
  document.querySelector('#cast-add').onclick=()=>{const name=castNewName.value.trim();if(!name){showToast('Enter an actor name.');castNewName.focus();return}const gender=document.querySelector('#cast-new-fields .cast-gender').value,roleType=document.querySelector('#cast-new-role').value;if(addCastMember(null,name,gender,roleType)){castAddSelect.value='';castNewFields.hidden=true;castNewName.value=''}};
  document.querySelector('#cast-editor').onclick=e=>{const row=e.target.closest('[data-cast-row]');if(!row)return;if(e.target.closest('.cast-remove'))row.remove();const move=e.target.closest('[data-move]');if(move){const rows=[...document.querySelectorAll('#cast-editor [data-cast-row]')],index=rows.indexOf(row),next=move.dataset.move==='up'?index-1:index+1;if(next>=0&&next<rows.length)row.parentNode.insertBefore(move.dataset.move==='up'?row:rows[next],move.dataset.move==='up'?rows[next]:row)}};
  document.querySelector('#cast-editor').onchange=e=>{if(e.target.classList.contains('cast-summary')&&!e.target.checked)cardDefaultsStopped=true;if(e.target.classList.contains('cast-journal')){e.target.closest('[data-cast-row]').querySelector('.cast-photo-field').hidden=!e.target.checked;if(!e.target.checked)journalDefaultsStopped=true;}if(e.target.classList.contains('cast-actor-select')){const input=e.target.closest('[data-cast-row]').querySelector('.cast-name'),isNew=e.target.value==='new';input.hidden=!isNew;input.required=isNew;if(isNew){input.value='';input.focus()}}if(e.target.classList.contains('cast-summary')&&e.target.checked&&document.querySelectorAll('#cast-editor .cast-summary:checked').length>4){e.target.checked=false;showToast('Choose no more than 4 actors for the summary card.')}};
  document.querySelectorAll('[data-theme]').forEach(button=>button.onclick=()=>{selectedTheme=Number(button.dataset.theme);document.querySelectorAll('[data-theme]').forEach(option=>option.classList.toggle('active',option===button))});
  document.querySelector('#show-editor-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),file=f.get('poster_upload'),hasUpload=file instanceof File&&file.size>0;if(hasUpload&&file.size>8*1024*1024){showToast('Poster images must be 8 MB or smaller.');return}const cast=[...document.querySelectorAll('#cast-editor [data-cast-row]')].map(row=>({actor_id:row.querySelector('.cast-actor-select').value==='new'?null:Number(row.querySelector('.cast-actor-select').value),name:row.querySelector('.cast-name').value.trim(),gender:row.querySelector('.cast-gender').value,in_summary:row.querySelector('.cast-summary').checked,in_journal:row.querySelector('.cast-journal').checked,photo_size:row.querySelector('.cast-photo-size').value,role_type:row.querySelector('.cast-role-type').value})).filter(member=>member.actor_id||member.name);if(cast.length>100){showToast('Keep the cast list to 100 actors or fewer.');return}const updates={title:String(f.get('title')).trim(),episode_count:f.get('episode_count'),release_year:f.get('release_year'),genre:f.get('genre'),notes:f.get('notes'),url:String(f.get('url')||'').trim(),rewatch:Boolean(f.get('rewatch')),group_watch:Boolean(f.get('group_watch')),mini:Boolean(f.get('mini')),journal_id:f.get('journal_id'),journal_space:f.get('journal_space'),watch_start_date:f.get('watch_start_date')||null,watch_end_date:f.get('watch_end_date')||null};const posterUrl=String(f.get('poster_url')||'').trim();if(!hasUpload&&(mode==='new'?posterUrl!=='' : posterUrl!==String(initial.poster_url||'')))updates.poster_url=posterUrl;let savedId=Number(id)||null;try{if(mode==='new'){const created=await api('/dramas',{method:'POST',body:JSON.stringify({title:updates.title,url:updates.url,episode_count:updates.episode_count,release_year:updates.release_year,genre:updates.genre,watch_start_date:updates.watch_start_date})});savedId=Number(created.id)}await api(`/dramas/${savedId}`,{method:'PUT',body:JSON.stringify(updates)});await api(`/dramas/${savedId}/cast`,{method:'PUT',body:JSON.stringify({cast,card_defaults_stopped:cardDefaultsStopped,journal_defaults_stopped:journalDefaultsStopped})});const episode=Number(f.get('episode')||0);if(mode==='new'?episode!==0:episode!==Number(initial.episode||0))await api(`/dramas/${savedId}/episode`,{method:'POST',body:JSON.stringify({episode})});if(mode==='new'||selectedTheme!==(Number(initial.color_theme)||0))await api(`/dramas/${savedId}/theme`,{method:'POST',body:JSON.stringify({color_theme:selectedTheme})});if(hasUpload){const data=await posterFileData(file);await api(`/dramas/${savedId}/poster-upload`,{method:'POST',body:JSON.stringify({content_type:file.type,filename:file.name,data})})}if(selectedTmdbPoster)await api(`/dramas/${savedId}/tmdb-poster`,{method:'POST',body:JSON.stringify({poster_path:selectedTmdbPoster})});showToast(mode==='new'?'Show added':'Show updated');goPath(returnHash)}catch(err){showToast(err.message)}};
}
async function validationPage(){
  app.classList.remove('detail-view');
  const findings=await api('/validation');
  const list=findings.length?`<div class="validation-list">${findings.map(item=>`<article class="panel validation-item"><div class="validation-item-head"><a href="/${item.slug||item.drama_id}/tracking">${esc(item.title)}</a><span>${item.episode===null?'No episode':`EP ${item.episode}`}</span></div><div class="validation-text">${esc(item.text)}</div><div class="validation-current">Current category: ${symbol(item.emoji)}</div><div class="validation-suggestions"><b>Check for:</b>${item.suggestions.map(suggestion=>`<span>${symbol(suggestion.emoji)} ${esc(suggestion.label)}</span>`).join('')}</div><div class="validation-actions"><button class="outline-btn validation-edit" type="button" data-validation-edit="${item.id}">Edit moment</button><button class="btn validation-reviewed" type="button" data-validation-reviewed="${item.id}">Reviewed · don’t flag again</button></div></article>`).join('')}</div>`:'<div class="panel validation-empty"><strong>No new category issues found.</strong><span>Reviewed moments stay cleared from future checks.</span></div>';
  app.innerHTML=mainTabs('management')+managementTabs('validate')+`<section class="validation-head"><div class="eyebrow">JOURNAL TOOLS</div><h1>Category validation</h1><p>Review likely emoji mismatches across all your shows. Mark a moment reviewed when its category is correct for your notes; it will not be raised again.</p><div class="validation-rule-note">Checks look for kisses, character deaths, kabedon, fights, weddings, crying, romantic chemistry, and plot twists.</div></section><div class="section-label">${findings.length} ${findings.length===1?'MOMENT':'MOMENTS'} TO REVIEW</div>${list}`;
  document.querySelectorAll('[data-validation-edit]').forEach(button=>button.onclick=()=>{const item=findings.find(moment=>moment.id===Number(button.dataset.validationEdit));if(item)editMoment(item.drama_id,item,item.episode??0,Boolean(item.rewatch_added))});
  document.querySelectorAll('[data-validation-reviewed]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await api(`/validation/${button.dataset.validationReviewed}/reviewed`,{method:'POST',body:'{}'});showToast('Marked reviewed');validationPage()}catch(error){button.disabled=false;showToast(error.message)}});
}
async function home(){
  app.classList.remove('detail-view');
  const dramas=await api('/dramas');
  const watching=dramas.filter(d=>d.show_score==null&&!d.dropped), droppedAll=dramas.filter(d=>d.show_score==null&&d.dropped), completedAll=dramas.filter(d=>d.show_score!=null);
  const completed=[...completedAll].sort(byRecentFinish).slice(0,6), dropped=[...droppedAll].sort(byRecentDrop).slice(0,3);
  const hero=`<section class="hero"><div><div class="eyebrow">YOUR WATCHLIST</div><h1>Stories worth staying up for.</h1><p>A little space to remember every twist, turn, and feeling.</p></div><button id="add-drama" class="btn"><span class="plus">＋</span>Add a drama</button></section>`;
  const statline=`<div class="statline"><span><strong>${watching.length}</strong> currently watching</span><span class="divider"></span><span><strong>${completedAll.length}</strong> completed</span><span class="divider"></span><span><strong>${droppedAll.length}</strong> dropped</span><span class="divider"></span><span><strong>${dramas.reduce((n,d)=>n+d.moment_count,0)}</strong> moments</span></div>`;
  const shows=`<div class="section-label">CURRENTLY WATCHING</div><section class="drama-grid">${watching.length?watching.map((d,i)=>dramaCard(d,i,false)).join(''):`<div class="empty-home">No shows currently in progress. Add one to your watchlist. ✳</div>`}<button class="add-card" id="add-card"><span class="add-circle">＋</span><strong>Add another drama</strong><span>Start a new watch journal</span></button></section>${completed.length?`<div class="section-label completed-label">COMPLETED</div><section class="drama-grid">${completed.map((d,i)=>dramaCard(d,i,true)).join('')}</section>${completedAll.length>completed.length?`<a class="show-all-link" href="#library/completed">See all ${completedAll.length} completed shows →</a>`:''}`:''}${dropped.length?`<div class="section-label dropped-label">DROPPED</div><section class="drama-grid">${dropped.map((d,i)=>dramaCard(d,i,false)).join('')}</section>${droppedAll.length>dropped.length?`<a class="show-all-link" href="#library/dropped">See all ${droppedAll.length} dropped shows →</a>`:''}`:''}`;
  app.innerHTML=hero+mainTabs('shows')+statline+shows;
  document.querySelector('#add-drama')?.addEventListener('click',modal);document.querySelector('#add-card')?.addEventListener('click',modal);
  bindDramaCards(dramas);
}
async function actorManagerPage(){
  app.classList.remove('detail-view');
  const [actors,dramas]=await Promise.all([api('/actors'),api('/dramas')]);
  const showsByActor=new Map();for(const drama of dramas)for(const member of drama.cast||[]){if(!member.actor_id)continue;const entries=showsByActor.get(Number(member.actor_id))||[];if(!entries.some(show=>show.id===drama.id))entries.push({id:drama.id,title:drama.title});showsByActor.set(Number(member.actor_id),entries)}for(const actor of actors)if(!Array.isArray(actor.shows))actor.shows=showsByActor.get(Number(actor.id))||[];
  app.innerHTML=mainTabs('management')+managementTabs('actors')+`<section class="actor-manager-head"><div class="eyebrow">CAST DIRECTORY</div><h1>Actor management</h1></section><section class="panel actor-add-panel"><h2>Add actor</h2><form id="actor-add-form" class="actor-fields">${actorFields({})}<div class="actor-field-actions"><button class="btn" type="submit">Add actor</button></div></form></section>${actors.length?`<section class="panel actor-directory-panel"><div class="actor-directory-row actor-directory-header"><span>ACTOR</span><span>ENGLISH NAME</span><span>NICKNAME</span><span>ALT NAME(S)</span><span>GENDER</span><span></span></div><div class="actor-directory">${actors.map(actor=>`<div class="actor-directory-row"><a class="annual-count actor-show-count" href="#actor/${actor.id}" aria-label="Open ${esc(actor.name)} actor page"><span class="count-overlay">${actor.shows.map(show=>esc(show.title)).join('<br>')}</span>${esc(actor.name)}</a><span>${esc(actor.english_name||'—')}</span><span>${esc(actor.nickname||'—')}</span><span>${esc(actor.alt_names||'—')}</span><span class="actor-gender-label">${actor.gender==='male'?'M':actor.gender==='female'?'F':'—'}</span><button class="edit-btn" type="button" data-edit-actor="${actor.id}">Edit</button></div>`).join('')}</div></section>`:'<div class="panel empty">No actors have been added yet.</div>'}`;
  document.querySelector('#actor-add-form').onsubmit=async e=>{e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));try{await api('/actors',{method:'POST',body:JSON.stringify(fields)});showToast('Actor added');actorManagerPage()}catch(error){showToast(error.message)}};
  document.querySelectorAll('[data-edit-actor]').forEach(button=>button.onclick=()=>{const actor=actors.find(item=>Number(item.id)===Number(button.dataset.editActor));if(actor)editActor(actor)});
}
async function actorPage(id){
  app.classList.remove('detail-view');
  const [actors,dramas]=await Promise.all([api('/actors'),api('/dramas')]);
  const actor=actors.find(item=>Number(item.id)===Number(id));
  if(!actor){app.innerHTML=`<div class="empty-home">Actor not found. <a href="#home/management/actors">Return to Actor Management</a></div>`;return}
  const shows=dramas.map(drama=>{const member=(drama.cast||[]).find(person=>person.actor_id?Number(person.actor_id)===Number(actor.id):String(person.name||'').toLocaleLowerCase()===String(actor.name).toLocaleLowerCase());return member?{...drama,role_type:member.role_type||'main',characters:member.characters||[]}:null}).filter(Boolean);
  const genderLabel=actor.gender==='male'?'Male':actor.gender==='female'?'Female':'',genderSymbol=actor.gender==='male'?'♂':actor.gender==='female'?'♀':'';
  const roleGroups=[['main','Main'],['support','Support'],['guest','Guest']].map(([role,label])=>{const groupShows=shows.filter(show=>show.role_type===role).sort((a,b)=>(b.show_score??-Infinity)-(a.show_score??-Infinity)||a.title.localeCompare(b.title));return groupShows.length?`<section class="actor-role-group"><h2>${label} <span>&middot; ${groupShows.length}</span></h2><div class="actor-show-grid">${groupShows.map(show=>{const poster=show.poster_file||show.poster_url,status=show.show_score!=null?`Rated ${formatShowScore(show.show_score)} / 10`:show.dropped?'Dropped':`Episode ${show.episode??0}${show.episode_count?` / ${show.episode_count}`:''}`;return `<a class="actor-show-card" href="${showPath(show,'summary')}"><div class="actor-show-poster">${poster?`<img src="${esc(poster)}" alt="Poster for ${esc(show.title)}" loading="lazy">`:`<div class="actor-show-poster-placeholder"><span>&#10022;</span><strong>${esc(show.title)}</strong></div>`}</div><div class="actor-show-card-info"><strong>${esc(show.title)}</strong>${show.release_year?`<span>${esc(show.release_year)}</span>`:''}${show.characters.length?`<span class="actor-show-characters">${show.characters.map(esc).join(', ')}</span>`:''}<span>${status}</span></div></a>`}).join('')}</div></section>`:''}).join('');
  app.innerHTML=mainTabs('management')+managementTabs('actors')+`<a class="back-link" href="#home/management/actors">&larr; &nbsp;Back to Actor Management</a><section class="actor-page-head"><div class="eyebrow">ACTOR</div>${actor.english_name?`<div class="actor-english-name">${esc(actor.english_name)}</div>`:''}<h1>${esc(actor.name)} ${genderSymbol?`<span class="actor-gender-symbol" aria-label="${genderLabel}">${genderSymbol}</span>`:''}</h1>${actor.nickname?`<p class="actor-alias"><b>Nickname</b> ${esc(actor.nickname)}</p>`:''}${actor.alt_names?`<p class="actor-alias"><b>Alt name(s)</b> ${esc(actor.alt_names)}</p>`:''}</section>${shows.length?roleGroups:'<div class="panel empty">This actor is not linked to any show casts yet.</div>'}`;
}
function actorFields(actor){
  const fields=[['last_name','Last name',100],['first_name','First name',100],['english_name','English name',120],['nickname','Nickname',120],['alt_names','Alt name(s)',120]];
  return fields.map(([key,label,max])=>`<label class="actor-field"><span class="field-label">${label}</span><input class="text-input" name="${key}" maxlength="${max}" value="${esc(actor[key]||'')}"></label>`).join('')+`<label class="actor-field"><span class="field-label">Gender</span><select class="text-input" name="gender"><option value="" ${actor.gender?'':'selected'}>Unknown</option><option value="male" ${actor.gender==='male'?'selected':''}>M</option><option value="female" ${actor.gender==='female'?'selected':''}>F</option></select></label>`;
}
function editActor(actor){
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-backdrop" id="actor-edit-modal"><form class="modal" id="actor-edit-form"><h2>Edit actor</h2><div class="actor-fields">${actorFields(actor)}</div><div class="modal-actions"><button type="button" class="quiet-btn" id="actor-edit-cancel">Cancel</button><button class="btn" type="submit">Save actor</button></div></form></div>`);
  const backdrop=document.querySelector('#actor-edit-modal');document.querySelector('#actor-edit-cancel').onclick=()=>backdrop.remove();backdrop.onclick=e=>{if(e.target===backdrop)backdrop.remove()};
  document.querySelector('#actor-edit-form').onsubmit=async e=>{e.preventDefault();const form=new FormData(e.currentTarget),fields=Object.fromEntries(form.entries());try{await api('/actors',{method:'PUT',body:JSON.stringify({actors:[{id:actor.id,...fields}]})});backdrop.remove();showToast('Actor updated');actorManagerPage()}catch(error){showToast(error.message)}};
}
function genresOf(d){
  const parts=String(d.genre||'').split(/[,，、;；]/).map(s=>s.trim()).filter(Boolean);
  return parts.length?[...new Set(parts)]:['Uncategorized'];
}
function yearOf(d){
  const raw=d.show_score!=null?(d.watch_end_date||d.completed_at):(d.dropped?(d.dropped_at||d.watch_end_date||d.updated_at):'');
  return raw?String(raw).slice(0,4):'';
}
function finishKey(d){
  return String(d.watch_end_date||d.completed_at||d.updated_at||'').slice(0,10);
}
function byFinish(a,b){
  return finishKey(a).localeCompare(finishKey(b))||String(a.completed_at||'').localeCompare(String(b.completed_at||''))||a.id-b.id;
}
function dropKey(d){
  return String(d.dropped_at||d.watch_end_date||d.updated_at||'').slice(0,10);
}
const byRecentFinish=(a,b)=>finishKey(b).localeCompare(finishKey(a))||b.id-a.id;
const byRecentDrop=(a,b)=>dropKey(b).localeCompare(dropKey(a))||b.id-a.id;
function actorNames(d,scope='all'){
  const source=Array.isArray(d.cast)&&d.cast.length?d.cast:[1,2,3,4].map(n=>({name:d[`cast_${n}`],gender:d[`cast_${n}_gender`],in_journal:true})).filter(c=>c.name);
  const seen=new Set(),names=[];
  for(const person of source){
    if(scope==='journal'&&!person.in_journal)continue;
    const gender=String(person.gender||person.actor_gender||'').trim().toLowerCase();
    for(const raw of String(person.name||'').split(/[,，、;；]/)){
      const name=raw.trim();if(!name)continue;const key=person.actor_id?`actor:${person.actor_id}`:name.toLocaleLowerCase();if(seen.has(key))continue;seen.add(key);names.push({name,gender,english_name:String(person.english_name||'').trim(),actor_id:person.actor_id||null,role_type:['main','support','guest'].includes(person.role_type)?person.role_type:'main'});
    }
  }
  return names;
}
function rankedCast(dramas,scope='all'){
  const maleCounts=new Map(),femaleCounts=new Map();
  for(const d of dramas) for(const person of actorNames(d,scope)){
    const counts=person.gender==='female'?femaleCounts:person.gender==='male'?maleCounts:null;
    if(!counts)continue;
    const key=person.actor_id?`actor:${person.actor_id}`:person.name.toLocaleLowerCase(),entry=counts.get(key)||{name:person.name,english_name:person.english_name,count:0,main_roles:0,support_roles:0,guest_roles:0,shows:[]};entry.count++;entry[`${person.role_type}_roles`]++;entry.shows.push(d.title);counts.set(key,entry);
  }
  const rank=counts=>{
    const sortRank=(a,b)=>b.count-a.count||b.main_roles-a.main_roles||b.support_roles-a.support_roles||b.guest_roles-a.guest_roles||a.name.localeCompare(b.name);
    const sorted=[...counts.values()].sort(sortRank),top=sorted.slice(0,5),cutoff=top.length===5?top[4]:null;
    return {top,extra:cutoff===null?[]:sorted.slice(5).filter(actor=>actor.count===cutoff.count&&actor.main_roles===cutoff.main_roles&&actor.support_roles===cutoff.support_roles&&actor.guest_roles===cutoff.guest_roles)};
  };
  const actors=rank(maleCounts),actresses=rank(femaleCounts);
  return {actors:actors.top,actresses:actresses.top,extraActors:actors.extra,extraActresses:actresses.extra};
}
function castRankRows(actors,extra=[],showTies=false){
  if(!actors.length&&!extra.length)return '';
  const label=actor=>`${esc(actor.name)}${actor.english_name?` (${esc(actor.english_name)})`:''}`;
  const rows=actors.map((actor,i)=>`<div class="annual-row"><span>${i+1}. ${label(actor)}</span><strong class="annual-count"><span class="count-overlay">${actor.shows.map(title=>esc(title)).join('<br>')}</span>${actor.count}</strong></div>`);
  if(showTies)extra.forEach(actor=>rows.push(`<div class="annual-row"><span>5. ${label(actor)}</span><strong class="annual-count"><span class="count-overlay">${actor.shows.map(title=>esc(title)).join('<br>')}</span>${actor.count}</strong></div>`));
  else if(extra.length)rows.push(`<div class="annual-row annual-extra"><span>More people who could make the list</span><strong class="annual-count"><span class="count-overlay">${extra.map(label).join('<br>')}</span>+${extra.length}</strong></div>`);
  return `<div class="annual-rows">${rows.join('')}</div>`;
}
function statPanel(title,body,index,extra=''){
  const t=themes[index%themes.length];
  return `<section class="panel annual-panel ${extra}" style="--accent:${t.accent};--theme-soft:${t.soft};--theme-ink:${t.ink}"><div class="card-accent"></div><h2>${esc(title)}</h2>${body}</section>`;
}
function showCount(shows,value=shows.length){
  return shows.length?`<strong class="annual-count"><span class="count-overlay">${shows.map(d=>esc(d.title)).join('<br>')}</span>${value}</strong>`:`<strong>${value}</strong>`;
}
async function overall(){
  app.classList.remove('detail-view');
  const [dramas,journals]=await Promise.all([api('/dramas'),api('/journals')]);
  const completed=dramas.filter(d=>d.show_score!=null),dropped=dramas.filter(d=>d.show_score==null&&d.dropped);
  const rankedCompleted=completed.filter(d=>!d.rewatch_of);
  const nonCdramas=completed.filter(d=>genresOf(d).includes('Non-CDrama')),cdramas=completed.filter(d=>!genresOf(d).includes('Non-CDrama'));
  const rewatchShows=completed.filter(d=>d.rewatch),rewatchCount=rewatchShows.length,groupShows=completed.filter(d=>d.group_watch),groupWatchCount=groupShows.length;
  const genreShows=new Map(),yearShows=new Map();
  for(const d of completed) for(const genre of genresOf(d)){const list=genreShows.get(genre)||[];list.push(d);genreShows.set(genre,list);}
  for(const d of completed){const year=yearOf(d)||'Undated';const list=yearShows.get(year)||[];list.push(d);yearShows.set(year,list);}
  const genreRows=[...genreShows.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
  const yearRows=[...yearShows.entries()].sort((a,b)=>a[0]==='Undated'?1:b[0]==='Undated'?-1:String(b[0]).localeCompare(String(a[0])));
  const photos=completed.flatMap(d=>(d.cast||[]).filter(c=>c.in_journal));
  const bigPhotos=photos.filter(c=>c.photo_size==='big').length,smallPhotos=photos.filter(c=>c.photo_size==='small').length;
  const {actors,actresses,extraActors,extraActresses}=rankedCast(rankedCompleted);
  const topRated=rankedCompleted.filter(d=>Number(d.show_score)>=9).sort((a,b)=>Number(b.show_score)-Number(a.show_score)||byFinish(a,b));
  const bestByGenre=new Map();
  for(const d of rankedCompleted){
    if(genresOf(d).includes('Non-CDrama'))continue;
    const score=Number(d.show_score);
    for(const genre of genresOf(d)){
      const current=bestByGenre.get(genre);
      if(!current||score>current.score)bestByGenre.set(genre,{score,shows:[d]});
      else if(score===current.score)current.shows.push(d);
    }
  }
  const genreBest=[...bestByGenre.entries()].map(([genre,entry])=>({genre,score:entry.score,shows:entry.shows.sort(byFinish)})).sort((a,b)=>b.score-a.score||a.genre.localeCompare(b.genre));
  const showLine=(d,extra='')=>`<div class="annual-show"><a href="${showPath(d,'summary')}">${esc(d.title)}</a><span>${formatShowScore(d.show_score)}${extra?` · ${extra}`:''}</span></div>`;
  const stat=(value,label,index,shows=[])=>{const t=themes[index%themes.length];return `<div class="annual-stat" style="--accent:${t.accent};--theme-soft:${t.soft};--theme-ink:${t.ink}"><div class="card-accent"></div>${showCount(shows,value)}<span>${label}</span></div>`;};
  const journalRows=journals.map(j=>`<div class="annual-row"><span>${journalChip(j)}</span>${showCount(completed.filter(d=>d.journal_id===j.id))}</div>`).join('')+`<div class="annual-row"><span>None</span>${showCount(completed.filter(d=>d.journal_id==null))}</div>`;
  app.innerHTML=mainTabs('summary')+summaryTabs('overall')+`<section class="annual-head"><div><div class="eyebrow">YOUR COMPLETE WATCHLIST</div><h1>Overall summary</h1><p>Shows finished or dropped across all years.</p></div></section><div class="annual-stats overall-stats">${stat(completed.length,'completed shows',4,completed)}${stat(dropped.length,'dropped shows',5,dropped)}${stat(cdramas.length,'Cdramas',6,cdramas)}${stat(nonCdramas.length,'Non-Cdramas',7,nonCdramas)}${stat(rewatchCount,'rewatched shows',7,rewatchShows)}${stat(groupWatchCount,'group watches',1,groupShows)}</div><div class="annual-grid">${statPanel('Shows by genre',genreRows.length?`<div class="annual-rows">${genreRows.map(([genre,shows])=>`<div class="annual-row"><span>${esc(genre)}</span>${showCount(shows)}</div>`).join('')}</div>`:'<div class="empty">No completed shows yet.</div>',0)}${statPanel('Top 5 actors',castRankRows(actors,extraActors,true)||'<div class="empty">Mark male cast names to see this list.</div>',1)}${statPanel('Top 5 actresses',castRankRows(actresses,extraActresses,true)||'<div class="empty">Mark female cast names to see this list.</div>',2)}${statPanel('Shows by watch year',yearRows.length?`<div class="annual-rows">${yearRows.map(([year,shows])=>`<div class="annual-row"><span>${esc(year)}</span>${showCount(shows)}</div>`).join('')}</div>`:'<div class="empty">No completed shows yet.</div>',4)}${statPanel('Top rated shows by genre',genreBest.length?`<div class="annual-best">${genreBest.map(entry=>`<div class="annual-best-genre"><div class="annual-best-head"><b>${esc(entry.genre)}</b><span>${entry.score.toFixed(1)}</span></div>${entry.shows.map(d=>`<div class="annual-show"><a href="${showPath(d,'summary')}">${esc(d.title)}</a></div>`).join('')}</div>`).join('')}</div>`:'<div class="empty">Rate a show to see the best in each genre.</div>',3)}${statPanel('Journal photos',`<div class="annual-rows"><div class="annual-row"><span>Total photos</span><strong>${photos.length}</strong></div><div class="annual-row"><span>Big photos</span><strong>${bigPhotos}</strong></div><div class="annual-row"><span>Small photos</span><strong>${smallPhotos}</strong></div></div>`,7)}${statPanel('Top rated shows · 9+',topRated.length?`<div class="annual-shows">${topRated.map(d=>showLine(d,`ended ${esc(finishKey(d))}`)).join('')}</div>`:'<div class="empty">No shows rated 9 or higher.</div>',6,'annual-wide')}${statPanel('Completed shows by journal',`<div class="annual-rows">${journalRows}</div>`,5)}</div>`;
}
async function annual(year){
  app.classList.remove('detail-view');
  const dramas=await api('/dramas');
  const currentYear=String(new Date().getFullYear());
  const years=new Set([currentYear]);dramas.forEach(d=>{const y=yearOf(d);if(/^\d{4}$/.test(y))years.add(y)});
  const options=[...years].sort().reverse();
  const activeYear=year&&/^\d{4}$/.test(year)?year:currentYear;
  const yearly=dramas.filter(d=>yearOf(d)===activeYear);
  const completed=yearly.filter(d=>d.show_score!=null),dropped=yearly.filter(d=>d.show_score==null&&d.dropped);
  const rankedCompleted=completed.filter(d=>!d.rewatch_of);
  const sameYearCompleted=completed.filter(d=>Number(d.release_year)===Number(activeYear)),sameYearCount=sameYearCompleted.length;
  const rewatchShows=completed.filter(d=>d.rewatch),rewatchCount=rewatchShows.length,groupShows=completed.filter(d=>d.group_watch),groupWatchCount=groupShows.length;
  const genreShows=new Map();
  for(const d of completed) for(const genre of genresOf(d)){const list=genreShows.get(genre)||[];list.push(d);genreShows.set(genre,list);}
  const genreRows=[...genreShows.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
  const {actors,actresses,extraActors,extraActresses}=rankedCast(rankedCompleted);
  const topRated=rankedCompleted.filter(d=>Number(d.show_score)>=9&&Number(d.release_year)===Number(activeYear)).sort((a,b)=>Number(b.show_score)-Number(a.show_score)||byFinish(a,b));
  const bestByGenre=new Map();
  for(const d of rankedCompleted.filter(d=>Number(d.release_year)===Number(activeYear))){
    if(genresOf(d).includes('Non-CDrama'))continue;
    const score=Number(d.show_score);
    for(const genre of genresOf(d)){
      const current=bestByGenre.get(genre);
      if(!current||score>current.score)bestByGenre.set(genre,{score,shows:[d]});
      else if(score===current.score)current.shows.push(d);
    }
  }
  const genreBest=[...bestByGenre.entries()].map(([genre,entry])=>({genre,score:entry.score,shows:entry.shows.sort(byFinish)})).sort((a,b)=>b.score-a.score||a.genre.localeCompare(b.genre));
  const showLine=(d,extra='')=>`<div class="annual-show"><a href="${showPath(d,'summary')}">${esc(d.title)}</a><span>${formatShowScore(d.show_score)}${extra?` · ${extra}`:''}</span></div>`;
  const stat=(value,label,index,shows=[])=>{const t=themes[index%themes.length];return `<div class="annual-stat" style="--accent:${t.accent};--theme-soft:${t.soft};--theme-ink:${t.ink}"><div class="card-accent"></div>${showCount(shows,value)}<span>${label}</span></div>`;};
  app.innerHTML=mainTabs('summary')+summaryTabs('annual')+`<section class="annual-head"><div><div class="eyebrow">YOUR YEAR IN DRAMA</div><h1>Annual summary</h1><p>Shows finished or dropped in ${activeYear}.</p></div><label class="annual-year-label">YEAR <select id="annual-year" class="annual-year-select">${options.map(y=>`<option value="${y}" ${y===activeYear?'selected':''}>${y}</option>`).join('')}</select></label></section><div class="annual-stats">${stat(completed.length,'completed shows',4,completed)}${stat(sameYearCount,`from ${activeYear}`,6,sameYearCompleted)}${stat(dropped.length,'dropped shows',5,dropped)}${stat(rewatchCount,'rewatched shows',7,rewatchShows)}${stat(groupWatchCount,'group watches',1,groupShows)}</div><div class="annual-grid">${statPanel('Shows by genre',genreRows.length?`<div class="annual-rows">${genreRows.map(([genre,shows])=>`<div class="annual-row"><span>${esc(genre)}</span>${showCount(shows)}</div>`).join('')}</div>`:'<div class="empty">No completed shows this year.</div>',0)}${statPanel('Top 5 actors',castRankRows(actors,extraActors,true)||'<div class="empty">Mark male cast names to see this list.</div>',1)}${statPanel('Top 5 actresses',castRankRows(actresses,extraActresses,true)||'<div class="empty">Mark female cast names to see this list.</div>',2)}${statPanel(`Top rated ${activeYear} shows by genre`,genreBest.length?`<div class="annual-best">${genreBest.map(entry=>`<div class="annual-best-genre"><div class="annual-best-head"><b>${esc(entry.genre)}</b><span>${entry.score.toFixed(1)}</span></div>${entry.shows.map(d=>`<div class="annual-show"><a href="${showPath(d,'summary')}">${esc(d.title)}</a></div>`).join('')}</div>`).join('')}</div>`:`<div class="empty">Rate a ${activeYear} show to see the best in each genre.</div>`,3)}${statPanel(`Top rated ${activeYear} shows · 9+`,topRated.length?`<div class="annual-shows">${topRated.map(d=>showLine(d,`ended ${esc(finishKey(d))}`)).join('')}</div>`:`<div class="empty">No ${activeYear} shows rated 9 or higher.</div>`,4,'annual-wide')}</div>`;
  document.querySelector('#annual-year').onchange=e=>{location.hash=e.target.value===currentYear?'#home/summary/annual':`#home/summary/annual/${e.target.value}`};
}
async function journalStats(id){
  app.classList.remove('detail-view');
  const [journals,dramas]=await Promise.all([api('/journals'),api('/dramas')]);
  if(!journals.length){app.innerHTML=mainTabs('summary')+summaryTabs('journal')+`<div class="empty-home">Add a journal from Edit show to see its stats.</div>`;return}
  const noneMode=String(id)==='none';
  const active=noneMode?{id:'none',label:'None'}:journals.find(j=>String(j.id)===String(id))||journals[0];
  const selected=noneMode?dramas.filter(d=>d.journal_id==null):dramas.filter(d=>d.journal_id===active.id);
  const completed=selected.filter(d=>d.show_score!=null);
  const nonCdramas=completed.filter(d=>genresOf(d).includes('Non-CDrama')),cdramas=completed.filter(d=>!genresOf(d).includes('Non-CDrama'));
  const rankedCompleted=completed.filter(d=>!d.rewatch_of);
  const rewatchShows=completed.filter(d=>d.rewatch),rewatchCount=rewatchShows.length,groupShows=completed.filter(d=>d.group_watch),groupWatchCount=groupShows.length;
  const genreShows=new Map(),yearShows=new Map();
  for(const d of completed) for(const genre of genresOf(d)){const list=genreShows.get(genre)||[];list.push(d);genreShows.set(genre,list);}
  for(const d of completed){
    const year=yearOf(d)||'Undated';const list=yearShows.get(year)||[];list.push(d);yearShows.set(year,list);
  }
  const genreRows=[...genreShows.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
  const yearRows=[...yearShows.entries()].sort((a,b)=>a[0]==='Undated'?1:b[0]==='Undated'?-1:String(b[0]).localeCompare(String(a[0])));
  const photos=completed.flatMap(d=>(d.cast||[]).filter(c=>c.in_journal));
  const bigPhotos=photos.filter(c=>c.photo_size==='big').length,smallPhotos=photos.filter(c=>c.photo_size==='small').length;
  const {actors,actresses,extraActors,extraActresses}=rankedCast(rankedCompleted,'journal');
  const noneWord=noneMode?'without a journal':'in this journal';
  const emptyShows=`No completed shows ${noneWord} yet.`;
  const emptyRated=noneMode?'No shows without a journal rated 9 or higher.':'No shows in this journal rated 9 or higher.';
  const emptyAdd=noneMode?'Choose None in Edit show to remove a show from a journal.':'Choose this journal in Edit show to add a show here.';
  const activeChip=noneMode?'<span class="journal-chip" title="No journal">None</span>':journalChip(active);
  const journalSelectOptions=`<option value="none" ${noneMode?'selected':''}>None</option>${journals.map(j=>`<option value="${j.id}" ${!noneMode&&j.id===active.id?'selected':''}>${esc(j.label)}</option>`).join('')}`;
  const topRated=rankedCompleted.filter(d=>Number(d.show_score)>=9).sort((a,b)=>Number(b.show_score)-Number(a.show_score)||byFinish(a,b));
  const showLine=d=>`<div class="annual-show"><a href="${showPath(d,'summary')}">${esc(d.title)}</a><span>${d.show_score!=null?`${formatShowScore(d.show_score)} / 10`:d.dropped?'Dropped':`EP ${d.episode}/${d.episode_count??'?'}`}${d.journal_space?` · ${esc(d.journal_space)}`:''}</span></div>`;
  const stat=(value,label,index,shows=[])=>{const t=themes[index%themes.length];return `<div class="annual-stat" style="--accent:${t.accent};--theme-soft:${t.soft};--theme-ink:${t.ink}"><div class="card-accent"></div>${showCount(shows,value)}<span>${label}</span></div>`;};
  app.innerHTML=mainTabs('summary')+summaryTabs('journal')+`<section class="annual-head"><div><div class="eyebrow">YOUR PHYSICAL JOURNALS</div><h1>${esc(active.label)}</h1><p>${showCount(completed)} ${completed.length===1?'completed show':'completed shows'} ${noneMode?'without a journal':'in this journal'}.</p></div><label class="annual-year-label">JOURNAL ${activeChip}<select id="journal-select" class="annual-year-select">${journalSelectOptions}</select></label></section><div class="annual-stats">${stat(completed.length,'completed shows',4,completed)}${stat(cdramas.length,'Cdramas',6,cdramas)}${stat(nonCdramas.length,'Non-Cdramas',5,nonCdramas)}${stat(rewatchCount,'rewatched shows',7,rewatchShows)}${stat(groupWatchCount,'group watches',1,groupShows)}</div><div class="annual-grid">${statPanel('Journal photos',`<div class="annual-rows"><div class="annual-row"><span>Total photos</span><strong>${photos.length}</strong></div><div class="annual-row"><span>Big photos</span><strong>${bigPhotos}</strong></div><div class="annual-row"><span>Small photos</span><strong>${smallPhotos}</strong></div></div>`,7)}${statPanel('Shows by genre',genreRows.length?`<div class="annual-rows">${genreRows.map(([genre,shows])=>`<div class="annual-row"><span>${esc(genre)}</span>${showCount(shows)}</div>`).join('')}</div>`:`<div class="empty">${emptyShows}</div>`,0)}${statPanel('Top 5 actors',castRankRows(actors,extraActors)||`<div class="empty">Mark male cast names ${noneWord} to see this list.</div>`,1)}${statPanel('Top 5 actresses',castRankRows(actresses,extraActresses)||`<div class="empty">Mark female cast names ${noneWord} to see this list.</div>`,2)}${statPanel('Shows by watch year',yearRows.length?`<div class="annual-rows">${yearRows.map(([year,shows])=>`<div class="annual-row"><span>${esc(year)}</span>${showCount(shows)}</div>`).join('')}</div>`:`<div class="empty">${emptyShows}</div>`,4)}${statPanel('Top rated shows · 9+',topRated.length?`<div class="annual-shows">${topRated.map(showLine).join('')}</div>`:`<div class="empty">${emptyRated}</div>`,6,'annual-wide')}${statPanel(noneMode?'Shows without a journal':'Shows in this journal',selected.length?`<div class="annual-shows">${selected.slice().sort(byRecentFinish).map(showLine).join('')}</div>`:`<div class="empty">${emptyAdd}</div>`,3,'annual-wide')}</div>`;
  document.querySelector('#journal-select').onchange=e=>{location.hash=`#home/summary/journal/${e.target.value}`};
}
async function library(kind){
  app.classList.remove('detail-view');
  const dramas=await api('/dramas'),dropped=kind==='dropped';
  const list=dramas.filter(d=>dropped?d.show_score==null&&d.dropped:d.show_score!=null).sort(dropped?byRecentDrop:byRecentFinish);
  const title=dropped?'All dropped shows':'All completed shows';
  app.innerHTML=mainTabs('shows')+`<a class="back-link" href="#home/shows">← &nbsp;Back to shows</a><section class="library-head"><div class="eyebrow">YOUR WATCHLIST</div><h1>${title}</h1><p>${list.length} ${dropped?'dropped':'completed'} ${list.length===1?'show':'shows'}, most recent first.</p></section>${list.length?`<section class="drama-grid">${list.map((d,i)=>dramaCard(d,i,!dropped)).join('')}</section>`:'<div class="empty-home">Nothing here yet.</div>'}`;
  bindDramaCards(dramas);
}
function entries(items,type){if(!items.length)return '<div class="empty">Nothing here yet. Add your first one above.</div>';return `<div class="list">${items.map(x=>`<div class="list-item"><span>${type==='plot_points'?`<strong class="plot-episode">EP ${x.episode}</strong> · `:''}${esc(type==='characters'?x.name:x.text)}</span><span class="entry-actions">${type==='characters'?`<button class="edit-btn" type="button" data-edit-character="${x.id}" data-name="${esc(x.name)}">Edit</button>`:''}<button class="delete-btn" title="Delete" data-del="${type}" data-item="${x.id}">×</button></span></div>`).join('')}</div>`}
function characterList(items){
  if(!items.length)return '<div class="empty">Add your first character above.</div>';
  return `<div class="character-table"><div class="character-row character-header"><span>SHORT</span><span>NAME</span><span>NOTES</span><span></span></div>${items.map((c,i)=>`<div class="character-row"><span class="character-short">${esc(c.short_form)}</span><strong class="character-name-cell"><span>${esc(c.name)}</span>${c.cast_members?.length?`<small>${c.cast_members.map(member=>`${esc(member.name)}${member.english_name?` (${esc(member.english_name)})`:''}`).join(', ')}</small>`:''}</strong><span class="character-notes">${esc(c.notes)}</span><span class="character-actions"><button class="move-char" type="button" data-move-character="${c.id}" data-direction="up" aria-label="Move ${esc(c.name)} up" ${i===0?'disabled':''}>↑</button><button class="move-char" type="button" data-move-character="${c.id}" data-direction="down" aria-label="Move ${esc(c.name)} down" ${i===items.length-1?'disabled':''}>↓</button><button class="edit-btn" type="button" data-edit-character="${c.id}" aria-label="Edit ${esc(c.name)}">Edit</button><button class="delete-btn" type="button" title="Delete character" data-del="characters" data-item="${c.id}">×</button></span></div>`).join('')}</div>`;
}
function characterCastChoices(cast=[],selectedIds=[]){return `<details class="character-cast-picker"><summary>Played by · optional, select all that apply</summary><div class="character-cast-options">${cast.length?cast.map(member=>`<label><input type="checkbox" name="cast_member_ids" value="${member.id}" ${selectedIds.includes(Number(member.id))?'checked':''}>${esc(member.name)}</label>`).join(''):'<span>No cast members added to this show yet.</span>'}</div></details>`}
function editCharacter(dramaId,character,cast=[]){
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-backdrop" id="character-edit-modal"><form class="modal" id="character-edit-form"><h2>Edit character</h2><label class="field-label" for="character-short">SHORT FORM · UP TO 4 CHARACTERS</label><input class="text-input" id="character-short" name="short_form" maxlength="4" value="${esc(character.short_form)}"><label class="field-label" for="character-name">NAME</label><input class="text-input" id="character-name" name="name" maxlength="100" value="${esc(character.name)}" required><label class="field-label" for="character-notes">NOTES</label><input class="text-input" id="character-notes" name="notes" maxlength="500" value="${esc(character.notes)}">${characterCastChoices(cast,character.cast_member_ids||[])}<div class="modal-actions"><button type="button" class="quiet-btn" id="character-edit-cancel">Cancel</button><button class="btn" type="submit">Save character</button></div></form></div>`);
  const backdrop=document.querySelector('#character-edit-modal');document.querySelector('#character-edit-cancel').onclick=()=>backdrop.remove();backdrop.onclick=e=>{if(e.target===backdrop)backdrop.remove()};document.querySelector('#character-edit-form').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget),payload=Object.fromEntries(fd);payload.cast_member_ids=fd.getAll('cast_member_ids').map(Number);try{await api(`/dramas/${dramaId}/characters/${character.id}`,{method:'PUT',body:JSON.stringify(payload)});backdrop.remove();showToast('Character updated');render()}catch(err){showToast(err.message)}};
}
function editMoment(dramaId,moment,currentEpisode,isRewatch){
  let emoji=moment.emoji, rating=Number(moment.rating)||0;
  const initialEpisode=moment.episode===null?currentEpisode:moment.episode;
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-backdrop" id="moment-edit-modal"><form class="modal moment-edit-modal" id="moment-edit-form"><h2>Edit moment</h2><p>Update the episode, symbol, hit value, or note.</p><label class="field-label" for="edit-moment-episode">EPISODE</label><input class="text-input" id="edit-moment-episode" type="number" min="0" value="${moment.episode===null?'':initialEpisode}" ${emoji==='📄'?'disabled':''}><div class="choice-label">PICK A SYMBOL</div><div class="choice-row emoji-row">${emojis.map((e,i)=>`<button class="choice ${e===emoji?'active':''}" type="button" data-edit-emoji="${e}" title="${emojiTips[i]}" aria-label="${emojiTips[i]}">${symbol(e)}</button>`).join('')}</div><div class="choice-label">HOW DID IT HIT? · 0–4</div><div class="choice-row rating-row">${[0,1,2,3,4].map(n=>`<button class="choice rating ${n===rating?'active':''}" type="button" data-edit-rating="${n}">${n}</button>`).join('')}</div><label class="field-label" for="edit-moment-text">NOTE</label><input class="text-input" id="edit-moment-text" maxlength="300" value="${esc(moment.text)}" required>${isRewatch?`<label class="check-row"><input type="checkbox" name="rewatch_added" ${moment.rewatch_added?'checked':''}> New this rewatch</label>`:''}<div class="modal-actions"><button type="button" class="quiet-btn" id="moment-edit-cancel">Cancel</button><button class="btn" type="submit">Save changes</button></div></form></div>`);
  const backdrop=document.querySelector('#moment-edit-modal'),episodeInput=document.querySelector('#edit-moment-episode');
  document.querySelector('#moment-edit-cancel').onclick=()=>backdrop.remove();backdrop.onclick=e=>{if(e.target===backdrop)backdrop.remove()};
  document.querySelectorAll('[data-edit-emoji]').forEach(button=>button.onclick=()=>{emoji=button.dataset.editEmoji;document.querySelectorAll('[data-edit-emoji]').forEach(option=>option.classList.toggle('active',option===button));episodeInput.disabled=emoji==='📄';if(emoji==='📄')episodeInput.value='';else if(!episodeInput.value)episodeInput.value=currentEpisode});
  document.querySelectorAll('[data-edit-rating]').forEach(button=>button.onclick=()=>{rating=Number(button.dataset.editRating);document.querySelectorAll('[data-edit-rating]').forEach(option=>option.classList.toggle('active',option===button))});
  document.querySelector('#moment-edit-form').onsubmit=async e=>{e.preventDefault();const updates={episode:episodeInput.value,emoji,rating,text:document.querySelector('#edit-moment-text').value},mark=document.querySelector('[name="rewatch_added"]');if(mark)updates.rewatch_added=mark.checked;try{await api(`/dramas/${dramaId}/moments/${moment.id}`,{method:'PUT',body:JSON.stringify(updates)});backdrop.remove();showToast('Moment updated');render()}catch(err){showToast(err.message)}};
}
function calendarMarkup(items,progress=[]){
  const monthMap=new Map();
  const addActivity=(item,type)=>{
    if(!item.created_at) return;
    const date=new Date(item.created_at.replace(' ','T')+'Z');
    if(Number.isNaN(date.getTime())) return;
    const y=date.getFullYear(),m=date.getMonth(),day=date.getDate();
    const key=`${y}-${String(m+1).padStart(2,'0')}`;
    if(!monthMap.has(key)) monthMap.set(key,{year:y,month:m,days:new Map()});
    const days=monthMap.get(key).days;
    if(!days.has(day)) days.set(day,{entries:0,progress:0});
    days.get(day)[type]++;
  };
  for(const item of items) addActivity(item,'entries');
  for(const item of progress) addActivity(item,'progress');
  const months=[...monthMap.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
  const activeDayCount=[...monthMap.values()].reduce((n,m)=>n+m.days.size,0);
  if(!months.length) return '<section class="panel activity-calendar"><h2>ACTIVITY CALENDAR</h2><div class="empty">Your active days will appear here once you add journal entries or update progress.</div></section>';
  const monthCards=months.map(([,entry])=>{
    const first=new Date(entry.year,entry.month,1).getDay();
    const count=new Date(entry.year,entry.month+1,0).getDate();
    const cells=Array(first).fill('<span class="calendar-blank" aria-hidden="true"></span>');
    for(let day=1;day<=count;day++){
      const activity=entry.days.get(day)||{entries:0,progress:0},n=activity.entries+activity.progress,intensity=n===0?0:n===1?1:n===2?2:3;
      const detail=[activity.entries?`${activity.entries} ${activity.entries===1?'moment':'moments'}`:'',activity.progress?`${activity.progress} ${activity.progress===1?'progress change':'progress changes'}`:''].filter(Boolean).join(', ');
      const title=`${entry.year}-${String(entry.month+1).padStart(2,'0')}-${String(day).padStart(2,'0')} \u00b7 ${detail||'no activity'}`;
      cells.push(`<span class="calendar-day heat-${intensity}" title="${title}" aria-label="${title}">${day}</span>`);
    }
    return `<div class="month-card"><div class="month-title">${new Date(entry.year,entry.month,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</div><div class="calendar-weekdays">${['S','M','T','W','T','F','S'].map(d=>`<span>${d}</span>`).join('')}</div><div class="calendar-days">${cells.join('')}</div></div>`;
  }).join('');
  return `<section class="panel activity-calendar"><div class="activity-heading"><h2>ACTIVITY CALENDAR</h2><span>${activeDayCount} ${activeDayCount===1?'active day':'active days'} \u00b7 ${months.length} ${months.length===1?'month':'months'}</span></div><div class="activity-months">${monthCards}</div><div class="calendar-legend"><span>Fewer activities</span><i class="heat-1"></i><i class="heat-2"></i><i class="heat-3"></i><span>More activities</span></div></section>`;
}
function prettyDate(value){
  if(!value) return '—';
  const raw=String(value);
  const date=/^\d{4}-\d{2}-\d{2}$/.test(raw)?new Date(`${raw}T12:00:00`):new Date(raw.includes('T')?raw:raw.replace(' ','T')+'Z');
  return Number.isNaN(date.getTime())?'—':date.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
}
function summaryMarkup(d,activityCalendar){
  const ownMoments=(d.moments||[]).filter(m=>!m.inherited);
  const timeline=[...ownMoments,...(d.progress_activity||[])].map(x=>new Date(x.created_at.replace(' ','T')+'Z')).filter(x=>!Number.isNaN(x.getTime()));
  const first=timeline.length?new Date(Math.min(...timeline.map(x=>x.getTime()))):(d.created_at?new Date(d.created_at.replace(' ','T')+'Z'):null);
  const last=timeline.length?new Date(Math.max(...timeline.map(x=>x.getTime()))):null;
  const activeDays=new Set(timeline.map(x=>`${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`)).size;
  const categoryRows=showCategories.map((c,i)=>({...c,value:Number(d[c.key]||0),order:i})).sort((a,b)=>Number(a.key==='angry_rating')-Number(b.key==='angry_rating')||b.value-a.value||a.order-b.order);
  const shareRatings=categoryRows.filter(c=>c.value>0);
  const castNames=Array.isArray(d.cast)&&d.cast.length?d.cast.filter(c=>c.in_summary).map(c=>String(c.name||'').trim()).filter(Boolean):[d.cast_1,d.cast_2,d.cast_3,d.cast_4].map(name=>String(name||'').trim()).filter(Boolean);
  const notes=String(d.notes||'').trim();
  const posterSource=d.poster_file||d.poster_url;
  const usedTypes=emojis;
  const moments=[...d.moments];
  return `<section class="share-card ${posterSource?'has-poster':''}"><h2 class="share-title">${esc(d.title)}</h2><div class="share-poster-column"><div class="poster-frame"><div class="poster-placeholder" aria-hidden="true"><span>✦</span><b>${esc(d.title)}</b><i>✦</i></div>${posterSource?`<img class="share-poster" src="${esc(posterSource)}" alt="Poster for ${esc(d.title)}">`:''}</div>${d.genre?`<div class="share-fact share-genre"><b>Genre</b><span>${esc(d.genre)}</span></div>`:''}</div><div class="share-card-content"><div class="share-card-stats"><div class="share-score"><strong class="share-stat-value">${d.show_score==null?'—':formatShowScore(d.show_score)}</strong><span>RATING</span></div><div class="share-episodes"><strong class="share-stat-value">${d.episode_count??'?'}</strong><span>EPISODES</span></div></div>${castNames.length?`<div class="share-fact share-cast"><b>Cast</b><div class="share-cast-names">${castNames.map(name=>`<span>${esc(name)}</span>`).join('')}</div></div>`:''}</div><div class="share-card-ratings">${shareRatings.length?shareRatings.map(c=>`<div class="share-rating"><span>${c.label}</span><strong>${c.emoji.repeat(c.value)}</strong></div>`).join(''):'<span class="share-no-ratings">No emoji ratings yet</span>'}</div>${notes?`<div class="share-notes">${esc(notes)}</div>`:''}</section><div class="summary-layout"><section class="panel summary-overview"><h2>SHOW SUMMARY</h2><div class="summary-stats"><div><span>SHOW RATING</span><strong>${d.show_score==null?'Not rated':`${formatShowScore(d.show_score)} / 10`}</strong></div><div><span>EPISODES</span><strong>${d.episode} / ${d.episode_count??'?'}</strong></div><div><span>START DATE</span><strong>${prettyDate(d.watch_start_date||d.created_at)}</strong></div><div><span>FIRST ACTIVITY</span><strong>${first?prettyDate(first.toISOString()):'—'}</strong></div><div><span>LAST ACTIVITY</span><strong>${last?prettyDate(last.toISOString()):'—'}</strong></div><div><span>ACTIVE DAYS</span><strong>${activeDays}</strong></div><div><span>END DATE</span><strong>${prettyDate(d.watch_end_date||d.completed_at)}</strong></div></div><div class="summary-category-ratings">${categoryRows.map(c=>`<span class="summary-category-rating" title="${c.label}: ${c.value}/4"><b>${c.label}:</b><span>${c.emoji.repeat(c.value)}</span></span>`).join('')}</div>${activityCalendar}</section><section class="panel summary-moments"><div class="summary-moments-heading"><div><h2>MOMENTS <span>· ${moments.length}</span></h2><p>${d.rewatch_source?`Original moments shown through episode ${d.episode}. `:''}Filter your notes by type.</p></div><div class="summary-type-filters"><span class="summary-filter-caption">TYPE</span><div class="summary-filter-options"><button class="summary-type-choice active" type="button" data-summary-all aria-pressed="true">All</button>${usedTypes.map(e=>`<button class="summary-type-choice" type="button" data-summary-filter="${e}" aria-label="${emojiTips[emojis.indexOf(e)]}" title="${emojiTips[emojis.indexOf(e)]}" aria-pressed="false">${symbol(e)}</button>`).join('')}</div></div></div>${moments.length?`<div class="summary-moment-list">${moments.map(m=>`<article class="moment-item summary-moment" data-summary-type="${m.emoji}" title="${prettyDate(m.created_at)}"><span class="moment-ep">${m.episode===null?'':('EP '+m.episode)}</span><span class="moment-emoji">${symbol(m.emoji)}</span><span class="moment-rating">${m.rating===0?'':m.rating}</span><span class="moment-text">${momentMark(m)}${esc(m.text)}</span></article>`).join('')}</div>`:'<div class="empty">No moments have been saved for this show yet.</div>'}</section></div>`;
}
async function detail(id,requestedView,providedData=null){
  const routeAtStart=location.hash,pathnameAtStart=location.pathname;
  let d=providedData,fromCache=false;
  if(!d){d=readDetailCache(id);fromCache=Boolean(d)}
  if(!d){d=await api(`/dramas/${id}`);writeDetailCache(id,d)}
  else if(providedData){writeDetailCache(id,d)}
  else if(fromCache){const cacheRevision=detailCacheRevision,interactionVersion=detailInteractionVersion;api(`/dramas/${id}`).then(fresh=>{if(cacheRevision!==detailCacheRevision)return;writeDetailCache(id,fresh);const active=document.activeElement,busy=Boolean(document.querySelector('.modal-backdrop'))||['INPUT','TEXTAREA','SELECT'].includes(active?.tagName)||interactionVersion!==detailInteractionVersion;if(location.hash===routeAtStart&&location.pathname===pathnameAtStart&&!busy)detail(id,requestedView,fresh)}).catch(()=>{})}
  const view=requestedView||(d.show_score==null?'tracking':'summary');
  const activityCalendar=view==='summary'?calendarMarkup((d.moments||[]).filter(m=>!m.inherited),d.progress_activity||[]):'',t=themes[d.color_theme%themes.length];
  app.classList.add('detail-view');app.style.setProperty('--drama-accent',t.accent);app.style.setProperty('--drama-soft',t.soft);app.style.setProperty('--drama-ink',t.ink);
  const badges=`${d.rewatch?'<span class="detail-badge" title="Rewatch">↺ REWATCH</span>':''}${d.group_watch?'<span class="detail-badge" title="Group watch">◉ GROUP</span>':''}${d.mini?'<span class="detail-badge" title="Mini series">MINI</span>':''}${journalChip(d.journal)}${d.rewatch_source?`<a class="detail-badge" href="/${d.rewatch_source.slug||d.rewatch_source.id}/summary" title="Open the original show">↗ ORIGINAL</a>`:''}`;
  const header=`<a class="back-link" href="/#home/shows">← &nbsp;Back to my dramas</a><div class="detail-head"><div class="eyebrow">MY WATCH JOURNAL</div><div class="detail-title-row"><div><h1 class="detail-title">${esc(d.title)}</h1><div class="detail-sub">A little place for all the details you want to remember.${d.release_year?` · Released ${d.release_year}`:''}${badges}</div></div>${d.url?`<a class="external-link" href="${esc(d.url)}" target="_blank" rel="noopener">Open drama link ↗</a>`:''}<button class="theme-button" id="edit-detail-show" type="button">Edit show</button><button id="fork-rewatch" class="theme-button" type="button">Fork rewatch</button>${d.show_score==null?`<button id="drop-toggle" class="theme-button" type="button">${d.dropped?'Resume watching':'Drop show'}</button>`:''}</div><nav class="show-tabs"><a href="${showPath(d,'tracking')}" class="${view==='tracking'?'active':''}">Tracking</a><a href="${showPath(d,'summary')}" class="${view==='summary'?'active':''}">Summary</a></nav></div>`;
  const bindEdit=()=>{const button=document.querySelector('#edit-detail-show');if(button)button.onclick=()=>editDrama(id)};
  const bindDropToggle=()=>{const button=document.querySelector('#drop-toggle');if(button)button.onclick=async()=>{const dropping=!d.dropped;if(dropping&&!confirm(`Drop "${d.title}"? It will move to Dropped without a rating.`))return;try{await api(`/dramas/${d.id}`,{method:'PUT',body:JSON.stringify({dropped:dropping})});showToast(dropping?'Show dropped':'Show back to watching');render()}catch(err){showToast(err.message)}}};
  const bindFork=()=>{const button=document.querySelector('#fork-rewatch');if(button)button.onclick=()=>forkRewatch(d.id,d)};
  if(view==='summary'){
    app.innerHTML=header+summaryMarkup(d,activityCalendar);bindEdit();bindDropToggle();bindFork();
    const poster=document.querySelector('.share-poster');if(poster)poster.onerror=()=>poster.hidden=true;
    const selectedTypes=new Set();
    const typeButtons=[...document.querySelectorAll('[data-summary-filter]')];
    const allTypesButton=document.querySelector('[data-summary-all]');
    const updateTypeFilter=()=>{
      typeButtons.forEach(button=>{const active=selectedTypes.has(button.dataset.summaryFilter);button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});
      const showAll=selectedTypes.size===0;allTypesButton.classList.toggle('active',showAll);allTypesButton.setAttribute('aria-pressed',String(showAll));
      document.querySelectorAll('.summary-moment').forEach(item=>item.hidden=!showAll&&!selectedTypes.has(item.dataset.summaryType));
    };
    typeButtons.forEach(button=>button.onclick=()=>{const type=button.dataset.summaryFilter;if(selectedTypes.has(type))selectedTypes.delete(type);else selectedTypes.add(type);updateTypeFilter()});
    allTypesButton.onclick=()=>{selectedTypes.clear();updateTypeFilter()};
    return;
  }
  let selectedEmoji=emojis[0];
  app.innerHTML=header+`<div class="detail-grid"><div class="characters-column"><section class="panel"><h2>CHARACTERS <span>· ${d.characters.length}</span></h2><form class="character-entry-form" id="character-form"><input class="text-input" name="short_form" placeholder="Short" maxlength="4" aria-label="Short form, up to four characters"><input class="text-input" name="name" placeholder="Character name" maxlength="100" required><input class="text-input" name="notes" placeholder="Notes" maxlength="500"><button class="btn small-btn">Add</button>${characterCastChoices(d.cast,[])} </form>${characterList(d.characters)}</section></div><div class="moments-column"><section class="panel episode-panel"><div><div class="episode-label">EPISODE FOR NEW ENTRIES</div><div style="font-size:10px;color:#aaa79f;margin-top:4px">Used for journal entries</div></div><div class="episode-control"><input id="episode" class="text-input" type="number" min="0" max="9999" value="${d.episode}" aria-label="Current episode"><button id="episode-increment" class="btn episode-increment" type="button" aria-label="Increment episode by one" title="Increment episode by one">+1</button></div></section><section class="panel"><h2>ADD TO YOUR JOURNAL</h2><div class="choice-label">PICK A SYMBOL</div><div class="choice-row emoji-row">${emojis.map((e,i)=>`<button class="choice ${i===0?'active':''}" type="button" data-emoji="${e}" aria-label="${emojiTips[i]}" title="${emojiTips[i]}">${symbol(e)}</button>`).join('')}</div><div class="choice-label">HOW DID IT HIT? <span style="font-weight:400;letter-spacing:0">· choose 0–4</span></div><div class="choice-row rating-row">${[0,1,2,3,4].map(n=>`<button class="choice rating ${n===0?'active':''}" type="button" data-rating="${n}">${n}</button>`).join('')}</div><form id="moment-form"><label class="field-label" for="moment-text">NOTE</label><input class="text-input" id="moment-text" name="text" maxlength="300" placeholder="A detail or moment to remember…" required><button class="btn moment-save">Save entry</button></form>${d.moments.length?`<div class="moment-list">${d.moments.map(m=>`<div class="moment-item"><span class="moment-ep">${m.episode===null?'':('EP '+m.episode)}</span><span class="moment-emoji">${symbol(m.emoji)}</span><span class="moment-rating">${m.rating===0?'':m.rating}</span><span class="moment-text">${momentMark(m)}${esc(m.text)}</span><span class="moment-actions">${m.inherited?`<a class="rewatch-source-link" href="/${m.source_slug||m.source_id}/tracking">Original</a>`:`<button class="edit-btn" type="button" data-moment-edit="${m.id}">Edit</button><button class="delete-btn" title="Delete moment" data-del="moments" data-item="${m.id}">×</button>`}</span></div>`).join('')}</div>`:'<div class="empty">Your journal entries will appear here.</div>'}</section></div></div>`;bindDropToggle();bindFork();
  bindEdit();
  const submit=(form,kind)=>form.addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(form),payload=Object.fromEntries(fd);if(kind==='characters')payload.cast_member_ids=fd.getAll('cast_member_ids').map(Number);try{await api(`/dramas/${id}/${kind}`,{method:'POST',body:JSON.stringify(payload)});render()}catch(err){showToast(err.message)}});
  submit(document.querySelector('#character-form'),'characters');
  const episodeInput=document.querySelector('#episode');
  const saveEpisode=async value=>{const episode=Math.min(9999,Math.max(0,Number(value)||0));await api(`/dramas/${id}/episode`,{method:'POST',body:JSON.stringify({episode})});episodeInput.value=episode;showToast('Episode progress saved')};
  episodeInput.onchange=async e=>{try{await saveEpisode(e.target.value)}catch(err){showToast(err.message)}};
  document.querySelector('#episode-increment').onclick=async()=>{try{await saveEpisode((Number(episodeInput.value)||0)+1)}catch(err){showToast(err.message)}};
  let selectedRating=0;
  document.querySelectorAll('[data-emoji]').forEach(b=>b.onclick=()=>{selectedEmoji=b.dataset.emoji;document.querySelectorAll('[data-emoji]').forEach(x=>x.classList.toggle('active',x===b))});document.querySelectorAll('[data-rating]').forEach(b=>b.onclick=()=>{selectedRating=Number(b.dataset.rating);document.querySelectorAll('[data-rating]').forEach(x=>x.classList.toggle('active',x===b))});
  document.querySelector('#moment-form').onsubmit=async e=>{e.preventDefault();try{await api(`/dramas/${id}/moments`,{method:'POST',body:JSON.stringify({text:new FormData(e.currentTarget).get('text'),emoji:selectedEmoji,rating:selectedRating})});showToast('Moment saved');render()}catch(err){showToast(err.message)}};
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{const label={characters:'character',moments:'moment',plot_points:'plot point'}[b.dataset.del]||'entry';if(!confirm(`Delete this ${label}?`))return;try{await api(`/dramas/${id}/${b.dataset.del}/${b.dataset.item}`,{method:'DELETE'});showToast(`${label[0].toUpperCase()+label.slice(1)} deleted`);render()}catch(err){showToast(err.message)}});
  document.querySelectorAll('[data-moment-edit]').forEach(b=>b.onclick=()=>{const moment=d.moments.find(item=>item.id===Number(b.dataset.momentEdit));if(moment)editMoment(id,moment,d.episode,Boolean(d.rewatch_of))});
  document.querySelectorAll('[data-edit-character]').forEach(b=>b.onclick=()=>{const character=d.characters.find(item=>item.id===Number(b.dataset.editCharacter));if(character)editCharacter(id,character,d.cast)});
  document.querySelectorAll('[data-move-character]').forEach(b=>b.onclick=async()=>{try{await api(`/dramas/${id}/characters/${b.dataset.moveCharacter}/move`,{method:'POST',body:JSON.stringify({direction:b.dataset.direction})});render()}catch(err){showToast(err.message)}});
}
async function render(){
  const hash=location.hash,pathMatch=location.pathname.match(/^\/([^/]+)(?:\/(tracking|summary))?\/?$/),match=hash.match(/^#drama\/(\d+)(?:\/(tracking|summary))?$/),editorMatch=hash.match(/^#show-editor\/(new|edit)(?:\/(\d+))?(?:\?return=([^&]+))?$/),rateMatch=hash.match(/^#show-rate\/(\d+)$/),actorMatch=hash.match(/^#actor\/(\d+)$/),summaryAnnual=hash.match(/^#home\/summary\/annual(?:\/(\d{4}))?$/),summaryJournal=hash.match(/^#home\/summary\/journal(?:\/(\d+|none))?$/),summaryOverall=hash==='#home/summary/overall',managementActor=hash==='#home/management/actors',managementValidate=hash==='#home/management/validate',legacyAnnual=hash.match(/^#annual(?:\/(\d{4}))?$/),legacyJournal=hash.match(/^#journal(?:\/(\d+|none))?$/),libraryMatch=hash.match(/^#library\/(completed|dropped)$/);
  try{
    if(match)await detail(match[1],match[2]);
    else if(actorMatch)await actorPage(actorMatch[1]);
    else if(editorMatch)await showEditorPage(editorMatch[1],editorMatch[2],editorMatch[3]?decodeURIComponent(editorMatch[3]):null);
    else if(rateMatch)await rateShowPage(rateMatch[1]);
    else if(hash==='#home/shows'||hash==='#home/tracking')await home();
    else if(hash==='#home/summary'||summaryAnnual)await annual(summaryAnnual?.[1]);
    else if(summaryOverall)await overall();
    else if(summaryJournal)await journalStats(summaryJournal[1]);
    else if(hash==='#home/management'||managementValidate||hash==='#validate')await validationPage();
    else if(managementActor||hash==='#actors')await actorManagerPage();
    else if(legacyAnnual)await annual(legacyAnnual[1]);
    else if(legacyJournal)await journalStats(legacyJournal[1]);
    else if(libraryMatch)await library(libraryMatch[1]);
    else if(pathMatch){const dramas=await api('/dramas'),drama=dramas.find(item=>item.slug===decodeURIComponent(pathMatch[1]));if(drama)await detail(drama.id,pathMatch[2]);else await home()}
    else await home();
  }catch(e){app.innerHTML=`<div class="empty-home">This page could not be found. <a href="#">Return to your watchlist</a></div>`}
}
window.addEventListener('hashchange',render);window.addEventListener('popstate',render);document.addEventListener('click',event=>{const link=event.target.closest('a[href^="/"]');if(!link||link.origin!==location.origin||link.pathname==='/'||link.hash.startsWith('#home')||link.hash.startsWith('#show-editor'))return;event.preventDefault();goPath(link.pathname+link.hash)});render();
