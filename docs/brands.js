(() => {
  'use strict';
  const root = document.getElementById('brands');
  if (!root) return;

  const dimensions = ['文字', '图形', '组合'];
  // null 表示不参与判定。数值 0 仍是有效的阈值。
  const brands = [
    { name: 'LV', limits: [0.8, 0.9, 0.92] },
    { name: '飞利浦', limits: [0.85, null, null] },
    { name: '澄屿', limits: [null, 0.78, 0.9] },
    { name: '森涧', limits: [0.88, 0.85, null] },
    { name: '朔与', limits: [null, null, 0.95] }
  ];
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const display = value => Number(value.toFixed(2)) === value ? value.toFixed(2) : String(value);
  const title = { add: '新增品牌', edit: '编辑品牌阈值', test: '相似度试算' };
  const pageSize = 10;
  let page = 1;

  let nextId = 10001;
  const selected = new Set();
  const meta = [
    ['国际品牌','LV','是'],['国际品牌','PH','否'],['国内品牌','澄','是'],['国内品牌','','否'],['国内品牌','朔','否']
  ];
  brands.forEach((b,i)=>{
    const [type,logo,risk]=meta[i];
    Object.assign(b,{id:nextId++,type,logo,risk});
  });
  const paths = [
    '服饰箱包/箱包/女包/单肩包','服饰箱包/箱包/女包/手提包','服饰箱包/箱包/男包/公文包',
    '服饰箱包/服装/上衣/衬衫','服饰箱包/鞋子/女鞋/单鞋','珠宝配饰/首饰/项链/吊坠项链',
    '美妆个护/香水/女士香水/淡香水','家居/家纺/床品/床单','家用电器/个护电器/剃须刀/电动剃须刀',
    '家用电器/厨房电器/咖啡机/胶囊咖啡机','办公文具/书写工具/中性笔/按动中性笔',
    '运动户外/运动鞋/跑鞋/慢跑鞋'
  ];
  const categories=[...new Set(paths.flatMap(path=>path.split('/').map((_,i,a)=>a.slice(0,i+1).join('/'))))];

  const label=key=>key.split('/').length+'级 · '+key.replaceAll('/',' › ');
  const options=key=>pickerPaths.map(c=>`<option value="${c}" ${key===c?'selected':''}>${label(c)}</option>`).join('');
  const origin=(source,key)=>!source?'未配置 · 默认通过':source===key?'本级配置':'继承 '+label(source);
  const short=key=>key.split('/').at(-1);
  const tags=keys=>keys.map(k=>`<span class="cat-tag" title="${label(k)}">${short(k)}</span>`).join('');
  const defaults=[
    ['服饰箱包/箱包','珠宝配饰/首饰','服饰箱包/鞋子','服饰箱包/服装'],
    ['家用电器'],['家居'],['办公文具'],['运动户外']
  ];
  brands.forEach((b,i)=>{
    const groups=[{keys:defaults[i],limits:b.limits}];
    if(!i) groups.push({keys:['美妆个护/香水','家居'],limits:[0.75,0.82,0.88]});
    b.active=i!==4;
    Object.assign(b,Rules.groupState(groups));
    delete b.limits;
  });
  const stateText=active=>active?'生效':'失效';
  const stateBadge=active=>`<span class="badge ${active?'badge-active':'badge-inactive'}">${stateText(active)}</span>`;
  function groupControl(brand,index,j,keys){
    const active=!brand.inactive.has(keys[0]);
    return `<div class="state-tools">${stateBadge(active)}
      <button class="button button-text" data-brand="toggle-group" data-i="${index}" data-group="${j}"
        aria-label="${stateText(!active)} ${escape(brand.name)} 规则 ${j+1}">${stateText(!active)}</button></div>
      ${active&&!brand.active?'<small class="brand-note">品牌失效，暂停执行</small>':''}`;
  }
  root.innerHTML = `
    <div class="panel brand-filters">
      <div class="filter-grid">
        <label class="field">品牌名称<input type="search" placeholder="输入品牌名称"></label>
        <label class="field">品牌 ID<input id="bid" placeholder="多个 ID 用逗号分隔"></label>
        <label class="field">类型<select id="btype"><option value="">全部</option><option>国内品牌</option><option>国际品牌</option></select></label>
        <label class="field">LOGO<select id="blogo"><option value="">全部</option><option>有 LOGO</option><option>无 LOGO</option></select></label>
        <label class="field">高危<select id="brisk"><option value="">全部</option><option>是</option><option>否</option></select></label>
        <label class="field">品牌状态<select id="brand-status"><option value="">全部</option><option>生效</option><option>失效</option></select></label>
        <button class="button" data-brand="reset">重置筛选</button>
      </div>
    </div>
    <div class="panel">
      <div class="panel-header">
        <div><div class="actions"><h2>品牌阈值</h2><span class="count"></span></div>
        <p class="brand-note">品牌和规则均生效时才执行。优先匹配最细的生效类目，无匹配时默认通过。</p></div>
        <div class="actions">
          <span id="picked"></span><button class="button button-text" data-brand="clear">清空</button>
          <button class="button" data-brand="batch">批量修改</button>
          <button class="button" data-brand="import">表格导入</button>
          <button class="button button-primary" data-brand="add">＋ 新增品牌</button>
        </div>
      </div>
      <div class="table-scroll" tabindex="0">
        <table><thead><tr><th style="width:40px"><input type="checkbox" id="pick-page" aria-label="全选当前页"></th>
          <th>品牌 ID</th><th style="width:74px">LOGO</th><th>品牌名称</th><th>类型</th><th style="width:60px">高危</th><th style="width:82px">品牌状态</th><th style="width:20%">适用类目</th><th style="width:122px">规则状态</th>
          ${dimensions.map(d=>`<th class="numeric">${d}相似度</th>`).join('')}<th class="action-cell">品牌操作</th>
        </tr></thead><tbody></tbody></table>
      </div>
      <div class="panel-footer"><span>— 表示该维度不参与判断</span><span class="brand-message feedback" role="status"></span><div class="pagination"></div></div>
    </div>
    <dialog aria-labelledby="brand-title"></dialog>`;
  const find = selector => root.querySelector(selector);
  const dialog = find('dialog');
  const filters = [...root.querySelectorAll('.brand-filters input,.brand-filters select')];
  let visible=[];
  function resetFilters(){
    filters.forEach(el=>el.value='');
    page=1;
  }
  function updateSelection(){
    const n=visible.filter(b=>selected.has(b.id)).length;
    const all=find('#pick-page');
    all.disabled=!visible.length;
    all.checked=!!n && n===visible.length;
    all.indeterminate=n>0&&n<visible.length;
    find('#picked').textContent='已选 '+selected.size+' 项';
    find('[data-brand="batch"]').disabled=!selected.size;
    find('[data-brand="clear"]').hidden=!selected.size;
  }
  function render(message = '') {
    const [key,ids,type,logo,risk,status]=filters.map(el=>el.value.trim());
    const wanted=ids.split(/[\s,，;；、]+/);
    const rows=brands.map((b,i)=>({...b,i})).filter(b=>
      b.name.toLowerCase().includes(key.toLowerCase()) && (!ids||wanted.includes(String(b.id))) &&
      (!type||b.type===type)&&(!logo||Boolean(b.logo)===(logo==='有 LOGO'))&&(!risk||b.risk===risk)&&(!status||stateText(b.active)===status));
    const pages = Math.ceil(rows.length / pageSize) || 1;
    page = Math.max(1, Math.min(page, pages));
    find('.count').textContent = rows.length;
    find('.brand-message').textContent = message;
    visible=rows.slice((page-1)*pageSize,page*pageSize);
    find('tbody').innerHTML=visible.map(({name,config,i,id,logo,type,risk,active})=>{
      const groups=Rules.brandGroups(config);
      const span='rowspan="'+(groups.length||1)+'"';
      const info=`<td ${span}><input type="checkbox" data-pick="${id}" aria-label="选择 ${escape(name)}" ${selected.has(id)?'checked':''}></td>
        <td ${span}>${id}</td><td ${span}>${logo?`<span class="brand-mark mark-${id%4}">${escape(logo)}</span>`:'—'}</td>
        <td ${span}><strong>${escape(name)}</strong></td><td ${span}>${type}</td>
        <td ${span}><span class="badge ${risk==='是'?'risk-high':'badge-inactive'}">${risk}</span></td><td ${span}>${stateBadge(active)}</td>`;
      const actions=`<td ${span} class="action-cell"><div class="actions">
        <button class="button button-edit" data-brand="edit" data-i="${i}">配置阈值</button>
        <button class="button button-text" data-brand="test" data-i="${i}">试算</button>
        <button class="button button-text" data-brand="toggle-brand" data-i="${i}" aria-label="${stateText(!active)}品牌 ${escape(name)}">${stateText(!active)}</button></div></td>`;
      if(!groups.length)return '<tr>'+info+'<td colspan="5">未配置 · 默认通过</td>'+actions+'</tr>';
      return groups.map(({keys,limits},j)=>`<tr>${j?'':info}<td>${tags(keys)}</td><td>${groupControl(brands[i],i,j,keys)}</td>
        ${limits.map(n=>`<td class="numeric brand-value">${n===null?'—':'≤ '+display(n)}</td>`).join('')}
        ${j?'':actions}</tr>`).join('');
    }).join('') || '<tr><td class="empty-state" colspan="13">无匹配品牌，请调整筛选条件或新增品牌</td></tr>';
    updateSelection();
    find('.pagination').innerHTML=`<button class="button" data-brand="prev" ${page===1?'disabled':''}>上一页</button>
      第 ${page} / ${pages} 页 <button class="button" data-brand="next" ${page===pages?'disabled':''}>下一页</button>`;
  }
  filters.forEach(el=>el.oninput=()=>{page=1;selected.clear();render();});
  root.onchange=e=>{
    const el=e.target;
    if(el.id==='pick-page'){
      visible.forEach(b=>el.checked?selected.add(b.id):selected.delete(b.id));
      render();
    } else if(el.dataset.pick){
      const id=Number(el.dataset.pick);
      el.checked?selected.add(id):selected.delete(id);
      updateSelection();
    }
  };
  function metadata(b){
    return `<div class="bmeta">
      <label class="field">品牌 ID（自动生成）<input readonly value="${b.id||nextId}"></label>
      <label class="field">类型<select name="kind"><option>国内品牌</option><option ${b.type==='国际品牌'?'selected':''}>国际品牌</option></select></label>
      <label class="field">高危<select name="risk"><option>否</option><option ${b.risk==='是'?'selected':''}>是</option></select></label>
      <label class="field">LOGO 示意字样<input name="mark" maxlength="3" placeholder="留空表示无" value="${escape(b.logo||'')}"></label></div>`;
  }

  function bulk(importing){
    const targets=brands.filter(b=>selected.has(b.id));
    dialog.classList.add('bwide');
    dialog.addEventListener('close',()=>dialog.classList.remove('bwide'),{once:true});
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="brand-title">${importing?'表格导入 · 批量修改阈值':'批量修改 · 已选 '+targets.length+' 个品牌'}</h2></div>
      <div class="confirm-body">
        <div class="scope-info">按品牌修改其所有已配置的规则，保留各组类目和两级状态。未配置规则的品牌请先单独配置。</div>
        ${importing?`<div class="actions"><button class="button" id="download-sheet">下载 CSV 模板</button><input type="file" accept=".xlsx,.csv" aria-label="选择文件"></div>
        <p>按文件中的品牌 ID 更新，不受列表勾选限制。支持单工作表 XLSX 或 UTF-8 CSV，最大 5 MB。</p>
        <p class="brand-note">模板带出${targets.length?'已选':'全部'}品牌 ID。阈值填 0～1，留空保留原值，填“不参与”关闭对应维度。</p>`:
        dimensions.map(d=>`<div class="bchange"><strong>${d}相似度</strong><label class="field"><select aria-label="${d}修改方式"><option>保持不变</option><option>设置阈值</option><option>不参与</option></select></label><label class="field"><input disabled aria-label="${d}阈值" placeholder="0～1"></label></div>`).join('')}
        <div id="bsummary" role="status"></div><div class="table-scroll" id="bpreview"></div>
      </div>
      <div class="dialog-actions"><button class="button" data-brand="cancel">取消</button><button id="bapply" class="button button-primary" disabled>确认修改</button></div>`;
    const summary=find('#bsummary'), preview=find('#bpreview'), apply=find('#bapply');
    let plan=[],version=0;
    function clear(message=''){
      apply.disabled=true;
      plan=[];
      summary.textContent=message;
      preview.innerHTML='';
    }
    const show=n=>n==null?'不参与':display(n);
    function inspect(rows){
      clear();
      try{
        const byLine=new Map(rows.slice(1).map((row,i)=>[row.num||i+2,row]));
        plan=BrandSheet.plan(rows,brands.map(b=>({...b,limits:b.config.values().next().value||[null,null,null]}))).flatMap(p=>{
          if(!p.brand)return [p];
          const groups=Rules.brandGroups(p.brand.config);
          if(!groups.length)return [{...p,error:'请先配置类目'}];
          return groups.map(({keys,limits})=>{
            const brand={...p.brand,limits};
            const row=byLine.get(p.num);
            const next=BrandSheet.plan([rows[0],row],[brand])[0];
            return {...next,keys,num:p.num,error:p.error||next.error};
          });
        });
        const errors=plan.filter(p=>p.error).length;
        summary.textContent='共 '+plan.length+' 条，'+(errors?errors+' 条错误，请全部修正后再提交':'校验通过，确认后生效');
        preview.innerHTML='<table><thead><tr><th>行号</th><th>品牌 ID</th><th>品牌及类目</th>'+dimensions.map(d=>'<th>'+d+'（原 → 新）</th>').join('')+'<th>校验结果</th></tr></thead><tbody>'+
          plan.map(p=>'<tr><td>'+p.num+'</td><td>'+escape(p.id)+'</td><td>'+escape(p.brand?.name||'—')+'<br>'+tags(p.keys||[])+'</td>'+
          p.limits.map((n,k)=>'<td>'+(p.error?'—':p.brand.limits[k]===n?show(n):show(p.brand.limits[k])+' → <b>'+show(n)+'</b>')+'</td>').join('')+
          '<td class="'+(p.error?'feedback-error':'feedback')+'">'+(p.error||'通过')+'</td></tr>').join('')+'</tbody></table>';
        apply.disabled=!!errors;
      }catch(err){clear(err.message);}
    }
    if(importing){
      find('#download-sheet').onclick=()=>{
        const data=[BrandSheet.headers,...(targets.length?targets:brands).map(b=>[b.id,'','',''])];
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob(['\ufeff'+data.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
        link.download='品牌阈值导入模板.csv';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      };
      find('dialog input').onchange=async e=>{
        const ticket=++version, file=e.target.files[0];
        clear(file?'正在校验…':'');
        if(!file)return;
        try{
          const rows=await BrandSheet.read(file);
          if(ticket===version) inspect(rows);
        }catch(err){if(ticket===version)clear(err.message);}
      };
    }else{
      dialog.oninput=()=>{
        const changes=Array.from(dialog.querySelectorAll('.bchange'),line=>{
          const mode=line.querySelector('select').value,input=line.querySelector('input');
          input.disabled=mode!=='设置阈值';
          return input.disabled?mode:(input.value.trim()||'待填写');
        });
        if(changes.every(x=>x==='保持不变')) return clear('请选择要修改的维度');
        if(changes.includes('待填写')) return clear('请填写阈值');
        inspect([BrandSheet.headers,...targets.map(b=>[b.id,...changes])]);
      };
      clear('请选择要修改的维度');
      dialog.addEventListener('close',()=>dialog.oninput=null,{once:true});
    }
    apply.onclick=()=>{
      if(apply.disabled||!plan.length)return;
      plan.forEach(p=>p.keys.forEach(key=>p.brand.config.set(key,p.limits)));
      selected.clear();
      dialog.close();
      render('已更新 '+new Set(plan.map(p=>p.id)).size+' 个品牌，共 '+plan.length+' 套规则');
    };
    if(!dialog.open) dialog.showModal();
  }
  // Demo 类目编号，仅用于选择器。保存仍使用类目完整路径。
  const sampleIds=new Map([
    ['服饰箱包/鞋子','6138'],['珠宝配饰/首饰','6142'],['服饰箱包/箱包','6144'],
    ['运动户外','6131'],['家居','6130'],['服饰箱包/装扮配件','8813'],
    ['假发','6147'],['家装建材','6129']
  ]);
  const pickerPaths=[...new Set([...categories,...sampleIds.keys()])];
  const catIds=new Map(pickerPaths.map((key,i)=>[key,sampleIds.get(key)||String(9001+i)]));
  const byId=new Map([...catIds].map(([key,id])=>[id,key]));
  function parseCategoryIds(value){
    const ids=[...new Set(value.split(/[\s,，、;；]+/).filter(Boolean))];
    return {valid:ids.filter(id=>byId.has(id)),invalid:ids.filter(id=>!byId.has(id))};
  }
  function bindPicker(card){
    const get=selector=>card.querySelector(selector);
    const boxes=[...card.querySelectorAll('.cat-picks input')];
    const input=get('.cat-batch textarea');
    const error=get('.cat-warning');
    const tabs=[...card.querySelectorAll('.cat-tabs button')];
    const search=get('input[type=search]');
    function sync(fromText=false){
      const keys=boxes.filter(b=>b.checked).map(b=>b.value);
      get('.cat-summary').innerHTML=tags(keys)||'请选择（可多选）';
      get('.cat-count').textContent='已选类目（'+keys.length+'）';
      get('.cat-picked').innerHTML=keys.map(key=>`<button type="button" class="cat-tag" title="${label(key)}" data-cat="${catIds.get(key)}" aria-label="移除${short(key)}">${short(key)} (${catIds.get(key)})　×</button>`).join('')||'<span class="brand-note">暂未选择类目</span>';
      const invalid=parseCategoryIds(input.value).invalid;
      if(!fromText) input.value=[...keys.map(k=>catIds.get(k)),...invalid].join(',');
      error.textContent=invalid.length?'无法识别的类目 ID：'+invalid.join('、'):'';
      get('.cat-clear').disabled=!keys.length&&!invalid.length;
    }
    function mode(batch){
      get('.cat-batch').hidden=!batch;
      get('.cat-manual').hidden=batch;
      tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===0?batch:!batch)));
    }
    tabs[0].onclick=()=>mode(true);
    tabs[1].onclick=()=>mode(false);
    input.oninput=()=>{
      const ids=new Set(parseCategoryIds(input.value).valid);
      boxes.forEach(b=>b.checked=ids.has(catIds.get(b.value)));
      sync(true);
    };
    input.onblur=()=>{
      const {valid,invalid}=parseCategoryIds(input.value);
      input.value=[...valid,...invalid].join(',');
    };
    get('.cat-picks').onchange=()=>sync();
    get('.cat-picked').onclick=e=>{
      const id=e.target.closest('button')?.dataset.cat;
      if(!id)return;
      boxes.find(b=>b.value===byId.get(id)).checked=false;
      sync();
    };
    get('.cat-clear').onclick=()=>{input.value='';input.oninput();};
    search.oninput=()=>{
      boxes.forEach(b=>b.parentElement.hidden=!b.parentElement.textContent.includes(search.value.trim()));
      get('.cat-empty').hidden=boxes.some(b=>!b.parentElement.hidden);
    };
    search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();};
    get('details').ontoggle=()=>get('.pick-link').textContent=get('details').open?'收起类目':'选择类目';
    mode(false);
    sync();
  }
  function ruleCard({keys=[],limits=[null,null,null],active=true}={}){
    const card=document.createElement('section');
    card.className='rule-card';
    card.innerHTML=`<div class="actions"><strong></strong><div class="state-tools"><label>规则状态 <select class="rule-status"><option value="yes">生效</option><option value="no" ${active?'':'selected'}>失效</option></select></label>
      ${keys.length?'':'<button type="button" class="button button-text">取消新增</button>'}</div></div>
      <details class="cat-select" ${keys.length?'':'open'}>
        <summary>适用类目<span class="cat-summary"></span><span class="pick-link">${keys.length?'选择类目':'收起类目'}</span></summary>
        <div class="cat-columns">
          <div class="cat-side">
            <div class="cat-tabs"><button type="button">批量</button><button type="button">手动</button></div>
            <div class="cat-manual">
              <div class="field"><input type="search" placeholder="搜索类目 ID、名称或路径"></div>
              <div class="cat-picks">${pickerPaths.map(c=>`<label style="padding-left:${8+12*(c.split('/').length-1)}px"><input type="checkbox" value="${c}" ${keys.includes(c)?'checked':''}>${label(c)} (${catIds.get(c)})</label>`).join('')}
                <p class="brand-note cat-empty" hidden>未找到匹配类目</p>
              </div>
            </div>
            <div class="cat-batch"><label class="field">批量输入类目 ID<textarea rows="6" placeholder="例如 6138,6142,6144"></textarea></label>
              <p class="brand-note">逗号、空格或换行分隔。输入框内容即本组全部选择，重复 ID 自动去重。</p>
            </div>
          </div>
          <div class="cat-side"><div class="cat-head"><span class="cat-count"></span><button type="button" class="button button-text cat-clear">清空</button></div>
            <div class="cat-picked"></div>
          </div>
        </div>
        <p class="cat-warning feedback-error" role="alert"></p>
      </details>
      <div class="limit-grid">${dimensions.map((d,i)=>`<div class="actions"><label><input type="checkbox" ${limits[i]===null?'':'checked'}>${d}相似度</label> ≤
        <label class="field"><input aria-label="${d}阈值" inputmode="decimal" placeholder="0～1" value="${limits[i]??''}" ${limits[i]===null?'disabled':''}></label></div>`).join('')}</div>`;
    bindPicker(card);
    card.querySelectorAll('.limit-grid input[type=checkbox]').forEach(box=>{
      box.onchange=()=>box.closest('.actions').querySelector('.field input').disabled=!box.checked;
    });
    if(!keys.length)card.querySelector('button').onclick=()=>{card.remove();renumber();};
    return card;
  }
  function chosen(card){
    const invalid=card.querySelector('.cat-warning').textContent;
    if(invalid){
      card.querySelector('details').open=true;
      card.querySelector('.cat-tabs button').click();
      card.querySelector('.cat-batch textarea').focus();
      throw Error('请修正无法识别的类目 ID');
    }
    return Array.from(card.querySelectorAll('.cat-picks input:checked'),el=>el.value);
  }
  function renumber(){
    const cards=dialog.querySelectorAll('.rule-card');
    cards.forEach((card,i)=>card.querySelector('strong').textContent='规则 '+(i+1));
    find('#no-group').hidden=!!cards.length;
  }
  function open(action,index){
    const brand=brands[index];
    const test=action==='test';
    const name=escape(brand?.name||'');
    const body=test?`
      <label class="field">商品类目<select id="trial-category">${options(brand.config.keys().next().value||categories[0])}</select></label>
      <div class="scope-info"></div>
      ${dimensions.map(d=>`<div class="brand-line"><label>${d}相似度</label><div class="field"><input aria-label="${d}分数" inputmode="decimal" placeholder="0～1"></div><span class="brand-note"></span></div>`).join('')}`:`
      <label class="field">品牌名称<input name="brandName" maxlength="80" value="${name}" placeholder="请输入品牌名称"></label>
      ${metadata(brand||{})}
      <div class="actions"><h2>类目阈值规则</h2><button class="button button-text" type="button" id="more-group">＋ 添加一套规则</button></div>
      <p class="brand-note">一套规则可选择多个一至四级类目。同一类目只能选一次，父子类目同时命中时优先使用子类目规则。</p>
      <div id="group-list"></div><p id="no-group" class="scope-info">未设置规则，保存后该品牌所有类目默认通过。</p>`;
    dialog.classList.toggle('group-editor',!test);
    dialog.innerHTML=`<form><div class="dialog-heading"><h2 id="brand-title">${title[action]}${brand?' · '+name:''}</h2></div>
      <div class="confirm-body">${body}</div><div class="dialog-actions">
      <span role="status" class="feedback-error"></span>
      <button class="button" type="button" data-brand="cancel">${test?'关闭':'取消'}</button>
      <button class="button button-primary" type="submit">${test?'开始试算':'保存全部规则'}</button></div></form>`;
    dialog.addEventListener('close',()=>dialog.classList.remove('group-editor'),{once:true});
    const form=find('dialog form'), msg=form.querySelector('[role=status]');
    form.oninput=()=>msg.textContent='';
    let current;
    if(test){
      const select=find('#trial-category');
      const refresh=()=>{
        current=Rules.effectiveRule(brand,select.value);
        find('dialog .scope-info').textContent=current.reason||origin(current.source,select.value);
        form.querySelectorAll('.brand-line').forEach((line,i)=>{
          const n=current.limits[i];
          line.querySelector('input').disabled=n===null;
          line.querySelector('span').textContent=n===null?'不参与':'阈值 ≤ '+display(n);
        });
        form.querySelector('[type=submit]').disabled=!current.source;
        msg.className='feedback';
        msg.textContent=current.source?'':'品牌审核默认通过';
      };
      select.onchange=refresh;
      refresh();
    }else{
      const list=find('#group-list');
      const append=group=>{list.append(ruleCard(group));renumber();};
      if(brand) Rules.brandGroups(brand.config).forEach(g=>append({...g,active:!brand.inactive.has(g.keys[0])}));
      else append();
      renumber();
      find('#more-group').onclick=()=>{
        append();
        list.lastElementChild.querySelector('summary').focus();
      };
    }
    form.onsubmit=e=>{
      e.preventDefault();
      msg.className='feedback-error';
      try{
        if(test){
          const scores=Array.from(form.querySelectorAll('.brand-line input'),el=>el.disabled?null:el.value.trim()?Number(el.value):NaN);
          const over=Rules.exceeded(current.limits,scores);
          msg.className=over.length?'feedback-error':'feedback';
          msg.textContent=over.length?'不通过 · '+over.map(i=>dimensions[i]+' '+scores[i]+' > '+current.limits[i]).join('，'):'品牌审核通过';
          return;
        }
        {
          const fields=form.elements;
          const name=fields.brandName.value.trim();
          if(!name) throw Error('请填写品牌名称');
          if(brands.some(b=>b!==brand&&b.name.toLowerCase()===name.toLowerCase()))throw Error('品牌名称重复');
          const state=Rules.groupState(Array.from(form.querySelectorAll('.rule-card'),card=>({
            keys:chosen(card),active:card.querySelector('.rule-status').value==='yes',limits:Array.from(card.querySelectorAll('.limit-grid .field input'),el=>
              el.disabled?null:/^(?:0?\.\d+|0|1(?:\.0+)?)$/.test(el.value.trim())?Number(el.value):NaN)
          })));
          const data={name,...state,type:fields.kind.value,risk:fields.risk.value,logo:fields.mark.value.trim()};
          if(brand)Object.assign(brand,data);
          else {brands.unshift({id:nextId++,active:true,...data});resetFilters();}
        }
        selected.clear();
        dialog.close();
        render('品牌规则已保存');
      }catch(err){msg.textContent=err.message;}
    };
    dialog.showModal();
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('[data-brand]');
    if (!button) return;
    const action = button.dataset.brand;
    if(action==='toggle-brand'||action==='toggle-group'){
      const brand=brands[Number(button.dataset.i)];
      const group=action==='toggle-group';
      let active;
      if(group){
        const {keys}=Rules.brandGroups(brand.config)[Number(button.dataset.group)];
        Rules.toggleGroup(brand,keys);
        active=!brand.inactive.has(keys[0]);
      }else{
        brand.active=!brand.active;
        active=brand.active;
        selected.delete(brand.id);
      }
      const suffix=group&&!brand.active?'，品牌失效期间不执行':'';
      render(brand.name+(group?' · 规则 '+(Number(button.dataset.group)+1):' · 品牌')+'已'+stateText(active)+suffix);
      const selector=`[data-brand="${action}"][data-i="${button.dataset.i}"]`+(group?`[data-group="${button.dataset.group}"]`:'');
      (find(selector)||find('#brand-status')).focus();
      return;
    }
    if(action==='reset'){resetFilters();selected.clear();return render();}
    if(action==='clear'){selected.clear();return render();}
    if(action==='batch'||action==='import')return bulk(action==='import');
    if (action === 'cancel') return dialog.close();
    if (action === 'prev' || action === 'next') {
      page += action === 'prev' ? -1 : 1;
      render();
      (find(`[data-brand="${action}"]:enabled`) || find('.pagination button:enabled'))?.focus();
    } else open(action, Number(button.dataset.i));
  });
  render();
})();
