// 构建后检查：在发布前拦截空书、重复锚点、脚本损坏和外部资源依赖。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';
const path=resolve(process.argv[2]||'reader/index.html');
const html=readFileSync(path,'utf8');
const chapters=[...html.matchAll(/class="book-chapter" id="([^"]+)"/g)].map(m=>m[1]);
const entries=[...html.matchAll(/class="entry-card" id="([^"]+)"/g)].map(m=>m[1]);
assert(chapters.length>0,'没有章节');assert(entries.length>0,'没有条目');
assert.equal(new Set(chapters).size,chapters.length,'章节锚点重复');
assert.equal(new Set(entries).size,entries.length,'条目锚点重复');
assert(!/\{\{[A-Z_]+\}\}/.test(html),'有未替换模板变量');
assert(!/<(?:script|link|img)\b[^>]*(?:src|href)=["']https?:/i.test(html),'存在外部资源依赖');
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);
for(const m of html.matchAll(/data-entry="([^"]+)"/g))assert(entries.includes(m[1]),'目录指向不存在的条目 '+m[1]);
assert(/CC BY 4\.0|Unlicense/.test(html),'没有许可标注');
console.log(`阅读页验证通过：${chapters.length} 章，${entries.length} 条，无外部资源依赖。`);
