import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('public/app.js','utf8');
const code=source.slice(source.indexOf('function buildCombinedResults'),source.indexOf('async function loadBoard'));
const aggregate=new Function(code+';return buildCombinedResults;')();
test('combines by both branch and name, preserves zero scores and missing rounds',()=>{
 const rows=[{round:1,branch:'GH1',name:'김직원',score:0,created_at:'2026-11-01'}, {round:2,branch:'GH1',name:'김직원',score:3,created_at:'2026-11-02'}, {round:1,branch:'SC1',name:'김직원',score:2,created_at:'2026-11-01'}];
 const result=aggregate(rows);assert.equal(result.length,2);assert.deepEqual(result[0].scores,[0,3,null,null]);assert.equal(result[0].participated,2);assert.equal(result[0].score,3);assert.equal(result[0].created_at,'2026-11-02');
});
test('orders equal totals by last submission and supports empty results',()=>{
 assert.deepEqual(aggregate([]),[]);
 const result=aggregate([{round:1,branch:'GH1',name:'나중',score:3,created_at:'2026-11-02'},{round:1,branch:'GH2',name:'먼저',score:3,created_at:'2026-11-01'}]);assert.equal(result[0].name,'먼저');
});
