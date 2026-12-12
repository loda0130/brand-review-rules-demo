const Rules = (() => {
  const fields = { type: '店铺类型', tag: '标签 ID', group: '分组 ID' };
  const modes = { any: '属于任一', all: '包含全部', none: '排除' };
  function text(node) {
    if (!node.children) return fields[node.field] + ' ' + modes[node.mode] + ' ' + (node.values.join('、') || '…');
    const parts = node.children.map(text);
    const line = parts.join(node.op === 'and' ? ' AND ' : ' OR ');
    return (node.not ? '排除 ' : '') + (parts.length === 1 && !node.not ? line : '(' + line + ')');
  }
  function matches(node, shop) {
    if (node.children) {
      const match = node.children[node.op === 'and' ? 'every' : 'some'](n => matches(n, shop));
      return node.not ? !match : match;
    }
    const has = value => shop[node.field].includes(value);
    if (node.mode === 'all') return node.values.every(has);
    return node.mode === 'none' ? !node.values.some(has) : node.values.some(has);
  }
  function decide(rules, shop) {
    return rules.slice().sort((a,b) => a.priority - b.priority).find(r => r.enabled && matches(r.root,shop));
  }
  function ids(value) {
    const list = [...new Set(value.split(/[\s,，;；、]+/).filter(Boolean))];
    if (list.some(id => !/^\d+$/.test(id))) throw new Error('ID 只能填写数字，多项请用逗号或空格分隔。');
    return list;
  }
  function exceeded(limits, scores) {
    return limits.flatMap((limit, index) => {
      if (limit === null) return [];
      const value = scores[index];
      if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError('请核对参与判定的分数');
      return value > limit ? [index] : [];
    });
  }
  return { text, matches, decide, ids, exceeded };
})();
if (typeof window !== 'undefined') window.Rules = Rules;
if (typeof module !== 'undefined') module.exports = Rules;
