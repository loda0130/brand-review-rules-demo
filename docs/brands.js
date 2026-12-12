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
  const title = { add: '新增品牌', edit: '编辑品牌阈值', test: '相似度试算', remove: '删除品牌配置' };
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
  root.innerHTML = `
    <div class="panel brand-filters">
      <div class="filter-grid">
        <label class="field">品牌名称<input type="search" placeholder="输入品牌名称"></label>
        <label class="field">品牌 ID<input id="bid" placeholder="多个 ID 用逗号分隔"></label>
        <label class="field">类型<select id="btype"><option value="">全部</option><option>国内品牌</option><option>国际品牌</option></select></label>
        <label class="field">LOGO<select id="blogo"><option value="">全部</option><option>有 LOGO</option><option>无 LOGO</option></select></label>
        <label class="field">高危<select id="brisk"><option value="">全部</option><option>是</option><option>否</option></select></label>
        <button class="button" data-brand="reset">重置筛选</button>
      </div>
    </div>
    <div class="panel">
      <div class="panel-header">
        <div><div class="actions"><h2>品牌阈值</h2><span class="count"></span></div>
        <p class="brand-note">所有参与维度均 ≤ 对应阈值时通过。LOGO 为示意图。</p></div>
        <div class="actions">
          <span id="picked"></span><button class="button button-text" data-brand="clear">清空</button>
          <button class="button" data-brand="batch">批量修改</button>
          <button class="button" data-brand="import">表格导入</button>
          <button class="button button-primary" data-brand="add">＋ 新增品牌</button>
        </div>
      </div>
      <div class="table-scroll" tabindex="0">
        <table><thead><tr><th style="width:40px"><input type="checkbox" id="pick-page" aria-label="全选当前页"></th>
          <th>品牌 ID</th><th style="width:74px">LOGO</th><th>品牌名称</th><th>类型</th><th style="width:70px">高危</th>
          ${dimensions.map(d=>`<th class="numeric">${d}相似度</th>`).join('')}<th class="action-cell">操作</th>
        </tr></thead><tbody></tbody></table>
      </div>
      <div class="panel-footer"><span>— 表示该维度不参与判断</span><span class="brand-message feedback" role="status"></span><div class="pagination"></div></div>
    </div>
    <dialog aria-labelledby="brand-title"></dialog>`;
  const find = selector => root.querySelector(selector);
  const search = find('input[type="search"]');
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
    const [key,ids,type,logo,risk]=filters.map(el=>el.value.trim());
    const wanted=ids.split(/[\s,，;；、]+/);
    const rows=brands.map((b,i)=>({...b,i})).filter(b=>
      b.name.toLowerCase().includes(key.toLowerCase()) && (!ids||wanted.includes(String(b.id))) &&
      (!type||b.type===type)&&(!logo||Boolean(b.logo)===(logo==='有 LOGO'))&&(!risk||b.risk===risk));
    const pages = Math.ceil(rows.length / pageSize) || 1;
    page = Math.max(1, Math.min(page, pages));
    find('.count').textContent = rows.length;
    find('.brand-message').textContent = message;
    visible=rows.slice((page-1)*pageSize,page*pageSize);
    find('tbody').innerHTML = visible.map(({name,limits,i,id,logo,type,risk})=>`
        <tr><td><input type="checkbox" data-pick="${id}" aria-label="选择 ${escape(name)}" ${selected.has(id)?'checked':''}></td>
          <td>${id}</td><td>${logo?`<span class="brand-mark mark-${id%4}">${escape(logo)}</span>`:'—'}</td>
          <td><strong>${escape(name)}</strong></td><td>${type}</td><td><span class="badge ${risk==='是'?'risk-high':'badge-inactive'}">${risk}</span></td>
          ${limits.map(n=>`<td class="numeric brand-value">${n===null?'—':'≤ '+display(n)}</td>`).join('')}
          <td class="action-cell"><div class="actions">
            <button class="button button-text" data-brand="test" data-i="${i}">试算</button>
            <button class="button button-edit" data-brand="edit" data-i="${i}">编辑</button>
            <button class="button button-delete" data-brand="remove" data-i="${i}">删除</button>
          </div></td>
        </tr>`).join('') || '<tr><td class="empty-state" colspan="10">无匹配品牌，请调整筛选条件或新增品牌</td></tr>';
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
        plan=BrandSheet.plan(rows,brands);
        const errors=plan.filter(p=>p.error).length;
        summary.textContent='共 '+plan.length+' 条，'+(errors?errors+' 条错误，请全部修正后再提交':'校验通过，确认后生效');
        preview.innerHTML='<table><thead><tr><th>行号</th><th>品牌 ID</th><th>品牌名称</th>'+dimensions.map(d=>'<th>'+d+'（原 → 新）</th>').join('')+'<th>校验结果</th></tr></thead><tbody>'+
          plan.map(p=>'<tr><td>'+p.num+'</td><td>'+escape(p.id)+'</td><td>'+escape(p.brand?.name||'—')+'</td>'+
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
      plan.forEach(p=>p.brand.limits=p.limits);
      selected.clear();
      dialog.close();
      render('已更新 '+plan.length+' 个品牌');
    };
    dialog.showModal();
  }
  function fields(brand, test) {
    return `${test ? `<strong>命中品牌 · ${escape(brand.name)}</strong>`
        : `<label class="field">品牌名称<input name="brandName" placeholder="请输入品牌名称" maxlength="80" value="${escape(brand.name)}" autofocus></label>`}
      <p class="brand-note">${test ? '输入模型返回的相似度，未启用的维度可留空。' : '勾选至少一个维度，填写允许通过的最大相似度（0 至 1）。'}</p>
      ${dimensions.map((d,i) => {
        const limit = brand.limits[i];
        const on = limit !== null;
        return `<div class="brand-line">
          ${test ? `<label for="brand-score-${i}">${d}相似度</label>`
            : `<label><input type="checkbox" ${on ? 'checked' : ''}>${d}相似度</label>`}
          <div class="field"><input type="text" inputmode="decimal" id="brand-score-${i}"
            aria-label="${d}相似度${test ? '分数' : '阈值'}" placeholder="0～1"
            value="${test || !on ? '' : limit}" ${!test && !on ? 'disabled' : ''}></div>
          <span class="brand-note">${test ? (on ? `阈值 ≤ ${display(limit)}` : '不参与判断') : (on ? '≤ 阈值通过' : '不参与判断')}</span>
        </div>`;
      }).join('')}
      <div class="example-result" role="status"></div>`;
  }

  function open(action, index) {
    const test = action === 'test';
    const remove = action === 'remove';
    const brand = brands[index] || { name: '', limits: [null, null, null] };
    dialog.innerHTML = `<form>
      <div class="dialog-heading"><h2 id="brand-title">${title[action]}</h2></div>
      <div class="confirm-body">
        ${remove ? `<p>确认删除「${escape(brand.name)}」的全部阈值配置？</p><p class="feedback-warning">删除后，本次会话中无法恢复。</p>` : (test?"":metadata(brand))+fields(brand, test)}
        <p class="feedback feedback-error" role="alert"></p>
      </div>
      <div class="dialog-actions">
        <button type="button" class="button" data-brand="cancel" ${remove ? 'autofocus' : ''}>${test ? '关闭' : '取消'}</button>
        <button type="submit" class="button ${remove ? 'button-danger' : 'button-primary'}">${remove ? '确认删除' : test ? '开始试算' : '保存'}</button>
      </div>
    </form>`;
    const form = dialog.querySelector('form');
    const error = form.querySelector('[role="alert"]');
    const result = form.querySelector('.example-result');
    const lines = [...form.querySelectorAll('.brand-line')];
    const fail = (field, message) => {
      error.textContent = message;
      field.focus();
    };
    form.oninput = ({target}) => {
      error.textContent = '';
      if (result) result.textContent = '';
      if (target.type === 'checkbox') {
        const row = target.closest('.brand-line');
        row.querySelector('input[type="text"]').disabled = !target.checked;
        row.querySelector('.brand-note').textContent = target.checked ? '≤ 阈值通过' : '不参与判断';
      }
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (remove) {
        selected.delete(brand.id);
        brands.splice(index, 1);
      } else {
        const input = form.elements.brandName;
        const name = test ? brand.name : input.value.trim();
        if (!name) return fail(input, '请填写品牌名称');
        if (!test && brands.some((b,i) => i !== index && b.name.toLowerCase() === name.toLowerCase())) {
          return fail(input, '该品牌已有配置，请直接编辑');
        }
        const values = [];
        for (const [i,row] of lines.entries()) {
          const field = row.querySelector('input[type="text"]');
          const raw = field.value.trim();
          if (field.disabled || (test && brand.limits[i] === null && !raw)) {
            values.push(null);
            continue;
          }
          if (!/^(?:0?(?:\.\d+)|0|1(?:\.0+)?)$/.test(raw)) {
            return fail(field, `${dimensions[i]}相似度须填写 0 至 1 之间的数值`);
          }
          values.push(Number(raw));
        }
        if (test) {
          const over = Rules.exceeded(brand.limits, values).map(i => dimensions[i] + ' ' + values[i] + ' > ' + brand.limits[i]);
          result.className = 'example-result ' + (over.length ? 'feedback-error' : 'feedback');
          result.textContent = over.length ? `品牌审核不通过 · ${over.join('，')}` : '品牌审核通过 · 所有启用维度均未超出阈值';
          return;
        }
        if (values.every(v => v === null)) return fail(form.querySelector('input[type="checkbox"]'), '请至少选择一项相似度');
        if (action === 'add') {
          brands.unshift({ id:nextId++, name, limits: values });
          resetFilters();
          page = 1;
         } else Object.assign(brand,{ name, limits: values });
        const saved=brands[action==='add'?0:index];
        Object.assign(saved,{type:form.elements.kind.value,risk:form.elements.risk.value,logo:form.elements.mark.value.trim()});
        selected.clear();
        if (!name.toLowerCase().includes(search.value.trim().toLowerCase())) search.value = '';
      }
      dialog.close();
      render(remove ? '品牌配置已删除' : '品牌配置已保存');
      (find(`[data-brand="edit"][data-i="${action === 'add' ? 0 : index}"]`) || search).focus();
    };
    dialog.showModal();
  }


  root.addEventListener('click', event => {
    const button = event.target.closest('[data-brand]');
    if (!button) return;
    const action = button.dataset.brand;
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
