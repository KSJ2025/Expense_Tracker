(function(){
  const CATEGORIES = {
    expense: [
      {id:'groceries', label:'Groceries', icon:'🛒', bg:'#E7EFE1', fg:'#4B7C59'},
      {id:'dining', label:'Dining out', icon:'🍴', bg:'#F3E8D9', fg:'#B9793A'},
      {id:'transport', label:'Transport', icon:'🚌', bg:'#E3EAF0', fg:'#4A6FA5'},
      {id:'rent', label:'Rent', icon:'🏠', bg:'#F3E3DA', fg:'#B5533C'},
      {id:'utilities', label:'Utilities', icon:'💡', bg:'#F5EED2', fg:'#B9973A'},
      {id:'health', label:'Health', icon:'💊', bg:'#EAE3F3', fg:'#7A5FB0'},
      {id:'shopping', label:'Shopping', icon:'🛍️', bg:'#F3E1EC', fg:'#B0568F'},
      {id:'entertainment', label:'Entertainment', icon:'🎬', bg:'#E1E9F3', fg:'#3E6FA0'},
      {id:'loan', label:'Loan repayment', icon:'🏦', bg:'#EFE6D8', fg:'#96742E'},
      {id:'other-exp', label:'Other', icon:'📦', bg:'#ECEAE2', fg:'#7A7568'},
    ],
    income: [
      {id:'salary', label:'Salary', icon:'💼', bg:'#E1F0E6', fg:'#33573E'},
      {id:'freelance', label:'Freelance', icon:'🧑‍💻', bg:'#DDEFEC', fg:'#2F7A6E'},
      {id:'gift', label:'Gift', icon:'🎁', bg:'#E7F3E9', fg:'#4A7C59'},
      {id:'investment', label:'Investment', icon:'📈', bg:'#DCE9DE', fg:'#2F6B4F'},
      {id:'other-inc', label:'Other', icon:'💰', bg:'#E7F0EA', fg:'#4B7C59'},
    ]
  };
  const ALL_CATS = [...CATEGORIES.expense, ...CATEGORIES.income];
  const catById = id => ALL_CATS.find(c => c.id === id) || {label:id, icon:'•', bg:'#eee', fg:'#888'};
  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  let entries = [];
  let budgets = {};
  let loans = [];
  let cards = [];
  let accounts = [];
  let profile = { name:'', email:'', password:'', currency:'₹', currencyCode:'INR', startWeek:'Monday', biometric:true, alerts:true, onboarded:false };
  let currentType = 'expense';
  let viewMonth = new Date().getMonth();
  let viewYear = new Date().getFullYear();
  let catChart = null, trendChart = null;
  const alertedCats = new Set();
  const CARD_GRADIENTS = [
    'linear-gradient(135deg,#0F5A34 0%,#1FA35C 60%,#34D67F 100%)',
    'linear-gradient(135deg,#1E293B 0%,#334155 60%,#475569 100%)',
    'linear-gradient(135deg,#7A3B12 0%,#B9793A 60%,#D9A25E 100%)',
    'linear-gradient(135deg,#4A1D6B 0%,#7A5FB0 60%,#A587D9 100%)'
  ];
  const CURRENCIES = { INR:'₹', USD:'$', EUR:'€', GBP:'£' };

  const $ = sel => document.querySelector(sel);
  const fmt = n => profile.currency + Math.round(Math.abs(n)).toLocaleString('en-IN');
  const uid = () => 'e' + Date.now() + Math.random().toString(16).slice(2,7);

  function showToast(msg){
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(showToast._h);
    showToast._h = setTimeout(()=> t.classList.remove('show'), 2200);
  }

  // ---------- storage (works inside Claude.ai preview via window.storage,
  // and falls back to localStorage / in-memory when opened as a plain file) ----------
  async function storageGet(key){
    if(typeof window.storage !== 'undefined' && window.storage){
      try{
        const res = await window.storage.get(key, false);
        return res && res.value ? res.value : null;
      }catch(e){ /* fall through to localStorage */ }
    }
    try{ return localStorage.getItem('ledgerapp:' + key); }
    catch(e){ return null; }
  }
  async function storageSet(key, value){
    if(typeof window.storage !== 'undefined' && window.storage){
      try{ await window.storage.set(key, value, false); return true; }
      catch(e){ /* fall through to localStorage */ }
    }
    try{ localStorage.setItem('ledgerapp:' + key, value); return true; }
    catch(e){ return false; }
  }

  async function loadAll(){
    try{
      const raw = await storageGet('entries');
      entries = raw ? JSON.parse(raw) : [];
    }catch(e){ entries = []; }
    try{
      const rawB = await storageGet('budgets');
      budgets = rawB ? JSON.parse(rawB) : {};
    }catch(e){ budgets = {}; }
    try{
      const rawL = await storageGet('loans');
      loans = rawL ? JSON.parse(rawL) : [];
    }catch(e){ loans = []; }
    try{
      const rawC = await storageGet('cards');
      cards = rawC ? JSON.parse(rawC) : [];
    }catch(e){ cards = []; }
    try{
      const rawAc = await storageGet('accounts');
      accounts = rawAc ? JSON.parse(rawAc) : [];
    }catch(e){ accounts = []; }
    try{
      const rawP = await storageGet('profile');
      if(rawP) profile = Object.assign({}, profile, JSON.parse(rawP));
    }catch(e){ /* keep defaults */ }
    renderAll();
  }
  async function saveEntries(){
    const ok = await storageSet('entries', JSON.stringify(entries));
    if(!ok) showToast('Could not save — data may not persist');
  }
  async function saveBudgets(){
    const ok = await storageSet('budgets', JSON.stringify(budgets));
    if(!ok) showToast('Could not save budgets');
  }
  async function saveLoans(){
    const ok = await storageSet('loans', JSON.stringify(loans));
    if(!ok) showToast('Could not save loans');
  }
  async function saveCards(){
    const ok = await storageSet('cards', JSON.stringify(cards));
    if(!ok) showToast('Could not save cards');
  }
  async function saveAccounts(){
    const ok = await storageSet('accounts', JSON.stringify(accounts));
    if(!ok) showToast('Could not save accounts');
  }
  async function saveProfile(){
    const ok = await storageSet('profile', JSON.stringify(profile));
    if(!ok) showToast('Could not save profile');
  }

  // ---------- modal ----------
  function openModal(){
    $('#modalOverlay').classList.add('show');
    $('#dateInput').value = new Date(viewYear, viewMonth, Math.min(new Date().getDate(),28)).toISOString().slice(0,10);
    if(new Date().getMonth()===viewMonth && new Date().getFullYear()===viewYear){
      $('#dateInput').value = new Date().toISOString().slice(0,10);
    }
    toggleLoanRow();
    populateWalletSelect('');
    $('#descInput').focus();
  }
  function closeModal(){
    $('#modalOverlay').classList.remove('show');
    $('#entryForm').reset();
    $('#formError').style.display = 'none';
    $('#loanRow').style.display = 'none';
  }
  $('#openModalBtn').addEventListener('click', openModal);
  $('#cancelModalBtn').addEventListener('click', closeModal);
  $('#modalOverlay').addEventListener('click', e=>{ if(e.target.id==='modalOverlay') closeModal(); });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeModal(); });

  function populateCategorySelect(){
    const sel = $('#categoryInput');
    sel.innerHTML = '';
    CATEGORIES[currentType].forEach(c=>{
      const opt = document.createElement('option');
      opt.value = c.id; opt.textContent = c.icon + '  ' + c.label;
      sel.appendChild(opt);
    });
  }
  function populateFilterCategory(){
    const sel = $('#filterCategory');
    const current = sel.value;
    sel.innerHTML = '<option value="all">All categories</option>';
    ALL_CATS.forEach(c=>{
      const opt = document.createElement('option');
      opt.value = c.id; opt.textContent = c.icon + '  ' + c.label;
      sel.appendChild(opt);
    });
    sel.value = current || 'all';
  }

  document.querySelectorAll('.type-toggle button').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.type-toggle button').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      currentType = btn.dataset.type;
      populateCategorySelect();
      toggleLoanRow();
    });
  });

  function loanOutstanding(loan){
    const cleared = entries.filter(e=> e.type==='expense' && e.category==='loan' && e.loanId===loan.id)
                            .reduce((s,e)=>s+e.amount,0);
    return { cleared, outstanding: Math.max(0, loan.principal - cleared) };
  }

  function populateLoanSelect(preselectId){
    const sel = $('#loanSelect');
    const current = preselectId || sel.value;
    sel.innerHTML = '<option value="">Select loan…</option>';
    loans.forEach(l=>{
      const { outstanding } = loanOutstanding(l);
      const opt = document.createElement('option');
      opt.value = l.id; opt.textContent = `${l.name} — ${fmt(outstanding)} left`;
      sel.appendChild(opt);
    });
    const addOpt = document.createElement('option');
    addOpt.value = '__new__'; addOpt.textContent = '+ Add new loan';
    sel.appendChild(addOpt);
    if(current) sel.value = current;
  }

  function populateWalletSelect(preselectValue){
    const sel = $('#walletInput');
    const current = preselectValue !== undefined ? preselectValue : sel.value;
    sel.innerHTML = '<option value="">Select card</option>';
    if(cards.length){
      const grp = document.createElement('optgroup');
      grp.label = 'Cards';
      cards.forEach(c=>{
        const opt = document.createElement('option');
        opt.value = 'card:' + c.id;
        opt.textContent = `${c.name} •••• ${c.last4} — ${fmt(c.balance)}`;
        grp.appendChild(opt);
      });
      sel.appendChild(grp);
    }
    if(accounts.length){
      const grp = document.createElement('optgroup');
      grp.label = 'Accounts';
      accounts.forEach(a=>{
        const opt = document.createElement('option');
        opt.value = 'account:' + a.id;
        opt.textContent = `${a.name} — ${fmt(a.balance)}`;
        grp.appendChild(opt);
      });
      sel.appendChild(grp);
    }
    sel.value = current || '';
  }

  // apply (sign=+1) or reverse (sign=-1) an entry's effect on its linked card or account balance.
  // an entry can only be linked to one wallet source at a time, so cards and accounts never double-count.
  function applyEntryToWallet(entry, sign){
    if(!entry) return;
    const delta = entry.type==='income' ? entry.amount : -entry.amount;
    if(entry.cardId){
      const card = cards.find(c=>c.id===entry.cardId);
      if(card) card.balance += sign * delta;
    } else if(entry.accountId){
      const acc = accounts.find(a=>a.id===entry.accountId);
      if(acc) acc.balance += sign * delta;
    }
  }

  function toggleLoanRow(){
    const isLoan = currentType === 'expense' && $('#categoryInput').value === 'loan';
    $('#loanRow').style.display = isLoan ? 'block' : 'none';
    if(isLoan) populateLoanSelect();
  }

  $('#categoryInput').addEventListener('change', toggleLoanRow);

  $('#loanSelect').addEventListener('change', function(){
    if(this.value === '__new__'){
      const name = prompt('Loan name (e.g. Car loan, Personal loan)');
      if(!name || !name.trim()){ this.value = ''; return; }
      const principalStr = prompt('Total loan amount (₹)');
      const principal = parseFloat(principalStr);
      if(isNaN(principal) || principal <= 0){
        showToast('Invalid amount — loan not added');
        this.value = ''; return;
      }
      const loan = { id: uid(), name: name.trim(), principal, createdAt: Date.now() };
      loans.push(loan);
      saveLoans();
      populateLoanSelect(loan.id);
      showToast('Loan added');
    }
  });

  // ---------- add entry ----------
  $('#entryForm').addEventListener('submit', function(e){
    e.preventDefault();
    const desc = $('#descInput').value.trim();
    const amount = parseFloat($('#amountInput').value);
    const date = $('#dateInput').value || new Date().toISOString().slice(0,10);
    const category = $('#categoryInput').value;
    const isLoan = currentType === 'expense' && category === 'loan';
    const loanId = isLoan ? $('#loanSelect').value : undefined;
    const walletVal = $('#walletInput').value;

    if(!desc || isNaN(amount) || amount <= 0){
      $('#formError').textContent = 'Please add a description and a valid amount.';
      $('#formError').style.display = 'block';
      return;
    }
    if(isLoan && (!loanId || loanId === '__new__')){
      $('#formError').textContent = 'Please choose which loan this repayment is for.';
      $('#formError').style.display = 'block';
      return;
    }
    $('#formError').style.display = 'none';
    const cardId = walletVal.startsWith('card:') ? walletVal.slice(5) : undefined;
    const accountId = walletVal.startsWith('account:') ? walletVal.slice(8) : undefined;
    const entry = { id: uid(), type: currentType, desc, amount, date, category, createdAt: Date.now() };
    if(isLoan) entry.loanId = loanId;
    if(cardId) entry.cardId = cardId;
    if(accountId) entry.accountId = accountId;
    entries.push(entry);
    applyEntryToWallet(entry, 1);
    saveEntries();
    if(cardId) saveCards();
    if(accountId) saveAccounts();
    const d = new Date(date+'T00:00:00');
    viewMonth = d.getMonth(); viewYear = d.getFullYear();
    renderAll();
    const walletObj = cardId ? cards.find(c=>c.id===cardId) : (accountId ? accounts.find(a=>a.id===accountId) : null);
    const walletNote = walletObj ? ' · ' + walletObj.name : '';
    showToast((currentType==='expense'?'Expense':'Income') + ' added' + walletNote);
    closeModal();
  });

  function deleteEntry(id){
    const entry = entries.find(e=>e.id === id);
    if(entry) applyEntryToWallet(entry, -1);
    entries = entries.filter(e=>e.id !== id);
    saveEntries(); saveCards(); saveAccounts(); renderAll();
    showToast('Entry removed');
  }
  function editEntry(id){
    const entry = entries.find(e=>e.id===id);
    if(!entry) return;
    const newDesc = prompt('Description', entry.desc);
    if(newDesc === null) return;
    const newAmountStr = prompt('Amount', entry.amount);
    if(newAmountStr === null) return;
    const newAmount = parseFloat(newAmountStr);
    if(!newDesc.trim() || isNaN(newAmount) || newAmount <= 0){
      showToast('Invalid values — no changes made'); return;
    }
    applyEntryToWallet(entry, -1);
    entry.desc = newDesc.trim(); entry.amount = newAmount;
    applyEntryToWallet(entry, 1);
    saveEntries(); saveCards(); saveAccounts(); renderAll();
    showToast('Entry updated');
  }

  // ---------- month nav ----------
  $('#prevMonth').addEventListener('click', ()=>{
    viewMonth--; if(viewMonth<0){ viewMonth=11; viewYear--; }
    renderAll();
  });
  $('#nextMonth').addEventListener('click', ()=>{
    viewMonth++; if(viewMonth>11){ viewMonth=0; viewYear++; }
    renderAll();
  });

  // ---------- tabs ----------
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
      btn.classList.add('active');
      $('#tab-'+btn.dataset.tab).classList.add('active');
      if(btn.dataset.tab==='insights') renderInsights();
      if(btn.dataset.tab==='budgets') renderBudgets();
      if(btn.dataset.tab==='loans') renderLoans();
      if(btn.dataset.tab==='wallet') renderWallet();
      if(btn.dataset.tab==='settings') renderSettings();
    });
  });

  // ---------- loans tab ----------
  $('#addLoanBtn').addEventListener('click', async ()=>{
    let name = prompt('Loan name (e.g. Car loan, Personal loan)');
    if(name===null) return;
    name = name.trim();
    if(!name){
      showToast('Please enter a loan name');
      return;
    }
    const principalStr = prompt('Total loan amount (₹)');
    if(principalStr===null) return;
    const principal = Number(principalStr);
    if(!Number.isFinite(principal) || principal<=0){
      showToast('Invalid amount');
      return;
    }
    loans.push({id:uid(),name,principal,createdAt:Date.now()});
    await saveLoans();
    populateLoanSelect();
    renderAll();
    showToast('Loan added successfully');
  });

  function deleteLoan(id){
    const loan = loans.find(l=>l.id===id);
    if(!loan) return;
    const linked = entries.filter(e=>e.loanId===id);
    const msg = linked.length
      ? `Delete "${loan.name}"? ${linked.length} repayment entr${linked.length===1?'y':'ies'} will stay in your ledger but will no longer be linked to a loan.`
      : `Delete "${loan.name}"?`;
    if(!confirm(msg)) return;
    entries.forEach(e=>{ if(e.loanId===id) delete e.loanId; });
    loans = loans.filter(l=>l.id!==id);
    saveEntries(); saveLoans();
    renderAll();
    showToast('Loan deleted');
  }

  function renderLoans(){
    const grid = $('#loanGrid');
    grid.innerHTML = '';
    $('#emptyLoans').style.display = loans.length ? 'none' : 'block';

    let totalOutstanding = 0;
    loans.forEach(l=>{
      const { cleared, outstanding } = loanOutstanding(l);
      totalOutstanding += outstanding;
      const pct = l.principal > 0 ? Math.min(100, Math.round((cleared / l.principal) * 100)) : 0;
      const isCleared = outstanding <= 0;
      const card = document.createElement('div');
      card.className = 'loan-card';
      card.innerHTML = `
        <div class="loan-head">
          <div class="name"><span class="mini-icon bank">🏦</span> ${escapeHtml(l.name)}</div>
          <button class="icon-btn" data-action="delete-loan" title="Delete loan">✕</button>
        </div>
        <div class="loan-bar-track"><div class="loan-bar-fill" style="width:${pct}%; ${isCleared?'background:var(--green-deep);':''}"></div></div>
        <div class="loan-foot">
          <span>${fmt(cleared)} cleared of ${fmt(l.principal)}</span>
          <span>${pct}%</span>
        </div>
        <div class="loan-outstanding ${isCleared?'cleared':''}">${isCleared ? 'Fully cleared 🎉' : fmt(outstanding) + ' left'}</div>
      `;
      card.querySelector('[data-action="delete-loan"]').addEventListener('click', ()=>deleteLoan(l.id));
      grid.appendChild(card);
    });
    $('#loansOutstanding').textContent = fmt(totalOutstanding);
  }

  // ---------- filters ----------
  function monthEntries(){
    return entries.filter(e=>{
      const d = new Date(e.date+'T00:00:00');
      return d.getMonth()===viewMonth && d.getFullYear()===viewYear;
    });
  }
  function getFiltered(){
    const q = $('#searchInput').value.trim().toLowerCase();
    const type = $('#filterType').value;
    const cat = $('#filterCategory').value;
    let list = monthEntries().filter(e=>{
      if(q && !e.desc.toLowerCase().includes(q) && !catById(e.category).label.toLowerCase().includes(q)) return false;
      if(type !== 'all' && e.type !== type) return false;
      if(cat !== 'all' && e.category !== cat) return false;
      return true;
    });
    return list;
  }
  ['searchInput','filterType','filterCategory'].forEach(id=>{
    $('#'+id).addEventListener('input', renderLedger);
    $('#'+id).addEventListener('change', renderLedger);
  });

  // ---------- running balance ----------
  function withRunningBalance(){
    const chrono = entries.slice().sort((a,b)=> new Date(a.date)-new Date(b.date) || a.createdAt-b.createdAt);
    let bal = 0;
    const map = {};
    chrono.forEach(e=>{
      bal += (e.type==='income' ? e.amount : -e.amount);
      map[e.id] = bal;
    });
    return map;
  }

  // ---------- render: stats ----------
  function renderStats(){
    $('#monthLabel').textContent = MONTH_NAMES[viewMonth] + ' ' + viewYear;
    renderHeroCarousel();
  }

  // ---------- hero balance carousel — one slide per card ----------
  function renderHeroCarousel(){
    const track = $('#heroTrack');
    if(!track) return;
    track.innerHTML = '';
    if(!cards.length){
      const empty = document.createElement('div');
      empty.className = 'hero-card hero-slide hero-empty';
      empty.innerHTML = `
        <div class="hero-top"><span class="hero-label">No cards yet</span></div>
        <div class="hero-empty-msg">Add a card in the Wallet tab to see its balance here.</div>
      `;
      track.appendChild(empty);
      renderHeroDots();
      return;
    }
    const mEntries = monthEntries();
    cards.forEach((card, i)=>{
      const cardEntries = mEntries.filter(e=> e.cardId === card.id);
      const inc = cardEntries.filter(e=>e.type==='income').reduce((s,e)=>s+e.amount,0);
      const exp = cardEntries.filter(e=>e.type==='expense').reduce((s,e)=>s+e.amount,0);
      const slide = document.createElement('div');
      slide.className = 'hero-card hero-slide card-hero-slide';
      slide.style.background = CARD_GRADIENTS[i % CARD_GRADIENTS.length];
      slide.innerHTML = `
        <div class="hero-top">
          <span class="hero-label">${escapeHtml(card.name)}</span>
          <span class="hero-badge">•••• ${escapeHtml(card.last4)}</span>
        </div>
        <div class="hero-value">${fmt(card.balance)}</div>
        <div class="hero-sub">
          <div class="hero-sub-item"><span class="dot dot-in"></span>Income this month <strong>${fmt(inc)}</strong></div>
          <div class="hero-sub-item"><span class="dot dot-out"></span>Expenses this month <strong>${fmt(exp)}</strong></div>
        </div>
      `;
      track.appendChild(slide);
    });
    renderHeroDots();
  }

  function renderHeroDots(){
    const track = $('#heroTrack');
    const dotsWrap = $('#heroDots');
    if(!track || !dotsWrap) return;
    const count = track.children.length;
    dotsWrap.innerHTML = '';
    if(count <= 1){ dotsWrap.style.display = 'none'; return; }
    dotsWrap.style.display = 'flex';
    const activeIdx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    for(let i=0;i<count;i++){
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'hero-dot' + (i===activeIdx ? ' active' : '');
      d.setAttribute('aria-label', 'Go to card ' + (i+1));
      d.addEventListener('click', ()=>{
        track.scrollTo({ left: track.clientWidth * i, behavior:'smooth' });
      });
      dotsWrap.appendChild(d);
    }
  }

  let heroScrollTimer = null;
  const heroTrackEl = document.getElementById('heroTrack');
  if(heroTrackEl){
    heroTrackEl.addEventListener('scroll', ()=>{
      clearTimeout(heroScrollTimer);
      heroScrollTimer = setTimeout(()=>{
        const idx = Math.round(heroTrackEl.scrollLeft / Math.max(1, heroTrackEl.clientWidth));
        document.querySelectorAll('.hero-dot').forEach((d,i)=> d.classList.toggle('active', i===idx));
      }, 60);
    }, { passive:true });
  }

  function escapeHtml(str){
    const div = document.createElement('div'); div.textContent = str; return div.innerHTML;
  }

  // ---------- render: ledger ----------
  function renderLedger(){
    const balMap = withRunningBalance();
    const list = getFiltered().sort((a,b)=> new Date(b.date)-new Date(a.date) || b.createdAt-a.createdAt);
    const ul = $('#ledgerList');
    ul.innerHTML = '';
    $('#emptyState').style.display = list.length ? 'none' : 'block';

    list.forEach(e=>{
      const c = catById(e.category);
      const d = new Date(e.date+'T00:00:00');
      const day = d.getDate();
      const mon = MONTH_NAMES[d.getMonth()];
      const dateStr = d.toLocaleDateString('en-IN',{day:'2-digit', month:'short', year:'numeric'});
      const loan = e.loanId ? loans.find(l=>l.id===e.loanId) : null;
      const linkedCard = e.cardId ? cards.find(x=>x.id===e.cardId) : null;
      const linkedAccount = e.accountId ? accounts.find(x=>x.id===e.accountId) : null;
      let metaExtra = '';
      if(loan) metaExtra += ` · toward ${escapeHtml(loan.name)}`;
      if(linkedCard) metaExtra += ` · ${escapeHtml(linkedCard.name)}`;
      if(linkedAccount) metaExtra += ` · ${escapeHtml(linkedAccount.name)}`;
      const li = document.createElement('li');
      li.innerHTML = `
        <div class="cat-icon" style="background:${c.bg}; color:${c.fg};">${c.icon}</div>
        <div class="entry-main">
          <div class="entry-title">${escapeHtml(e.desc)}</div>
          <div class="entry-meta">${c.label} · ${dateStr} · balance ${fmt(balMap[e.id])}${metaExtra}</div>
        </div>
        <div class="entry-amt ${e.type}">${e.type==='expense'?'−':'+'} ${fmt(e.amount)}</div>
        <div class="entry-actions">
          <button class="icon-btn" data-action="edit" title="Edit">✎</button>
          <button class="icon-btn" data-action="delete" title="Delete">✕</button>
        </div>
      `;
      li.querySelector('[data-action="edit"]').addEventListener('click', ()=>editEntry(e.id));
      li.querySelector('[data-action="delete"]').addEventListener('click', ()=>{
        if(confirm('Delete this entry?')) deleteEntry(e.id);
      });
      ul.appendChild(li);
    });
  }

  // ---------- render: budgets ----------
  function renderBudgets(){
    const grid = $('#budgetGrid');
    grid.innerHTML = '';
    const mEntries = monthEntries();
    CATEGORIES.expense.forEach(c=>{
      const spent = mEntries.filter(e=>e.type==='expense' && e.category===c.id).reduce((s,e)=>s+e.amount,0);
      const budget = budgets[c.id] || 0;
      const pct = budget>0 ? Math.min(100, Math.round((spent/budget)*100)) : 0;
      const over = budget>0 && spent>budget;
      const barColor = over ? 'var(--rust)' : (pct>=80 ? 'var(--gold)' : 'var(--green)');
      if(over && profile.alerts && !alertedCats.has(c.id)){
        alertedCats.add(c.id);
        showToast(`⚠ ${c.label} budget exceeded`);
      }
      if(!over) alertedCats.delete(c.id);
      const card = document.createElement('div');
      card.className = 'budget-card';
      card.innerHTML = `
        <div class="budget-head">
          <div class="name"><span class="mini-icon" style="background:${c.bg}; color:${c.fg};">${c.icon}</span> ${c.label}</div>
          <input type="number" min="0" step="100" value="${budget||''}" placeholder="Set budget" data-cat="${c.id}">
        </div>
        <div class="budget-bar-track"><div class="budget-bar-fill" style="width:${budget>0?pct:0}%; background:${barColor};"></div></div>
        <div class="budget-foot">
          <span>${fmt(spent)} spent</span>
          <span>${budget>0 ? (over ? 'over by '+fmt(spent-budget) : fmt(budget-spent)+' left') : 'no budget set'}</span>
        </div>
      `;
      card.querySelector('input').addEventListener('change', (ev)=>{
        const v = parseFloat(ev.target.value);
        budgets[c.id] = isNaN(v) || v<=0 ? undefined : v;
        if(budgets[c.id]===undefined) delete budgets[c.id];
        saveBudgets();
        renderBudgets();
      });
      grid.appendChild(card);
    });
  }

  // ---------- render: insights ----------
  function renderInsights(){
    // category doughnut for viewed month
    const mEntries = monthEntries();
    const expenseEntries = mEntries.filter(e=>e.type==='expense');
    const byCategory = {};
    expenseEntries.forEach(e=>{ byCategory[e.category] = (byCategory[e.category]||0) + e.amount; });
    const cats = Object.keys(byCategory);
    const legend = $('#legendList');
    legend.innerHTML = '';
    const chartWrap = document.querySelectorAll('.chart-wrap')[0];
    const chartCenter = document.getElementById('chartCenter');
    const chartCenterValue = document.getElementById('chartCenterValue');
    const canvasEl = document.getElementById('catChart');

    if(cats.length === 0){
      if(catChart){ catChart.destroy(); catChart = null; }
      if(canvasEl) canvasEl.style.display = 'none';
      if(chartCenter) chartCenter.style.display = 'none';
      if(!document.getElementById('catEmptyNote')){
        const note = document.createElement('div');
        note.className = 'empty-note'; note.id = 'catEmptyNote';
        note.textContent = 'No expenses this month yet.';
        chartWrap.appendChild(note);
      }
    }else{
      const emptyNote = document.getElementById('catEmptyNote');
      if(emptyNote) emptyNote.remove();
      if(canvasEl) canvasEl.style.display = '';
      if(chartCenter) chartCenter.style.display = '';
      const labels = cats.map(id=>catById(id).label);
      const colors = cats.map(id=>catById(id).fg);
      const data = cats.map(id=>byCategory[id]);
      if(chartCenterValue) chartCenterValue.textContent = fmt(data.reduce((s,v)=>s+v,0));
      const ctx = document.getElementById('catChart').getContext('2d');
      if(catChart) catChart.destroy();
      catChart = new Chart(ctx, {
        type:'doughnut',
        data:{ labels, datasets:[{ data, backgroundColor:colors, borderWidth:3, borderColor:'#FFFFFF' }] },
        options:{ responsive:true, maintainAspectRatio:false,
          plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label: ctx => ` ${ctx.label}: ${fmt(ctx.raw)}` } } },
          cutout:'68%' }
      });
      cats.sort((a,b)=>byCategory[b]-byCategory[a]).forEach(id=>{
        const c = catById(id);
        const row = document.createElement('div');
        row.className = 'legend-row';
        row.innerHTML = `<span class="legend-dot" style="background:${c.fg}"></span><span>${c.icon} ${c.label}</span><span class="amt">${fmt(byCategory[id])}</span>`;
        legend.appendChild(row);
      });
    }

    // trend: last 6 months
    const months = [];
    for(let i=5;i>=0;i--){
      let m = viewMonth - i, y = viewYear;
      while(m<0){ m+=12; y--; }
      months.push({m,y});
    }
    const incomeData = months.map(({m,y})=> entries.filter(e=>{
      const d = new Date(e.date+'T00:00:00'); return e.type==='income' && d.getMonth()===m && d.getFullYear()===y;
    }).reduce((s,e)=>s+e.amount,0));
    const expenseData = months.map(({m,y})=> entries.filter(e=>{
      const d = new Date(e.date+'T00:00:00'); return e.type==='expense' && d.getMonth()===m && d.getFullYear()===y;
    }).reduce((s,e)=>s+e.amount,0));
    const labels = months.map(({m,y})=> MONTH_NAMES[m] + " '" + String(y).slice(2));

    const trendCanvas = document.getElementById('trendChart');
    if(trendChart) trendChart.destroy();
    trendChart = new Chart(trendCanvas.getContext('2d'), {
      type:'bar',
      data:{ labels, datasets:[
        { label:'Income', data:incomeData, backgroundColor:'#1FA35C', borderRadius:6 },
        { label:'Expenses', data:expenseData, backgroundColor:'#E2574B', borderRadius:6 }
      ]},
      options:{ responsive:true, maintainAspectRatio:false,
        plugins:{ legend:{ position:'bottom', labels:{ boxWidth:10, font:{size:11} } } },
        scales:{ y:{ ticks:{ callback:v=>'₹'+v.toLocaleString('en-IN') } } } }
    });
  }

  // ---------- export ----------
  $('#exportBtn').addEventListener('click', ()=>{
    const list = getFiltered();
    if(list.length === 0){ showToast('Nothing to export for this view'); return; }
    const rows = [['Date','Type','Category','Description','Amount']];
    list.slice().sort((a,b)=> new Date(a.date)-new Date(b.date)).forEach(e=>{
      rows.push([e.date, e.type, catById(e.category).label, e.desc, e.amount]);
    });
    const csv = rows.map(r=> r.map(v=> `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `expense-tracker-${MONTH_NAMES[viewMonth]}-${viewYear}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('CSV exported');
  });

  // ---------- welcome header ----------
  function renderWelcome(){
    const initial = (profile.name || 'A').trim().slice(0,1).toUpperCase() || 'A';
    $('#avatarCircle').textContent = initial;
    $('#welcomeName').textContent = profile.name || 'there';
    let overBudget = false;
    CATEGORIES.expense.forEach(c=>{
      const spent = monthEntries().filter(e=>e.type==='expense' && e.category===c.id).reduce((s,e)=>s+e.amount,0);
      const budget = budgets[c.id] || 0;
      if(budget>0 && spent>budget) overBudget = true;
    });
    $('#bellDot').style.display = overBudget ? 'block' : 'none';
  }
  $('#bellBtn').addEventListener('click', ()=>{
    const anyOver = $('#bellDot').style.display === 'block';
    showToast(anyOver ? 'You are over budget in one or more categories' : 'No new notifications');
  });

  // ---------- wallet tab ----------
  function buildActivityLi(e){
    const c = catById(e.category);
    const d = new Date(e.date+'T00:00:00');
    const dateStr = d.toLocaleDateString('en-IN',{day:'2-digit', month:'short'});
    const linkedCard = e.cardId ? cards.find(x=>x.id===e.cardId) : null;
    const linkedAccount = e.accountId ? accounts.find(x=>x.id===e.accountId) : null;
    const cardNote = linkedCard ? ` · ${escapeHtml(linkedCard.name)}` : (linkedAccount ? ` · ${escapeHtml(linkedAccount.name)}` : '');
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="cat-icon" style="background:${c.bg}; color:${c.fg};">${c.icon}</div>
      <div class="entry-main">
        <div class="entry-title">${escapeHtml(e.desc)}</div>
        <div class="entry-meta">${c.label} · ${dateStr}${cardNote}</div>
      </div>
      <div class="entry-amt ${e.type}">${e.type==='expense'?'−':'+'} ${fmt(e.amount)}</div>
    `;
    return li;
  }

  function renderWallet(){
    populateWalletSelect();
    renderHeroCarousel();
    // cards
    const cardGrid = $('#cardGrid');
    cardGrid.innerHTML = '';
    $('#emptyCards').style.display = cards.length ? 'none' : 'block';
    cards.forEach((card, i)=>{
      const tile = document.createElement('div');
      tile.className = 'card-tile';
      tile.style.background = CARD_GRADIENTS[i % CARD_GRADIENTS.length];
      tile.innerHTML = `
        <div class="card-top">
          <div class="card-label">${escapeHtml(card.name)}</div>
          <div class="card-actions">
            <button class="card-edit" data-action="edit-card" title="Edit balance">✎</button>
            <button class="card-del" data-action="del-card" title="Remove card">✕</button>
          </div>
        </div>
        <div class="card-number">•••• •••• •••• ${escapeHtml(card.last4)}</div>
        <div class="card-bottom"><div class="card-balance">${fmt(card.balance)}</div></div>
      `;
      tile.querySelector('[data-action="edit-card"]').addEventListener('click', ()=>{
        const balanceStr = prompt('New balance for "' + card.name + '" (' + profile.currency + ')', card.balance);
        if(balanceStr===null) return;
        const balance = Number(balanceStr);
        if(!Number.isFinite(balance)){ showToast('Invalid balance'); return; }
        card.balance = balance;
        saveCards(); renderWallet();
        showToast('Card balance updated');
      });
      tile.querySelector('[data-action="del-card"]').addEventListener('click', ()=>{
        const linked = entries.filter(e=>e.cardId===card.id);
        const msg = linked.length
          ? `Remove "${card.name}"? ${linked.length} linked entr${linked.length===1?'y':'ies'} will stay in your ledger but will no longer be linked to a card.`
          : `Remove "${card.name}"?`;
        if(!confirm(msg)) return;
        entries.forEach(e=>{ if(e.cardId===card.id) delete e.cardId; });
        cards = cards.filter(c=>c.id!==card.id);
        saveEntries(); saveCards(); renderAll();
        showToast('Card removed');
      });
      cardGrid.appendChild(tile);
    });

    // accounts — standalone accounts, plus an auto-mirrored row for every card so
    // cards always show up here too, in sync, since it reads the card record directly.
    const accList = $('#accountList');
    accList.innerHTML = '';
    $('#emptyAccounts').style.display = (accounts.length || cards.length) ? 'none' : 'block';
    accounts.forEach(acc=>{
      const row = document.createElement('div');
      row.className = 'account-row';
      row.innerHTML = `
        <span class="settings-icon">🏛️</span>
        <span class="acc-name">${escapeHtml(acc.name)}</span>
        <span class="acc-balance">${fmt(acc.balance)}</span>
        <button class="icon-btn" data-action="edit-account" title="Edit balance">✎</button>
        <button class="icon-btn" data-action="del-account" title="Remove account">✕</button>
      `;
      row.querySelector('[data-action="edit-account"]').addEventListener('click', ()=>{
        const balanceStr = prompt('New balance for "' + acc.name + '" (' + profile.currency + ')', acc.balance);
        if(balanceStr===null) return;
        const balance = Number(balanceStr);
        if(!Number.isFinite(balance)){ showToast('Invalid balance'); return; }
        acc.balance = balance;
        saveAccounts(); renderWallet();
        showToast('Account balance updated');
      });
      row.querySelector('[data-action="del-account"]').addEventListener('click', ()=>{
        const linked = entries.filter(e=>e.accountId===acc.id);
        const msg = linked.length
          ? `Remove "${acc.name}"? ${linked.length} linked entr${linked.length===1?'y':'ies'} will stay in your ledger but will no longer be linked to an account.`
          : `Remove "${acc.name}"?`;
        if(!confirm(msg)) return;
        entries.forEach(e=>{ if(e.accountId===acc.id) delete e.accountId; });
        accounts = accounts.filter(a=>a.id!==acc.id);
        saveEntries(); saveAccounts(); renderAll();
        showToast('Account removed');
      });
      accList.appendChild(row);
    });
    cards.forEach(card=>{
      const row = document.createElement('div');
      row.className = 'account-row from-card';
      row.innerHTML = `
        <span class="settings-icon">💳</span>
        <span class="acc-name">${escapeHtml(card.name)}<span class="acc-tag">via card</span></span>
        <span class="acc-balance">${fmt(card.balance)}</span>
        <span class="icon-btn linked-note" title="Managed from My Cards above">🔗</span>
      `;
      accList.appendChild(row);
    });

    // recent activity — last 6 transactions overall
    const list = $('#recentActivityList');
    list.innerHTML = '';
    const recent = entries.slice().sort((a,b)=> new Date(b.date)-new Date(a.date) || b.createdAt-a.createdAt).slice(0,6);
    $('#emptyActivity').style.display = recent.length ? 'none' : 'block';
    recent.forEach(e=> list.appendChild(buildActivityLi(e)));
  }

  $('#addCardBtn').addEventListener('click', ()=>{
    const name = prompt('Card name (e.g. HDFC Visa)');
    if(name===null || !name.trim()){ if(name!==null) showToast('Please enter a card name'); return; }
    const trimmedName = name.trim();
    const clashesWithAccount = accounts.some(a=> a.name.trim().toLowerCase() === trimmedName.toLowerCase());
    if(clashesWithAccount){
      const proceed = confirm(`You already have an account named "${trimmedName}". This card will show up separately in Accounts too — add it anyway?`);
      if(!proceed) return;
    }
    let last4 = prompt('Last 4 digits');
    if(last4===null) return;
    last4 = (last4.match(/\d/g)||[]).slice(-4).join('').padStart(4,'0');
    const balanceStr = prompt('Card balance (' + profile.currency + ')');
    if(balanceStr===null) return;
    const balance = Number(balanceStr);
    if(!Number.isFinite(balance)){ showToast('Invalid balance'); return; }
    cards.push({ id:uid(), name:trimmedName, last4, balance, createdAt:Date.now() });
    saveCards(); renderWallet();
    showToast('Card added');
  });

  $('#addAccountBtn').addEventListener('click', ()=>{
    const name = prompt('Account name (e.g. Savings Account)');
    if(name===null || !name.trim()){ if(name!==null) showToast('Please enter an account name'); return; }
    const trimmed = name.trim();
    const clashesWithCard = cards.some(c=> c.name.trim().toLowerCase() === trimmed.toLowerCase());
    if(clashesWithCard){
      const proceed = confirm(`"${trimmed}" is already one of your cards, and cards automatically show up in Accounts. Add it as a separate account anyway?`);
      if(!proceed) return;
    }
    const balanceStr = prompt('Account balance (' + profile.currency + ')');
    if(balanceStr===null) return;
    const balance = Number(balanceStr);
    if(!Number.isFinite(balance)){ showToast('Invalid balance'); return; }
    accounts.push({ id:uid(), name:trimmed, balance, createdAt:Date.now() });
    saveAccounts(); renderWallet();
    showToast('Account added');
  });

  // ---------- settings tab ----------
  function renderSettings(){
    const initial = (profile.name || 'A').trim().slice(0,1).toUpperCase() || 'A';
    $('#settingsAvatar').textContent = initial;
    $('#settingsName').textContent = profile.name || '';
    $('#settingsEmail').textContent = profile.email || '';
    $('#currencyValue').textContent = `${profile.currencyCode} (${profile.currency})`;
    $('#startWeekValue').textContent = profile.startWeek;
    $('#alertsToggle').checked = !!profile.alerts;
  }

  function editProfile(){
    const name = prompt('Your name', profile.name);
    if(name===null) return;
    const email = prompt('Your email', profile.email);
    if(email===null) return;
    if(!name.trim()){ showToast('Name cannot be empty'); return; }
    profile.name = name.trim();
    profile.email = email.trim();
    saveProfile(); renderWelcome(); renderSettings();
    showToast('Profile updated');
  }
  $('#editProfileBtn').addEventListener('click', editProfile);
  $('#personalDetailsRow').addEventListener('click', editProfile);

  $('#currencyRow').addEventListener('click', ()=>{
    const codes = Object.keys(CURRENCIES);
    const choice = prompt(`Currency code (${codes.join(', ')})`, profile.currencyCode);
    if(choice===null) return;
    const code = choice.trim().toUpperCase();
    if(!CURRENCIES[code]){ showToast('Unknown currency code'); return; }
    profile.currencyCode = code;
    profile.currency = CURRENCIES[code];
    saveProfile();
    renderSettings(); renderAll();
    showToast('Currency updated');
  });

  $('#startWeekRow').addEventListener('click', ()=>{
    profile.startWeek = profile.startWeek === 'Monday' ? 'Sunday' : 'Monday';
    saveProfile(); renderSettings();
    showToast('Start of week set to ' + profile.startWeek);
  });

  $('#alertsToggle').addEventListener('change', function(){
    profile.alerts = this.checked;
    saveProfile();
    showToast('Expense alerts ' + (this.checked ? 'enabled' : 'disabled'));
  });

  function renderAll(){
    populateFilterCategory();
    populateWalletSelect();
    renderStats();
    renderLedger();
    renderWelcome();
    if(document.getElementById('tab-insights').classList.contains('active')) renderInsights();
    if(document.getElementById('tab-budgets').classList.contains('active')) renderBudgets();
    if(document.getElementById('tab-loans').classList.contains('active')) renderLoans();
    if(document.getElementById('tab-wallet').classList.contains('active')) renderWallet();
    if(document.getElementById('tab-settings').classList.contains('active')) renderSettings();
  }

  // ---------- first-time onboarding ----------
  let obStep = 1;
  const OB_STEPS = 3;

  function obShowStep(n){
    obStep = n;
    document.querySelectorAll('.onboarding-step').forEach(el=>{
      el.classList.toggle('active', Number(el.dataset.step) === n);
    });
    document.querySelectorAll('.ob-dot').forEach(dot=>{
      const s = Number(dot.dataset.step);
      dot.classList.toggle('active', s === n);
      dot.classList.toggle('done', s < n);
    });
  }

  function initOnboardingGate(){
    if(profile.onboarded){
      document.body.classList.remove('onboarding-active');
      return;
    }
    document.body.classList.add('onboarding-active');
    obShowStep(1);
    $('#obName').focus();
  }

  $('#obNext1').addEventListener('click', ()=>{
    const name = $('#obName').value.trim();
    const email = $('#obEmail').value.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if(!name || !emailOk){
      $('#obError1').style.display = 'block';
      return;
    }
    $('#obError1').style.display = 'none';
    obShowStep(2);
    $('#obPassword').focus();
  });

  $('#obBack2').addEventListener('click', ()=> obShowStep(1));

  $('#obNext2').addEventListener('click', ()=>{
    const pw = $('#obPassword').value;
    const pw2 = $('#obPasswordConfirm').value;
    if(pw.length < 6 || pw !== pw2){
      $('#obError2').style.display = 'block';
      return;
    }
    $('#obError2').style.display = 'none';
    obShowStep(3);
  });

  $('#obBack3').addEventListener('click', ()=> obShowStep(2));

  $('#obFinish').addEventListener('click', ()=>{
    profile.name = $('#obName').value.trim();
    profile.email = $('#obEmail').value.trim();
    profile.password = $('#obPassword').value;
    profile.biometric = $('#obBiometric').checked;
    profile.onboarded = true;
    saveProfile();
    document.body.classList.remove('onboarding-active');
    renderWelcome();
    renderSettings();
    showToast('Welcome, ' + (profile.name || 'there') + '!');
  });

  populateCategorySelect();
  loadAll().then(initOnboardingGate);
})();