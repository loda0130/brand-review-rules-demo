(() => {
  'use strict';
  const fields = { group: '店铺分组 ID', tag: '店铺标签 ID', type: '店铺类型' };
  const types = ['集运', '自发货', '海外仓'];
  const leaf = () => ({ field: 'group', mode: 'any', values: [] });
  const group = () => ({ op: 'and', not: false, children: [leaf()] });
  const split = value => [...new Set(value.split(/[\s,，;；、]+/).filter(Boolean))];

  function element(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function button(label, handler, variant = 'text') {
    const el = element('button', 'button button-' + variant, label);
    el.type = 'button';
    el.onclick = handler;
    return el;
  }

  function check(label, checked, onChange) {
    const el = element('label', 'rb-check');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = checked;
    box.onchange = () => onChange(box.checked);
    el.append(box, label);
    return el;
  }

  function choice(title, entries, value, onChange) {
    const el = element('div', 'field');
    const select = document.createElement('select');
    select.setAttribute('aria-label', title);
    for (const [key, label] of Object.entries(entries)) select.add(new Option(label, key));
    select.value = value;
    select.onchange = () => onChange(select.value);
    el.append(select);
    return el;
  }

  window.editRule = (rule, otherPriorities, onSave) => {
    const draft = structuredClone(rule || {});
    if (!draft.root?.children?.length) draft.root = group();
    const dialog = element('dialog', 'rule-builder');
    dialog.setAttribute('aria-labelledby', 'rb-title');
    dialog.innerHTML = `
      <form novalidate>
        <div class="dialog-heading">
          <h2 id="rb-title"></h2>
          <button type="button" class="button button-text rb-close" aria-label="关闭">×</button>
        </div>
        <div class="rb-content">
          <div class="rb-meta">
            <label class="field">规则名称<input name="title" placeholder="输入规则名称" autofocus required></label>
            <label class="field">优先级（越小越优先）<input name="priority" inputmode="numeric" placeholder="正整数" required></label>
            <label class="field">命中动作<select name="action"><option value="yes">进入品牌审核</option><option value="no">不进入品牌审核</option></select></label>
            <label class="field">规则状态<select name="status"><option value="yes">启用</option><option value="no">停用</option></select></label>
          </div>
          <h2>店铺匹配条件</h2>
          <p class="rb-tips">同一字段可重复添加。多个 ID 用逗号、空格或换行分隔。排除整组会将该组的判断结果取反。</p>
          <div class="rb-tree"></div>
          <h2>条件预览</h2>
          <div class="rb-preview"></div>
        </div>
        <div class="dialog-actions">
          <p class="feedback feedback-error" role="alert"></p>
          <button type="button" class="button button-secondary rb-cancel">取消</button>
          <button type="submit" class="button button-primary">保存规则</button>
        </div>
      </form>`;
    const $ = sel => dialog.querySelector(sel);
    const form = $('form');
    const inputs = form.elements;
    const error = $('.feedback-error');
    $('#rb-title').textContent = draft.name ? '编辑店铺规则' : '新增店铺规则';
    inputs.title.value = draft.name || '';
    inputs.priority.value = draft.priority ?? '';
    inputs.action.value = draft.enter === false ? 'no' : 'yes';
    inputs.status.value = draft.enabled === false ? 'no' : 'yes';
    $('.rb-close').onclick = $('.rb-cancel').onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();

    const controls = new WeakMap();
    function preview() {
      error.textContent = '';
      $('.rb-preview').textContent = window.Rules.text(draft.root);
    }

    function renderLeaf(node, remove) {
      const row = element('div', 'rb-row');
      const field = choice('匹配字段', fields, node.field, value => {
        Object.assign(node, leaf(), { field: value });
        const next = renderLeaf(node, remove);
        row.replaceWith(next);
        next.querySelector('select').focus();
        preview();
      });
      const modes = { any: '包含任一', all: '包含全部', none: '排除任一' };
      if (node.field === 'type') delete modes.all;
      const mode = choice('匹配方式', modes, node.mode, value => {
        node.mode = value;
        preview();
      });
      const values = element('div', node.field === 'type' ? 'rb-types' : 'field');
      if (node.field === 'type') {
        types.forEach(type => values.append(check(type, node.values.includes(type), checked => {
          node.values = checked ? [...node.values, type] : node.values.filter(v => v !== type);
          preview();
        })));
      } else {
        const entry = document.createElement('textarea');
        entry.setAttribute('aria-label', fields[node.field]);
        entry.rows = 1;
        entry.placeholder = '输入' + fields[node.field] + '，可批量粘贴';
        entry.value = node.values.join(', ');
        entry.oninput = () => {
          node.values = split(entry.value);
          preview();
        };
        values.append(entry);
      }
      controls.set(node, values.firstElementChild.matches('textarea') ? values.firstElementChild : values.querySelector('input'));
      row.append(field, mode, values, remove);
      return row;
    }

    function renderGroup(node, remove) {
      const panel = element('div', 'rb-group');
      const head = element('div', 'rb-head');
      const body = element('div', 'rb-children');
      const foot = element('div', 'rb-foot');
      const op = choice('组内关系', { and: '满足全部（AND）', or: '满足任一（OR）' }, node.op, value => {
        node.op = value;
        for (const join of body.children) join.dataset.join = value.toUpperCase();
        preview();
      });
      head.append(op, check('排除整组', node.not, value => {
        node.not = value;
        preview();
      }));
      if (remove) head.append(remove);

      function draw() {
        body.replaceChildren();
        node.children.forEach((child, index) => {
          const wrap = element('div', 'rb-child');
          wrap.dataset.join = node.op.toUpperCase();
          const del = button(child.children ? '移除组' : '移除', () => {
            node.children.splice(index, 1);
            draw();
            preview();
            foot.firstElementChild.focus();
          }, 'delete');
          del.disabled = node.children.length === 1;
          if (del.disabled) del.title = '每组至少保留一个条件';
          wrap.append(child.children ? renderGroup(child, del) : renderLeaf(child, del));
          body.append(wrap);
        });
      }
      function add(item) {
        node.children.push(item);
        draw();
        preview();
        body.lastElementChild.querySelector('select').focus();
      }
      foot.append(button('＋ 添加条件', () => add(leaf())), button('＋ 添加条件组', () => add(group())));
      draw();
      panel.append(head, body, foot);
      return panel;
    }

    function fail(field, message) {
      error.textContent = message;
      field.focus();
      return false;
    }
    function validate(node) {
      if (node.children) return node.children.every(validate);
      const input = controls.get(node);
      if (!node.values.length) return fail(input, '请' + (node.field === 'type' ? '选择店铺类型' : '输入' + fields[node.field]));
      if (node.field !== 'type' && node.values.some(v => !/^\d+$/.test(v))) return fail(input, 'ID 仅支持数字，请检查分隔符和输入内容');
      return true;
    }
    form.oninput = () => { error.textContent = ''; };
    form.onsubmit = event => {
      event.preventDefault();
      draft.name = inputs.title.value.trim();
      if (!draft.name) return fail(inputs.title, '请输入规则名称');
      const raw = inputs.priority.value.trim();
      draft.priority = Number(raw);
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(draft.priority) || draft.priority < 1)
        return fail(inputs.priority, '优先级须为有效正整数');
      if (otherPriorities.map(Number).includes(draft.priority)) return fail(inputs.priority, '此优先级已被占用，请更换');
      if (!validate(draft.root)) return;
      draft.enter = inputs.action.value === 'yes';
      draft.enabled = inputs.status.value === 'yes';
      dialog.close();
      onSave(draft);
    };
    $('.rb-tree').append(renderGroup(draft.root));
    preview();
    document.body.append(dialog);
    dialog.showModal();
  };
})();
