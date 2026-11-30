import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from '../dist/server/index.js';
const quizzes=JSON.parse(await readFile(new URL('../quizzes.json',import.meta.url)));
const call=(path,data,env={})=>worker.fetch(new Request('https://quiz.test'+path,data?{method:'POST',body:JSON.stringify(data)}:{}),env);
test('four rounds, eleven branches and no answers before submission',async()=>{
 const r=await (await call('/api/quizzes')).json();assert.equal(r.rounds.length,4);assert.equal(r.branches.length,11);assert.ok(!r.branches.includes('GH10'));assert.ok(r.branches.includes('SAM'));assert.deepEqual(r.rounds.map(q=>q.open),[true,false,false,false]);
 for(const round of r.rounds){assert.equal(round.questions.length,3);for(const q of round.questions){assert.equal(q.answer,undefined);assert.equal(q.explanation,undefined);}}
});
test('all four answer keys score correctly and return explanations',async()=>{
 for(const quiz of quizzes){let saved;const env={DB:{prepare:sql=>({bind:(...args)=>({run:async()=>{saved=args;}})})}};
 const response=await call('/api/submit',{round:quiz.id,branch:'SAM',name:'검증',answers:quiz.questions.map(q=>q.answer)},env);
 if(!quiz.open){assert.equal(response.status,400);assert.equal(saved,undefined);continue;}
 const result=await response.json();assert.equal(result.score,3);assert.equal(saved[3],3);assert.equal(result.review.length,3);assert.ok(result.review.every(q=>q.correct&&q.explanation));}
});
test('rejects invalid branch and duplicate submissions',async()=>{
 const data={round:1,branch:'GH10',name:'검증',answers:[2,2,0]};assert.equal((await call('/api/submit',data)).status,400);
 const env={DB:{prepare:()=>({bind:()=>({run:async()=>{throw Error('UNIQUE constraint failed');}})})}};
 assert.equal((await call('/api/submit',{...data,branch:'GH1'},env)).status,409);
});
test('serves home and stylesheet',async()=>{assert.equal((await call('/')).status,200);assert.match((await call('/style.css')).headers.get('Content-Type'),/text\/css/);});

test('serves the original campaign image without changing its bytes',async()=>{
 const response=await call('/vascepa-hero.png');
 assert.equal(response.status,200);
 assert.equal(response.headers.get('Content-Type'),'image/png');
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(new URL('../public/vascepa-hero.png',import.meta.url)));
});
