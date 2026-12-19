import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';

test('项目指南与三份维护文档的本地链接均可打开',()=>{
  for(const file of ['README.md','docs/ARCHITECTURE.md','docs/DATA.md','docs/DEVELOPMENT.md']){
    const contents=readFileSync(file,'utf8');
    for(const [,url] of contents.matchAll(/\]\(([^)]+)\)/g)){
      if(/^(?:https?:|#)/.test(url))continue;
      assert(existsSync(resolve(dirname(file),url.split('#')[0])),file+' '+url);
    }
  }
});
