import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmdirSync,unlinkSync,existsSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {writeDatabase} from '../../tools/build/sqlite.mjs';

test('本地数据库可重复生成、只读校验能发现过期记录，其他文件保持原状',t=>{
  const dir=mkdtempSync(join(tmpdir(),'shjn-'));
  t.after(()=>{
    for(const name of ['index.sqlite','unrelated.sqlite']){
      const path=join(dir,name);
      if(existsSync(path))unlinkSync(path);
    }
    rmdirSync(dir);
  });
  const file=join(dir,'index.sqlite');
  const row={id:'a',title:'甲',year:0,links:[['people','b']]};
  const rows=new Map([[row.id,row]]);
  writeDatabase(file,'events',rows);
  writeDatabase(file,'events',rows,{check:true});
  assert.throws(()=>writeDatabase(file,'topics',rows));
  row.title='乙';
  assert.throws(()=>writeDatabase(file,'events',rows,{check:true}));
  writeDatabase(file,'events',rows);
  writeDatabase(file,'events',rows,{check:true});
  const other=join(dir,'unrelated.sqlite');
  writeFileSync(other,'保留');
  assert.throws(()=>writeDatabase(other,'events',rows));
  assert.equal(readFileSync(other,'utf8'),'保留');
});
