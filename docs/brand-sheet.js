const BrandSheet = (() => {
  const headers = ['品牌ID','文字相似度','图形相似度','组合相似度'];
  function csv(text) {
    const rows = [];
    let line = [], token = '', quoted = false;
    for (let i=0;i<text.length;i++) {
      const c=text[i];
      if(c==='"') {
        if(quoted && text[i+1]==='"') {token+='"'; i++;}
        else quoted=!quoted;
      } else if(!quoted && ',\t\n\r'.includes(c)) {
        line.push(token); token='';
        if(c==='\r'||c==='\n') {
          if(c==='\r'&&text[i+1]==='\n') i++;
          rows.push(line); line=[];
        }
      } else token+=c;
    }
    if(quoted) throw Error('CSV 引号未闭合');
    rows.push([...line,token]);
    return rows;
  }
  // 只读取表格数据，不执行公式或外部链接。
  async function xlsx(buffer) {
    const v=new DataView(buffer), decoder=new TextDecoder();
    const u16=i=>v.getUint16(i,true), u32=i=>v.getUint32(i,true);
    let pos=v.byteLength-22;
    while(pos>=0 && u32(pos)!==0x06054b50) pos--;
    if(pos<0) throw Error('无效的 XLSX 文件');
    const count=u16(pos+10), files=new Map();
    pos=u32(pos+16);
    for(let i=0;i<count;i++){
      if(u32(pos)!==0x02014b50) throw Error('工作簿目录损坏');
      const n=u16(pos+28), name=decoder.decode(new Uint8Array(buffer,pos+46,n));
      files.set(name,{offset:u32(pos+42),size:u32(pos+20),method:u16(pos+10)});
      pos+=46+n+u16(pos+30)+u16(pos+32);
    }
    const nodes=(el,key)=>Array.from(el.getElementsByTagNameNS('*',key));
    async function xml(name){
      const file=files.get(name);
      if(!file || ![0,8].includes(file.method)) throw Error('请使用标准 XLSX 或 UTF-8 CSV 文件');
      const p=file.offset, start=p+30+u16(p+26)+u16(p+28);
      let stream=new Blob([buffer.slice(start,start+file.size)]).stream();
      if(file.method) stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
      const reader=stream.getReader(), chunks=[];
      let length=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done) break;
        if((length+=value.length)>12*1024*1024) {await reader.cancel(); throw Error('工作表过大，请拆分');}
        chunks.push(value);
      }
      const str=await new Blob(chunks).text();
      if(/<!DOCTYPE/i.test(str)) throw Error('不支持该文档格式');
      const doc=new DOMParser().parseFromString(str,'application/xml');
      if(nodes(doc,'parsererror').length) throw Error('工作簿损坏');
      return doc;
    }
    const sheets=nodes(await xml('xl/workbook.xml'),'sheet');
    if(sheets.length!==1) throw Error('请仅保留一张工作表');
    const rid=sheets[0].getAttribute('r:id') || Array.from(sheets[0].attributes).find(a=>a.localName==='id')?.value;
    const target=nodes(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(r=>r.getAttribute('Id')===rid)?.getAttribute('Target');
    if(!target) throw Error('找不到工作表');
    const doc=await xml(target.startsWith('/')?target.slice(1):'xl/'+target);
    const strings=files.has('xl/sharedStrings.xml')?nodes(await xml('xl/sharedStrings.xml'),'si').map(s=>s.textContent):[];
    return nodes(doc,'row').map(row=>{
      const line=[];
      line.num=Number(row.getAttribute('r'));
      for(const cell of nodes(row,'c')){
        if(nodes(cell,'f').length) throw Error('第 '+line.num+' 行有公式，请粘贴为值');
        const col=cell.getAttribute('r')?.match(/^([A-Z]+)/)?.[1];
        const raw=nodes(cell,'v')[0]?.textContent || '';
        const type=cell.getAttribute('t');
        const val=type==='s'?strings[Number(raw)]:type==='inlineStr'?cell.textContent:raw;
        if(!val) continue;
        if(!/^[A-D]$/.test(col)||['b','e'].includes(type)) throw Error('第 '+line.num+' 行列数或数据格式不符');
        line[col.charCodeAt(0)-65]=val;
      }
      return line;
    });
  }
  function plan(rows,brands){
    const norm=s=>String(s??'').trim();
    if(!rows.length||headers.some((h,i)=>norm(rows[0][i]).replace(/\s/g,'')!==h)||rows[0].slice(4).some(norm))
      throw Error('表头不匹配，请下载模板并保留四列顺序');
    const seen=new Set(), byId=new Map(brands.map(b=>[String(b.id),b]));
    const out=[];
    rows.slice(1).forEach((row,i)=>{
      if(!row.some(norm)) return;
      const [id,...values]=headers.map((_,j)=>norm(row[j]));
      const brand=byId.get(id);
      let error=!brand?'品牌 ID 不存在':seen.has(id)?'品牌 ID 重复':row.slice(4).some(norm)?'存在多余列':'';
      seen.add(id);
      const limits=values.map((s,k)=>{
        if(!s||s==='保持不变') return brand?.limits[k];
        if(s==='不参与') return null;
        if(!/^(?:0?\.\d+|0|1(?:\.0+)?)$/.test(s)) error ||= headers[k]+'须在 0～1 之间';
        return Number(s);
      });
      if(limits.every(x=>x===null)) error ||= '至少保留一个维度';
      if(values.every(s=>!s||s==='保持不变')) error ||= '未填写修改内容';
      out.push({num:row.num||i+2,id,brand,limits,error});
    });
    if(!out.length) throw Error('没有数据行');
    return out;
  }
  async function read(file){
    if(file.size>5*1024*1024) throw Error('文件请控制在 5 MB 以内');
    if(/\.xlsx$/i.test(file.name)) return xlsx(await file.arrayBuffer());
    if(!/\.csv$/i.test(file.name)) throw Error('请选择 XLSX 或 CSV');
    return csv(await file.text());
  }
  return {headers,csv,read,plan};
})();
if(typeof module!=='undefined') module.exports=BrandSheet;
