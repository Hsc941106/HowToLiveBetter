import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const here=dirname(fileURLToPath(import.meta.url));
const fixture=mkdtempSync(join(tmpdir(),'hltb-reader-test-'));
const repo=join(fixture,'不同用户名 空格 中文目录');
mkdirSync(join(repo,'book'),{recursive:true});
writeFileSync(join(repo,'LICENSE'),'Attribution 4.0 International');
const markdown=`# 1. 测试章节

导读。

### 1. 标题 <script>alert(1)</script>
<!-- 成本标签: 钱=0 时间=少 毅力=否 收益=大 口径=时间 -->
- 成本：零成本。
- 说人话：前排与后排。
- 收益：保留 **强调** 和 2 < 3。
- 证据等级：A
- 来源：[论文](https://example.com/a(b))；[文件](../docs/中文.md)；[危险](javascript:alert(1))
`;
writeFileSync(join(repo,'book','01-测试.md'),markdown);
const out=join(fixture,'output','index.html');
function build(){const r=spawnSync(process.execPath,[resolve(here,'build.mjs'),'--repo',repo,'--out',out],{encoding:'utf8'});return r;}
try{
 assert.equal(build().status,0);
 const first=readFileSync(out,'utf8');
 assert(first.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
 assert(!first.includes('href="javascript:'));
 assert(first.includes('href="https://example.com/a(b)"'));
 assert(first.includes('/docs/%E4%B8%AD%E6%96%87.md'));
 assert(first.includes('2 &lt; 3'));
 assert.equal(build().status,0);
 assert.equal(readFileSync(out,'utf8'),first,'重复构建必须逐字相同');
 writeFileSync(join(repo,'book','01-测试.md'),markdown.replace('前排与后排','正文发生变化'));
 assert.equal(build().status,0);
 assert.notEqual(readFileSync(out,'utf8'),first,'正文变化必须更新产物');
 writeFileSync(join(repo,'book','01-测试.md'),'# 空章节');
 const valid=readFileSync(out,'utf8');
 assert.notEqual(build().status,0,'空章节必须拦截');
 assert.equal(readFileSync(out,'utf8'),valid,'构建失败不能覆盖旧产物');
 console.log('阅读版测试通过：路径适配、原文转义、安全链接、可重复构建、正文更新、失败保留旧版。');
}finally{
 // 仅清理由 mkdtemp 创建的测试目录。
 assert(dirname(fixture)===tmpdir());rmSync(fixture,{recursive:true,force:true});
}
