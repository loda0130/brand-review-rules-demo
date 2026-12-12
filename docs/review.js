(() => {
  const $ = id => document.getElementById(id);
  const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const leaf = (field, values, mode='any') => ({field,values:values.split(' '),mode});
  const and = (...children) => ({op:'and',not:false,children});
  const or = (...children) => ({op:'or',not:false,children});
  const rule = (priority,name,root,enter=true,enabled=true) => ({priority,name,root,enter,enabled});
  const rules = [
    rule(10,'豁免分组与白名单',or(leaf('group','9001'),leaf('tag','801 802')),false),
    rule(20,'重点分组 · 集运与自发货',and(leaf('type','集运 自发货'),leaf('group','1001 1002'),leaf('tag','500','none'))),
    rule(30,'海外仓重点标签',and(leaf('type','海外仓'),or(leaf('tag','301 302','all'),leaf('group','2001')))),
    rule(40,'跨组店铺专项审核',and(leaf('group','1001'),leaf('group','2002'),leaf('tag','101 102'))),
    rule(50,'新店观察组',and(leaf('tag','701'),leaf('type','集运')),true,false)
  ];
  let page = 1, shop;
  function switchTab() {
    const brands = location.hash === '#brands';
    $('shops').hidden = brands;
    $('brands').hidden = !brands;
    document.querySelectorAll('#switcher a').forEach(a => a.setAttribute('aria-current',a.hash === (brands?'#brands':'#shops')?'page':'false'));
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',switchTab);
  switchTab();

  function condition(n) {
    const result = shop ? (Rules.matches(n,shop)?' pass':' fail') : '';
    if (!n.children) return '<span class="clause'+result+'">'+(shop?(result===' pass'?'✓ ':'✕ '):'')+esc(Rules.text(n))+'</span>';
    const join = '<b class="join">'+n.op.toUpperCase()+'</b>';
    return (n.not?'排除 ':'')+'('+n.children.map(condition).join(join)+')';
  }
  const action = r => r?.enter?'进入专审':'不进入专审';
  function render() {
    rules.sort((a,b) => a.priority-b.priority);
    const winner = shop && Rules.decide(rules,shop);
    const expanded = $('result').querySelector('details')?.open;
    $('result').hidden = !shop;
    if (shop) {
      $('result').innerHTML = '<strong>'+action(winner)+'</strong>　'+(winner?
        '命中「'+esc(winner.name)+'」 · 优先级 '+winner.priority:'未命中任何启用规则，沿用原审核流程')+
        '<details'+(expanded?' open':'')+'><summary>查看全部规则的匹配过程</summary>'+rules.map(r =>
          '<div class="trace"><strong>'+r.priority+'　'+esc(r.name)+'</strong><div>'+condition(r.root)+'</div><span>'+
          (!r.enabled?'已停用':r===winner?'命中生效':Rules.matches(r.root,shop)?'符合，优先级较低':'不符合')+'</span></div>'
        ).join('')+'</details>';
    }
    const q = $('query').value.trim().toLowerCase();
    const list = rules.filter(r => (r.name+' '+Rules.text(r.root)).toLowerCase().includes(q));
    const max = Math.max(1,Math.ceil(list.length/10));
    page = Math.min(max,page);
    $('count').textContent = '共 '+list.length+' 条 · 已启用 '+list.filter(r=>r.enabled).length+' 条';
    $('rows').innerHTML = list.slice(10*(page-1),10*page).map(r =>
      '<tr data-rank="'+r.priority+'" class="'+(winner===r?'winner':'')+'"><td class="numeric">'+r.priority+'</td><td><strong>'+esc(r.name)+'</strong>'+(winner===r?' <span class="badge badge-active">命中</span>':'')+'</td><td>'+condition(r.root)+'</td>'+
      '<td><span class="badge '+(r.enter?'include':'badge-pending')+'">'+action(r)+'</span></td>'+
      '<td><span class="badge '+(r.enabled?'badge-active':'badge-inactive')+'">'+(r.enabled?'已启用':'已停用')+'</span></td>'+
      '<td><div class="tools"><button class="button button-edit">编辑</button><button class="button button-text">'+(r.enabled?'停用':'启用')+'</button><button class="button button-delete">删除</button></div></td></tr>'
    ).join('') || '<tr><td class="empty-state" colspan="6">'+(q?'未找到匹配规则，请调整搜索条件':'暂无店铺规则，请新增规则')+'</td></tr>';
    $('pager').innerHTML = '<button class="button" '+(page===1?'disabled':'')+'>上一页</button> '+page+' / '+max+' <button class="button" '+(page===max?'disabled':'')+'>下一页</button>';
  }
  $('pager').onclick = e => {
    if (e.target.tagName !== 'BUTTON') return;
    page += e.target.textContent === '上一页' ? -1 : 1;
    render();
  };
  $('query').oninput = () => { page=1; render(); };
  function edit(current) {
    const fresh = rule((rules.at(-1)?.priority || 0)+10,'',and({field:'group',values:[],mode:'any'}));
    window.editRule(current || fresh,rules.filter(r=>r!==current).map(r=>r.priority),saved=>{
      if (current) Object.assign(current,saved);
      else rules.push(saved);
      $('query').value='';
      page=1+Math.floor(rules.filter(r=>r.priority<saved.priority).length/10);
      render();
    });
  }
  $('add').onclick = () => edit();
  $('rows').onclick = e => {
    if (e.target.tagName !== 'BUTTON') return;
    const r = rules.find(r=>r.priority===Number(e.target.closest('tr').dataset.rank));
    if (e.target.textContent==='编辑') return edit(r);
    if (e.target.textContent==='删除') {
      const dialog=$('remove');
      dialog.returnValue='';
      dialog.querySelector('.confirm-body').textContent='确认删除「'+r.name+'」？删除后将按剩余规则重新试算。';
      dialog.onclose=()=>{ if (dialog.returnValue==='yes') { rules.splice(rules.indexOf(r),1); render(); } };
      dialog.showModal();
      return;
    }
    r.enabled=!r.enabled;
    render();
    $('rows').querySelector('[data-rank="'+r.priority+'"] .button-text')?.focus();
  };
  function reset() {
    shop=null;
    for (const id of ['tag','group']) $(id).setCustomValidity('');
    render();
  }
  $('trial').onreset = $('trial').oninput = reset;
  $('trial').onsubmit = e => {
    e.preventDefault();
    const input={type:[$('type').value]};
    for (const id of ['tag','group']) {
      try { input[id]=Rules.ids($(id).value); }
      catch (err) { $(id).setCustomValidity(err.message); $(id).reportValidity(); return; }
    }
    shop=input;
    $('query').value='';
    const hit=Rules.decide(rules,shop);
    page=hit?1+Math.floor(rules.indexOf(hit)/10):1;
    render();
  };
  document.querySelectorAll('[data-case]').forEach(btn=>btn.onclick=()=>{
    reset();
    const examples=[['集运','101, 302','1001, 2002'],['自发货','801','1001'],['海外仓','501','3001']];
    [$('type').value,$('tag').value,$('group').value]=examples[btn.dataset.case];
    $('trial').requestSubmit();
  });
  render();
})();
