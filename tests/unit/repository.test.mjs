import assert from 'node:assert/strict';
import test from 'node:test';
import {createHistoryRepository} from '../../src/repository/history.js';

test('两个读者共享加载，异常不缓存，未知文件不能请求',async()=>{
  const packs=new Map(),files=[];
  const repo=createHistoryRepository({packs,directory:[],load:file=>{
    files.push(file);
    if(files.length===1)throw Error('离线');
    packs.set('text','已恢复');
  }});
  await assert.rejects(Promise.all([repo.pack('text'),repo.pack('text')]),/离线/);
  assert.equal(await repo.pack('text'),'已恢复');
  assert.equal(await repo.pack('text'),'已恢复');
  await assert.rejects(repo.pack('../other'));
  await assert.rejects(repo.pack('db-people'));
  await assert.rejects(repo.get('other','unknown'));
  await assert.rejects(repo.volume('other'));
  assert.deepEqual(files,['packs/text.js','packs/text.js']);
});
test('分卷一半失败时只重试失败的一半',async()=>{
  const files=[],bookTable=new Map(),territoryTable=new Map();
  const repo=createHistoryRepository({bookTable,territoryTable,directory:[{volume:'west'}],load:file=>{
    files.push(file);
    if(file==='west.data.js')bookTable.set('west',{volume:'west'});
    else if(files.length>2)territoryTable.set('west',{zones:{}});
  }});
  await assert.rejects(repo.volume('west'),/west.territory.js/);
  assert.deepEqual(await repo.volume('west'),{volume:'west',zones:{}});
  assert.deepEqual(files,['west.data.js','west.territory.js','west.territory.js']);
});
