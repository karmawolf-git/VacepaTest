const $ = s => document.querySelector(s);
let config, selectedRound = 1, activeQuiz;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url, options) {const response = await fetch(url, options); const data = await response.json(); if (!response.ok) throw Error(data.error || '요청을 처리하지 못했습니다.'); return data;}
function view(name) {['home','board','play'].forEach(v => $('#'+v).hidden = v !== name); document.querySelectorAll('.nav').forEach(n => n.classList.toggle('active', n.dataset.view === name)); $('#message').textContent = ''; window.scrollTo(0,0);}
function notify(error) {$('#message').textContent = error.message || error;}
document.querySelectorAll('.nav').forEach(n => n.onclick = () => {view(n.dataset.view); if(n.dataset.view === 'board') loadBoard();});
$('#explore').onclick = () => $('#round-section').scrollIntoView({behavior:'smooth'});
$('#show-board').onclick = () => {view('board'); loadBoard();};
function buildCombinedResults(rows) {
 const grouped = new Map();
 for(const row of rows) {
  if(![1,2,3,4].includes(row.round)) continue;
  const key = JSON.stringify([row.branch,row.name]);
  if(!grouped.has(key)) grouped.set(key,{branch:row.branch,name:row.name,scores:[null,null,null,null],created_at:row.created_at});
  const entry = grouped.get(key);
  entry.scores[row.round-1] = row.score;
  if(row.created_at > entry.created_at) entry.created_at = row.created_at;
 }
 return [...grouped.values()].map(r=>({...r,score:r.scores.reduce((sum,n)=>sum+(n??0),0),participated:r.scores.filter(n=>n!==null).length}))
  .sort((a,b)=>b.score-a.score || a.created_at.localeCompare(b.created_at) || a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name));
}
async function loadBoard() {
 const targetRound = selectedRound, branch = $('#filter').value, combined = targetRound === 0;
 $('#board-title').textContent = combined ? '1~4회차 통합 결과 게시판' : `${selectedRound}회차 결과 게시판`;
 $('#board .board-note').textContent = combined ? '같은 지점과 이름의 결과를 합산합니다. 총 12문제 기준이며, 미참여 회차는 별도로 표시합니다. 동점자는 마지막 제출이 빠른 순서로 표시합니다.' : '동점자는 제출 순서로 표시합니다. 점수는 정답 수 기준입니다.';
 document.querySelectorAll('.tab').forEach(t => t.classList.toggle('selected', Number(t.dataset.round) === selectedRound));
 $('#results').textContent = '결과를 불러오는 중입니다…';
 try {
 const allRows = await api('/api/results');
 if(targetRound !== selectedRound || branch !== $('#filter').value) return;
 const rows = combined ? buildCombinedResults(allRows) : allRows.filter(r=>r.round===targetRound);
 const ranked = rows.map((r,i)=>({...r,rank:i+1})).filter(r => !branch || r.branch === branch);
 const extraHeaders = combined ? '<th>1회차</th><th>2회차</th><th>3회차</th><th>4회차</th><th>참여 회차</th>' : '';
 $('#results').innerHTML = ranked.length ? `<div class="table-wrap"><table><thead><tr><th>순위</th><th>지점</th><th>이름</th>${extraHeaders}<th>${combined?'총 정답 수':'정답 수'}</th><th>${combined?'최근 참여일':'참여일'}</th></tr></thead><tbody>${ranked.map(r=>`<tr><td>${r.rank}</td><td><span class="branch-tag">${esc(r.branch)}</span></td><td>${esc(r.name)}</td>${combined?r.scores.map(score=>`<td>${score===null?'<span class="not-participated">미참여</span>':`${score} / 3`}</td>`).join('')+`<td>${r.participated} / 4</td>`:''}<td><strong>${r.score}</strong> / ${combined?12:3}</td><td>${new Date(r.created_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><span>✳</span><h3>아직 등록된 결과가 없어요</h3><p>퀴즈에 참여하고 첫 번째 도전의 기록을 남겨보세요.</p></div>';
 } catch(e) {if(targetRound !== selectedRound || branch !== $('#filter').value) return; $('#results').textContent = '결과를 불러오지 못했습니다.'; notify(e);}
}
$('#filter').onchange = loadBoard;
function startQuiz(id) {
 activeQuiz = config.rounds.find(r => r.id === id); view('play');
 $('#play').innerHTML = `<button class="back" id="back">회차 목록으로</button><div class="quiz-heading"><span class="eyebrow green">ROUND ${id} · 3 QUESTIONS</span><h1>${esc(activeQuiz.title)}</h1><p>먼저 지점과 이름을 입력해 주세요.</p></div><form id="identity" class="form-panel"><label>지점<select name="branch" required><option value="">지점을 선택해 주세요</option>${config.branches.map(b=>`<option>${b}</option>`).join('')}</select></label><label>이름<input name="name" required maxlength="30" placeholder="이름을 입력해 주세요" autocomplete="name"></label><p class="board-note">제출하면 지점, 이름, 점수가 회차별 결과 게시판에 표시됩니다.<br><strong class="participation-notice">같은 지점과 이름으로 회차별 1회 참여할 수 있습니다.</strong></p><button class="primary">퀴즈 시작하기</button></form>`;
 $('#back').onclick = () => view('home');
 $('#identity').onsubmit = e => {e.preventDefault(); const data = new FormData(e.target); const name = data.get('name').trim(); if(!name) return notify('이름을 입력해주세요.'); renderQuestions(data.get('branch'),name);};
}
function renderQuestions(branch,name) {
 $('#play').innerHTML = `<button class="back" id="back">회차 목록으로</button><div class="quiz-heading"><span class="eyebrow green">ROUND ${activeQuiz.id} · ${esc(branch)} · ${esc(name)}</span><h1>${esc(activeQuiz.title)}</h1><p>세 문제를 모두 풀고 제출해 주세요.</p></div><form id="answers">${activeQuiz.questions.map((q,i)=>`<fieldset class="question"><legend><span>QUESTION ${i+1} / 3</span>${esc(q.text)}</legend>${q.options.map((o,j)=>`<label class="option"><input type="radio" name="q${i}" value="${j}" required><span class="letter">${'ABCD'[j]}</span><span>${esc(o)}</span></label>`).join('')}</fieldset>`).join('')}<div class="submit-row"><span>제출 후에는 답안을 변경할 수 없습니다.</span><button class="primary" id="submit">답안 제출하기</button></div></form>`;
 $('#back').onclick = () => {if(confirm('퀴즈를 나가면 작성 중인 답안이 사라집니다. 나가시겠어요?')) view('home');};
 $('#answers').onsubmit = async e => {e.preventDefault(); const button = $('#submit'); button.disabled = true; button.textContent = '제출 중…'; const form = new FormData(e.target);
 try {const result = await api('/api/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({round:activeQuiz.id,branch,name,answers:[0,1,2].map(i=>Number(form.get('q'+i)))})});
 $('#play').innerHTML = `<div class="completion"><span class="eyebrow green">CHALLENGE COMPLETED</span><h1>오늘의 배움, 완료!</h1><p>${esc(name)}님의 ${activeQuiz.id}회차 결과가 등록되었습니다.</p><div class="score">${result.score}<small> / 3</small></div><button class="primary" id="result-board">결과 게시판 확인하기</button></div><div class="review">${result.review.map((q,i)=>`<article class="question"><span class="eyebrow green">QUESTION ${i+1} · ${q.correct?'정답':'오답'}</span><h3>${esc(activeQuiz.questions[i].text)}</h3><strong>정답 ${'ABCD'[q.answer]}. ${esc(activeQuiz.questions[i].options[q.answer])}</strong><p>${esc(q.explanation)}</p></article>`).join('')}</div>`;
 $('#message').textContent = ''; $('#result-board').onclick = () => {selectedRound = activeQuiz.id; view('board'); loadBoard();}; window.scrollTo(0,0);
 } catch(err) {notify(err); button.disabled=false; button.textContent='답안 제출하기';}
 };
}
(async()=>{try{config = await api('/api/quizzes');
 $('#rounds').innerHTML = config.rounds.map(r=>`<article class="round-card"><div class="card-top"><span class="round-number">${String(r.id).padStart(2,'0')}</span><span class="badge ${r.open?'available':''}">${r.open?'참여 가능':'준비 중'}</span></div><span class="eyebrow green">ROUND ${r.id}</span><h3>${esc(r.title)}</h3><p>${esc(r.description)}</p><div class="card-bottom"><span>총 3문제</span><button data-quiz="${r.id}" ${r.open?'':'disabled'}>${r.open?'참여하기':'오픈 예정'}</button></div></article>`).join('');
 document.querySelectorAll('[data-quiz]').forEach(b=>b.onclick=()=>startQuiz(Number(b.dataset.quiz)));
 $('#tabs').innerHTML = config.rounds.map(r=>`<button class="tab" data-round="${r.id}">${r.id}회차</button>`).join('') + '<button class="tab" data-round="0">1~4회차 통합</button>';
 document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{selectedRound=Number(t.dataset.round);loadBoard();});
 $('#filter').innerHTML += config.branches.map(b=>`<option>${b}</option>`).join('');
 }catch(e){notify(e);}})();
