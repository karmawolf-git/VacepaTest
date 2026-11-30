import { quizzes, assets } from './generated.mjs';
const branches = Array.from({length:9},(_,i)=>`GH${i+1}`).concat('SC1');
const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
export default {async fetch(request,env) {
 const path = new URL(request.url).pathname;
 if(request.method==='POST' && path==='/api/admin/reset-results') {
  if(!env.QUIZ_RESET_TOKEN || request.headers.get('Authorization') !== 'Bearer '+env.QUIZ_RESET_TOKEN) return json({error:'Forbidden'},403);
  const result=await env.DB.prepare('DELETE FROM results').run();
  return json({deleted:result.meta.changes});
 }
 if(request.method==='GET' && path==='/api/quizzes') return json({branches,rounds:quizzes.map(r=>({...r,questions:r.questions.map(({answer,explanation,...q})=>q)}))});
 if(request.method==='GET' && path==='/api/results') {
  const {results} = await env.DB.prepare('SELECT round,branch,name,score,created_at FROM results ORDER BY score DESC,created_at ASC,id ASC').all();
  return json(results);
 }
 if(request.method==='POST' && path==='/api/submit') {
  let data; try { const body=await request.text(); if(body.length>8192) return json({error:'요청 크기가 올바르지 않습니다.'},400); data=JSON.parse(body); }catch {return json({error:'입력 형식이 올바르지 않습니다.'},400);}
  if(!data || typeof data!=='object') return json({error:'입력 형식이 올바르지 않습니다.'},400);
  const {branch,name,answers}=data;
  if(!branches.includes(branch) || typeof name!=='string' || !name.trim() || name.trim().length>30) return json({error:'지점과 이름(1~30자)을 확인해주세요.'},400);
  const quiz=quizzes.find(r=>r.id===data.round);
  if(!quiz?.open || quiz.questions.length!==3) return json({error:'아직 참여할 수 없는 회차입니다.'},400);
  if(!Array.isArray(answers)||answers.length!==3||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=quiz.questions[i].options.length)) return json({error:'세 문제에 모두 답해주세요.'},400);
  const score=answers.reduce((n,a,i)=>n+Number(a===quiz.questions[i].answer),0);
  try {await env.DB.prepare('INSERT INTO results(round,branch,name,score,created_at) VALUES(?,?,?,?,?)').bind(quiz.id,branch,name.trim(),score,new Date().toISOString()).run();}
  catch(e) {if(String(e).includes('UNIQUE')) return json({error:'이 지점과 이름으로 이미 참여한 회차입니다.'},409); throw e;}
  return json({score,total:3,review:quiz.questions.map((q,i)=>({answer:q.answer,explanation:q.explanation,correct:answers[i]===q.answer}))});
 }
 if(request.method==='GET' && assets[path]) {const asset=assets[path];return new Response(asset.base64 ? Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)) : asset.body,{headers:{'Content-Type':asset.type,'X-Content-Type-Options':'nosniff'}});}
 return json({error:'찾을 수 없는 경로입니다.'},404);
}};
