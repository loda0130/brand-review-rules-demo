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
  function categoryRule(config, path) {
    for (let key=path; key; key=key.split('/').slice(0,-1).join('/')) {
      if (config.has(key)) return {source:key, limits:config.get(key)};
    }
    return {source:'', limits:[null,null,null]};
  }
  function effectiveRule(brand,path){
    const empty={source:'',limits:[null,null,null]};
    if(!brand.active) return {...empty,reason:'品牌已失效'};
    const active=new Map([...brand.config].filter(([key])=>!brand.inactive.has(key)));
    const hit=categoryRule(active,path);
    if(hit.source) return hit;
    return {...empty,reason:categoryRule(brand.config,path).source?'匹配的类目规则已失效':'未配置匹配规则'};
  }
  function toggleGroup(brand,keys){
    const enable=brand.inactive.has(keys[0]);
    for(const key of keys){
      if(enable) brand.inactive.delete(key);
      else brand.inactive.add(key);
    }
  }
  function groupState(groups){
    return {config:brandConfig(groups),inactive:new Set(groups.filter(g=>g.active===false).flatMap(g=>g.keys))};
  }
  function brandConfig(groups) {
    const config=new Map();
    groups.forEach(({keys,limits},i)=>{
      const prefix='规则 '+(i+1)+' · ';
      if(!keys.length) throw Error(prefix+'请选择适用类目');
      if(!limits.some(n=>n!==null)) throw Error(prefix+'至少选择一个相似度维度');
      if(limits.some(n=>n!==null&&(!Number.isFinite(n)||n<0||n>1))) throw Error(prefix+'阈值须在 0 至 1 之间');
      const shared=limits.slice();
      for(const key of keys){
        if(config.has(key)) throw Error(prefix+key+' 已在其他规则中使用');
        config.set(key,shared);
      }
    });
    return config;
  }
  function brandGroups(config){
    const groups=new Map();
    for(const [key,limits] of config){
      if(!groups.has(limits)) groups.set(limits,{keys:[],limits});
      groups.get(limits).keys.push(key);
    }
    return [...groups.values()];
  }
  return { text, matches, decide, ids, exceeded, categoryRule, brandGroups, brandConfig, effectiveRule, toggleGroup, groupState };
})();
if (typeof window !== 'undefined') window.Rules = Rules;
if (typeof module !== 'undefined') module.exports = Rules;
