// 手机阅读版：Node 22+，仅使用标准库；正文取自 --repo，默认当前仓库。
// 布局借鉴 cdyforever/how-to-live-better 的自包含阅读页，正文不作改写。
import { readFileSync, writeFileSync, readdirSync, mkdirSync, renameSync } from 'node:fs';
import { resolve, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { splitGain, splitSrc } from '../lib/split-items.mjs';
import { COST_W, ratioOf } from '../lib/book.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const args = process.argv.slice(2);
function option(name, fallback) {
  const i = args.indexOf(name);
  if (i < 0) return fallback;
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`${name} 缺少参数`);
  return args[i + 1];
}
const repo = resolve(option('--repo', process.env.HLTB_REPO || ROOT));
const out = resolve(ROOT, option('--out', 'reader/index.html'));
const source = option('--source', 'https://github.com/eternity4719/HowToLiveBetter').replace(/\/$/, '');
const branch = option('--branch', 'main');
if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(source)) throw new Error('--source 必须是 GitHub HTTPS 仓库地址');
const read = path => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const esc = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hash = createHash('sha256');
const files = readdirSync(resolve(repo, 'book')).filter(f => /^\d+-.*\.md$/.test(f)).sort((a,b) => parseInt(a)-parseInt(b));
if (!files.length) throw new Error('上游 book/ 没有章节，停止构建');

