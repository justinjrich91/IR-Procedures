(() => {
  'use strict';

  const DATA = window.IR_DATA;
  if (!DATA) throw new Error('IR_DATA not loaded');

  const $ = (sel) => document.querySelector(sel);
  const els = {
    search: $('#searchInput'), clearSearch: $('#clearSearchBtn'), categorySelect: $('#categorySelect'),
    categoryNav: $('#categoryNav'), grid: $('#procedureGrid'), listView: $('#listView'), detailView: $('#detailView'),
    listTitle: $('#listTitle'), resultCount: $('#resultCount'), emptyState: $('#emptyState'),
    favouritesBtn: $('#favouritesBtn'), homeBtn: $('#homeBtn'), aboutBtn: $('#aboutBtn'),
    aboutDialog: $('#aboutDialog'), auditSummary: $('#auditSummary'), procedureCount: $('#procedureCount')
  };

  const state = {
    category: 'all', query: '', favouritesOnly: false,
    favourites: new Set(JSON.parse(localStorage.getItem('ir-favourites') || '[]')),
    selectedId: null, variantIndex: 0
  };

  const norm = (s='') => s.toLowerCase().normalize('NFKD').replace(/[–—]/g,'-').replace(/[^a-z0-9+/.? -]+/g,' ').replace(/\s+/g,' ').trim();
  const procById = new Map(DATA.procedures.map(p => [p.id, p]));

  function equipmentText(proc) {
    return proc.variants.flatMap(v => ['open','ready'].flatMap(k => v.equipment[k].map(x => x.text))).join(' ');
  }
  DATA.procedures.forEach(p => p._search = norm([p.code,p.title,p.category,equipmentText(p),...p.variants.map(v=>v.sourceTitle)].join(' ')));

  function saveFavourites() {
    localStorage.setItem('ir-favourites', JSON.stringify([...state.favourites]));
  }

  function initCategories() {
    DATA.categories.forEach(c => {
      const opt=document.createElement('option'); opt.value=c.name; opt.textContent=`${c.section}. ${c.name}`; els.categorySelect.appendChild(opt);
      const btn=document.createElement('button'); btn.type='button'; btn.className='category-btn'; btn.dataset.category=c.name;
      btn.innerHTML=`<span class="category-code">${escapeHtml(c.section)}</span><span>${escapeHtml(c.name)}</span>`;
      els.categoryNav.appendChild(btn);
    });
    const all=document.createElement('button'); all.type='button'; all.className='category-btn active'; all.dataset.category='all';
    all.innerHTML='<span class="category-code">•</span><span>All procedures</span>';
    els.categoryNav.prepend(all);
  }

  function filteredProcedures() {
    const q=norm(state.query);
    return DATA.procedures.filter(p => {
      if (state.category !== 'all' && p.category !== state.category) return false;
      if (state.favouritesOnly && !state.favourites.has(p.id)) return false;
      if (q && !p._search.includes(q)) return false;
      return true;
    });
  }

  function renderList() {
    const items=filteredProcedures();
    els.listView.hidden=false; els.detailView.hidden=true;
    els.listTitle.textContent = state.favouritesOnly ? 'Favourites' : (state.category==='all' ? 'All procedures' : state.category);
    els.resultCount.textContent=`${items.length} ${items.length===1?'procedure':'procedures'}`;
    els.grid.innerHTML='';
    els.emptyState.hidden=items.length!==0;

    const frag=document.createDocumentFragment();
    for (const p of items) {
      const b=document.createElement('button'); b.type='button'; b.className='procedure-card'; b.dataset.id=p.id;
      const isFav=state.favourites.has(p.id);
      const pages=p.variants.flatMap(v=>v.page).filter(Boolean);
      let badges='';
      if (p.missingFromBody) badges+='<span class="mini-badge warn">No setup page</span>';
      else if (p.variants.some(v=>v.empty)) badges+='<span class="mini-badge warn">Blank source fields</span>';
      else badges+='<span class="mini-badge good">Equipment listed</span>';
      if (p.variants.length>1) badges+=`<span class="mini-badge">${p.variants.length} source variants</span>`;
      b.innerHTML=`
        <div class="card-top"><span class="code-pill">${escapeHtml(p.code)}</span><span class="card-title">${escapeHtml(p.title)}</span></div>
        <div class="card-meta"><span class="meta-badges">${badges}</span><span class="fav-star ${isFav?'on':''}">★</span></div>`;
      frag.appendChild(b);
    }
    els.grid.appendChild(frag);
    updateCategoryUI();
  }

  function updateCategoryUI() {
    els.categoryNav.querySelectorAll('.category-btn').forEach(b => b.classList.toggle('active', b.dataset.category===state.category));
    els.categorySelect.value=state.category;
    els.favouritesBtn.classList.toggle('active', state.favouritesOnly);
  }

  function selectProcedure(id, variantIndex=0, push=true) {
    const p=procById.get(id); if (!p) return;
    state.selectedId=id; state.variantIndex=Math.max(0, Math.min(variantIndex, Math.max(0,p.variants.length-1)));
    renderDetail(p);
    if (push) history.pushState({id,variantIndex:state.variantIndex}, '', `#${encodeURIComponent(id)}${state.variantIndex?`/v${state.variantIndex+1}`:''}`);
    window.scrollTo(0,0);
  }

  function renderDetail(p) {
    els.listView.hidden=true; els.detailView.hidden=false;
    const variants=p.variants;
    const v=variants[state.variantIndex] || null;
    const fav=state.favourites.has(p.id);
    const mismatch=p.numberingMismatch?.map(x=>`p${x.page} labels this ${x.bodyCode}`).join('; ');

    let warning='';
    if (p.missingFromBody) {
      warning=`<div class="source-danger"><strong>No setup page is present in the supplied PDF for this contents entry.</strong> The app intentionally does not invent equipment.</div>`;
    } else {
      const bits=[];
      if (mismatch) bits.push(`Numbering discrepancy in source: ${escapeHtml(mismatch)}.`);
      if (p.code==='5.24') bits.push('The source contains two differing GAE equipment pages (p79 and p82); both are preserved as selectable variants.');
      if (v?.empty) bits.push('This procedure page exists, but its equipment/setup fields are blank in the source.');
      if (v?.containsUnknowns) bits.push('The source includes question marks/unspecified values; these are preserved verbatim.');
      if (bits.length) warning=`<div class="source-warning">${bits.join(' ')}</div>`;
    }

    const tabs = variants.length>1 ? `<div class="variant-tabs" role="tablist">${variants.map((x,i)=>`<button type="button" class="tab-btn ${i===state.variantIndex?'active':''}" data-variant="${i}">${escapeHtml(x.label)}</button>`).join('')}</div>` : '';

    const equip = v ? equipmentPanels(p,v) : '';
    const details = v ? detailCards(p,v) : '';
    const pageText = variants.length ? variants.map(x=>`p${x.page}`).join(', ') : 'none';
    const sourceTitle = v?.sourceTitle && norm(v.sourceTitle)!==norm(`${p.code} ${p.title}`) ? `<span>Body heading: ${escapeHtml(v.sourceTitle)}</span>` : '';

    els.detailView.innerHTML=`
      <div class="detail-toolbar">
        <button type="button" class="back-btn" data-action="back">← Procedures</button>
        <div class="detail-actions">
          <button type="button" class="ghost-btn favourite ${fav?'on':''}" data-action="favourite">★ <span class="long-label">Favourite</span></button>
          ${v?'<button type="button" class="ghost-btn" data-action="copy">Copy equipment</button><button type="button" class="ghost-btn" data-action="reset">Reset checks</button>':''}
        </div>
      </div>
      <header class="detail-header">
        <div class="eyebrow">${escapeHtml(p.category)}</div>
        <div class="detail-title-row"><div class="detail-code">${escapeHtml(p.code)}</div><h1>${escapeHtml(p.title)}</h1></div>
        <div class="detail-meta"><span>Source page${variants.length>1?'s':''}: ${escapeHtml(pageText)}</span>${sourceTitle}</div>
      </header>
      ${warning}
      ${tabs}
      ${equip}
      ${details}
      <div class="source-foot">Source-derived checklist only. Wording and device specifications are reproduced from the supplied Procedures PDF, including incomplete fields and discrepancies. Confirm current local policy, device IFU, medication orders and consultant preference before use.</div>`;
    restoreChecks(p,v);
  }

  function equipmentPanels(p,v) {
    return `<div class="prep-grid">
      ${equipmentPanel(p,v,'open','Open on table','Open / prepare at case start','open')}
      ${equipmentPanel(p,v,'ready','Have ready','Keep immediately available','ready')}
    </div>`;
  }

  function equipmentPanel(p,v,key,title,sub,cls) {
    const items=v.equipment[key] || [];
    const rows=items.length ? items.map((item,i) => {
      if (item.kind==='heading') return `<li class="check-row heading">${escapeHtml(item.text)}</li>`;
      const checkId=`${p.id}-${v.page}-${key}-${i}`;
      return `<li class="check-row level-${item.level||0}" data-check-row>
        <input type="checkbox" id="${checkId}" data-check="${checkId}" />
        <label for="${checkId}">${escapeHtml(item.text)}</label>
      </li>`;
    }).join('') : '<li class="no-items">No equipment items supplied in this source field.</li>';
    const count=items.filter(x=>x.kind==='item').length;
    return `<section class="equipment-panel ${cls==='ready'?'ready-panel':''}">
      <div class="panel-head ${cls}"><div><div class="panel-title">${title}</div><div class="panel-sub">${sub}</div></div><span class="progress-badge" data-progress="${key}">0/${count}</span></div>
      <ul class="checklist">${rows}</ul>
    </section>`;
  }

  function detailCards(p,v) {
    let details=v.details || {};
    let inheritedFrom=null;
    if (p.code==='6.4' && Object.keys(details).length===0) {
      const abdomen=p.variants.find(x=>x.page===88);
      if (abdomen) { details=abdomen.details; inheritedFrom=88; }
    }
    const fields=[
      ['Patient position','Patient position'],['Ultrasound','Ultrasound'],['Monitors','Monitors'],
      ['Anti-biotics','Antibiotics'],['Anti-coagulants','Anticoagulants'],['Contrast','Contrast'],['Lidocaine/adrenaline','Lidocaine / adrenaline']
    ].filter(([key]) => key in details || ['Patient position','Ultrasound','Monitors','Anti-biotics','Contrast'].includes(key));
    return `<section class="setup-section">
      <div class="section-heading"><h2>Room & case setup</h2>${inheritedFrom?`<span class="result-count">Setup shown from p${inheritedFrom}</span>`:''}</div>
      <div class="setup-grid">${fields.map(([key,label])=>setupCard(label,details[key]||[])).join('')}</div>
    </section>`;
  }

  function setupCard(label,items) {
    return `<div class="setup-card"><div class="setup-label">${escapeHtml(label)}</div>${items.length?`<ul>${items.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul>`:'<div class="setup-empty">No information supplied.</div>'}</div>`;
  }

  function checkStorageKey(p,v) { return `ir-checks:${p.id}:${v?.page||'none'}`; }
  function restoreChecks(p,v) {
    if (!v) return;
    const checked=new Set(JSON.parse(sessionStorage.getItem(checkStorageKey(p,v)) || '[]'));
    els.detailView.querySelectorAll('[data-check]').forEach(box => {
      box.checked=checked.has(box.dataset.check); box.closest('[data-check-row]')?.classList.toggle('checked',box.checked);
    });
    updateProgress();
  }
  function persistChecks() {
    const p=procById.get(state.selectedId); const v=p?.variants[state.variantIndex]; if (!p||!v) return;
    const checked=[...els.detailView.querySelectorAll('[data-check]:checked')].map(x=>x.dataset.check);
    sessionStorage.setItem(checkStorageKey(p,v), JSON.stringify(checked)); updateProgress();
  }
  function updateProgress() {
    ['open','ready'].forEach(key => {
      const panel=els.detailView.querySelector(`.panel-head.${key}`)?.closest('.equipment-panel');
      if (!panel) return;
      const boxes=[...panel.querySelectorAll('[data-check]')]; const done=boxes.filter(x=>x.checked).length;
      const badge=panel.querySelector(`[data-progress="${key}"]`); if (badge) badge.textContent=`${done}/${boxes.length}`;
    });
  }

  function toggleFavourite(id) {
    if (state.favourites.has(id)) state.favourites.delete(id); else state.favourites.add(id);
    saveFavourites();
    if (state.selectedId===id) renderDetail(procById.get(id)); else renderList();
  }

  async function copyEquipment() {
    const p=procById.get(state.selectedId); const v=p?.variants[state.variantIndex]; if (!p||!v) return;
    const lines=[`${p.code} ${p.title}`, v.label, '', 'OPEN:'];
    v.equipment.open.forEach(x=>lines.push(`${x.level?'  -':'-'} ${x.text}`));
    lines.push('', 'HAVE READY:'); v.equipment.ready.forEach(x=>lines.push(`${x.level?'  -':'-'} ${x.text}`));
    try { await navigator.clipboard.writeText(lines.join('\n')); toast('Equipment copied'); }
    catch { toast('Copy unavailable in this browser'); }
  }

  function resetChecks() {
    const p=procById.get(state.selectedId); const v=p?.variants[state.variantIndex]; if (!p||!v) return;
    sessionStorage.removeItem(checkStorageKey(p,v)); restoreChecks(p,v); toast('Checklist reset');
  }

  function toast(msg) {
    document.querySelector('.toast')?.remove();
    const t=document.createElement('div'); t.className='toast'; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),1700);
  }

  function openList(push=true) {
    state.selectedId=null; state.variantIndex=0; renderList();
    if (push) history.pushState({},'',location.pathname+location.search);
    window.scrollTo(0,0);
  }

  function parseHash() {
    const raw=decodeURIComponent(location.hash.replace(/^#/,''));
    if (!raw) return null;
    const m=raw.match(/^([^/]+)(?:\/v(\d+))?$/); if (!m) return null;
    return {id:m[1],variant:Math.max(0,(Number(m[2]||1)-1))};
  }

  function auditDialog() {
    const a=DATA.audit;
    els.auditSummary.innerHTML=`
      <div class="audit-stat"><div class="audit-num">${a.tocProcedureCount}</div><div class="audit-label">contents entries</div></div>
      <div class="audit-stat"><div class="audit-num">${a.proceduresWithSetup}</div><div class="audit-label">with setup pages</div></div>
      <div class="audit-stat"><div class="audit-num">${a.proceduresWithoutSetup.length}</div><div class="audit-label">source gaps</div></div>`;
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  }

  // Event wiring — intentionally plain DOM JS for GitHub Pages reliability.
  els.grid.addEventListener('click', e => { const card=e.target.closest('.procedure-card'); if (card) selectProcedure(card.dataset.id); });
  els.categoryNav.addEventListener('click', e => { const b=e.target.closest('.category-btn'); if (!b) return; state.category=b.dataset.category; state.favouritesOnly=false; renderList(); });
  els.categorySelect.addEventListener('change', e => { state.category=e.target.value; state.favouritesOnly=false; renderList(); });
  els.search.addEventListener('input', e => { state.query=e.target.value; if (state.selectedId) openList(false); else renderList(); });
  els.clearSearch.addEventListener('click', () => { els.search.value=''; state.query=''; renderList(); els.search.focus(); });
  els.favouritesBtn.addEventListener('click', () => { state.favouritesOnly=!state.favouritesOnly; if (state.selectedId) openList(false); renderList(); });
  els.homeBtn.addEventListener('click', () => { state.category='all'; state.favouritesOnly=false; state.query=''; els.search.value=''; openList(); });
  els.aboutBtn.addEventListener('click', () => els.aboutDialog.showModal());
  els.detailView.addEventListener('click', e => {
    const variant=e.target.closest('[data-variant]'); if (variant) { state.variantIndex=Number(variant.dataset.variant); const p=procById.get(state.selectedId); renderDetail(p); history.replaceState({id:p.id,variantIndex:state.variantIndex},'',`#${p.id}/v${state.variantIndex+1}`); return; }
    const action=e.target.closest('[data-action]')?.dataset.action;
    if (action==='back') { history.back(); return; }
    if (action==='favourite') { toggleFavourite(state.selectedId); return; }
    if (action==='copy') { copyEquipment(); return; }
    if (action==='reset') { resetChecks(); return; }
  });
  els.detailView.addEventListener('change', e => { if (e.target.matches('[data-check]')) { e.target.closest('[data-check-row]')?.classList.toggle('checked',e.target.checked); persistChecks(); } });
  window.addEventListener('popstate', () => { const h=parseHash(); if (h && procById.has(h.id)) selectProcedure(h.id,h.variant,false); else openList(false); });
  document.addEventListener('keydown', e => { if (e.key==='/' && document.activeElement!==els.search) { e.preventDefault(); els.search.focus(); } if (e.key==='Escape' && state.selectedId) history.back(); });

  initCategories(); auditDialog(); els.procedureCount.textContent=DATA.audit.tocProcedureCount;
  const initial=parseHash(); if (initial && procById.has(initial.id)) selectProcedure(initial.id,initial.variant,false); else renderList();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));
  }
})();