export function parse(md, file) {
  let title = '', current = null, last = '', intro = [];
  const entries = [];
  for (const line of md.split('\n')) {
    let m;
    if (!title && (m = line.match(/^#\s+(.+)$/))) { title = m[1].trim(); continue; }
    if ((m = line.match(/^###\s+(\d+)\.\s*(.+)$/))) {
      current = { no: Number(m[1]), title: m[2].trim(), tags: {}, fields: {} };
      entries.push(current); last = ''; continue;
    }
    if (!current) { if (title && line.trim()) intro.push(line); continue; }
    if ((m = line.match(/^<!--\s*成本标签:\s*(.*?)\s*-->/))) {
      current.tags = Object.fromEntries([...m[1].matchAll(/(钱|时间|毅力|收益|口径|人群)=(\S+)/g)].map(x => [x[1],x[2]])); continue;
    }
    if ((m = line.match(/^-\s*(成本|说人话|收益|证据等级|来源|备注)：(.*)$/))) {
      last = m[1]; current.fields[last] = m[2]; continue;
    }
    if (!line.trim()) { last = ''; continue; }
    if (last) current.fields[last] += '\n' + line;
  }
  if (!title || !entries.length) throw new Error(`${file} 缺少章节或条目，停止构建`);
  const seen = new Set();
  for (const e of entries) {
    if (seen.has(e.no) || !e.fields['收益'] || !/^[ABC]/.test(e.fields['证据等级'] || '')) throw new Error(`${file} 第 ${e.no} 条格式异常`);
    seen.add(e.no);
  }
  return { no: parseInt(file), title, file, entries, intro };
}

// 只生成安全链接。相对 Markdown 链接指向上游原文件，保留来源和许可入口。
function href(url, file) {
  url = url.replace(/\\([()*_])/g, '$1');
  if (/^https?:\/\//i.test(url)) return url;
  if (/^[a-z][\w+.-]*:/i.test(url) || url.startsWith('//')) return null;
  const [path, fragment] = url.split('#');
  const target = path ? posix.normalize(posix.join('book', posix.dirname(file), path)) : 'book/' + file;
  if (target.startsWith('../') || target.startsWith('/')) return null;
  return `${source}/blob/${encodeURIComponent(branch)}/${target.split('/').map(encodeURIComponent).join('/')}${fragment ? '#'+fragment : ''}`;
}
export function inline(text, file) {
  const stash = [];
  const put = (url, label) => {
    const target = href(url, file);
    stash.push(target ? `<a href="${esc(target)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : esc(label));
    return `\u0001${stash.length-1}\u0001`;
  };
  // 平衡括号，兼容 DOI URL 中的括号。
  let s = String(text);
  let assembled = '', cursor = 0;
  const link = /\[([^\]\n]+)\]\(/g; let match;
  while ((match = link.exec(s))) {
    let end = link.lastIndex, depth = 1;
    for (; end < s.length && depth; end++) { if (s[end] === '(') depth++; if (s[end] === ')') depth--; }
    if (depth) continue;
    assembled += s.slice(cursor,match.index) + put(s.slice(link.lastIndex,end-1),match[1]);
    cursor = end; link.lastIndex = end;
  }
  s = assembled + s.slice(cursor);
  s = s.replace(/<(https?:\/\/[^>\s]+)>/g, (_,url) => put(url,url));
  s = s.replace(/https?:\/\/[^\s<>\u0001，。；]+/g, url => put(url,url));
  s = esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\n/g,'<br>');
  return s.replace(/\u0001(\d+)\u0001/g, (_,i)=>stash[Number(i)]);
}
const chapters = files.map(file => {
  const md = read(resolve(repo,'book',file)); hash.update(file+'\0'+md+'\0'); return parse(md,file);
});
const license = read(resolve(repo,'LICENSE'));
if (!/Attribution 4\.0 International|unlicense|public domain/i.test(license)) throw new Error('上游许可发生变化，需核对后更新构建脚本');
hash.update(license);
const cc = /Attribution 4\.0 International/.test(license);
const total = chapters.reduce((n,c)=>n+c.entries.length,0);
const fingerprint = hash.digest('hex').slice(0,12);
const nav = chapters.map(c=>`<details class="chapter-group"><summary><span>${esc(c.title)}</span><small>${c.entries.length} 条</small></summary><div class="chapter-entries"><a class="chapter-start" href="#chapter-${c.no}" data-chapter="${c.no}">阅读本章</a>${c.entries.map(e=>`<a href="#s${c.no}-${e.no}" data-entry="s${c.no}-${e.no}"><span>${e.no}</span>${esc(e.title)}</a>`).join('')}</div></details>`).join('');
function card(e,c) {
  const t=e.tags, f=e.fields, cost=(COST_W.money[t['钱']]??2)+(COST_W.time[t['时间']]??2)+(COST_W.will[t['毅力']]??2);
  const ratio=ratioOf(cost,t['收益']);
  const chips=[`<span class="badge grade-${f['证据等级'][0]}">${f['证据等级'][0]} 级证据</span>`,`<span class="badge">性价比 ${ratio}</span>`,...['钱','时间','毅力','收益','口径','人群'].filter(k=>t[k]).map(k=>`<span class="tag">${esc(k)} ${esc(t[k])}</span>`)].join('');
  const rows=['成本','收益','备注'].filter(k=>f[k]).map(k=>`<div class="field"><h4>${k}</h4>${splitGain(f[k]).map(x=>`<p>${inline(x,c.file)}</p>`).join('')}</div>`).join('');
  return `<article class="entry-card" id="s${c.no}-${e.no}" data-grade="${f['证据等级'][0]}" data-ratio="${ratio}" data-no="${e.no}"><div class="entry-meta">第 ${c.no} 章 · 第 ${e.no} 条</div><h3>${inline(e.title,c.file)}</h3><div class="tags">${chips}</div>${f['说人话']?`<div class="plain"><h4>说人话</h4><p>${inline(f['说人话'],c.file)}</p></div>`:''}${rows}${f['来源']?`<details class="sources"><summary>查看原始出处</summary>${splitSrc(f['来源']).map(x=>`<p>${inline(x,c.file)}</p>`).join('')}</details>`:''}<a class="original" href="${source}/blob/${encodeURIComponent(branch)}/book/${encodeURIComponent(c.file)}" target="_blank" rel="noopener noreferrer">查看上游原文</a></article>`;
}
const body=chapters.map(c=>`<section class="book-chapter" id="chapter-${c.no}" data-no="${c.no}" data-title="${esc(c.title)}" hidden><div class="chapter-heading"><span class="eyebrow">高性价比人生指南 / 第 ${c.no} 章</span><h2>${esc(c.title.replace(/^\d+\.\s*/,''))}</h2><p class="muted">本章 ${c.entries.length} 条 · 内容保持原文</p></div><details class="chapter-intro"><summary>本章导读与主题分组</summary>${c.intro.map(line=>`<p>${inline(line,c.file)}</p>`).join('')}</details>${c.entries.map(e=>card(e,c)).join('')}<div class="chapter-pager">${chapters.find(x=>x.no<c.no)?`<button data-step="-1">上一章</button>`:'<span></span>'}${chapters.find(x=>x.no>c.no)?`<button data-step="1">下一章</button>`:'<span>已经读到最后一章</span>'}</div></section>`).join('');
let template=read(resolve(HERE,'template.html'));
const values={CSS:read(resolve(HERE,'reader.css')),JS:read(resolve(HERE,'reader.js')),NAV:nav,BODY:body,TOTAL:total,CHAPTERS:chapters.length,FINGERPRINT:fingerprint,SOURCE:source,LICENSE_URL:cc?'https://creativecommons.org/licenses/by/4.0/':`${source}/blob/${branch}/LICENSE`,LICENSE_LABEL:cc?'CC BY 4.0':'Unlicense'};
template=template.replace(/\{\{([A-Z_]+)\}\}/g,(_,key)=>{if(!(key in values))throw new Error(`未知模板变量 ${key}`);return values[key];});
mkdirSync(dirname(out),{recursive:true});
writeFileSync(out+'.tmp',template,'utf8'); renameSync(out+'.tmp',out);
console.log(JSON.stringify({chapters:chapters.length,entries:total,fingerprint,bytes:Buffer.byteLength(template),output:out}));
