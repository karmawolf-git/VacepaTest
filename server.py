import argparse
import json
import os
import sqlite3
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
DB = Path(os.environ.get('QUIZ_DB', ROOT / 'data/results.sqlite3'))
BRANCHES = [f'GH{i}' for i in range(1, 10)] + ['SC1', 'SAM']

def connect():
    DB.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    db.execute('CREATE TABLE IF NOT EXISTS results (id INTEGER PRIMARY KEY, round INTEGER NOT NULL, branch TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, created_at TEXT NOT NULL, UNIQUE(round, branch, name))')
    return db

def rounds():
    return json.loads((ROOT / 'quizzes.json').read_text())

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / 'public'), **kwargs)

    def send_json(self, value, status=200):
        data = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/api/quizzes':
            public = [{**r, 'questions': [{k:v for k,v in q.items() if k not in ('answer', 'explanation')} for q in r['questions']]} for r in rounds()]
            return self.send_json({'branches': BRANCHES, 'rounds': public})
        if path == '/api/results':
            with connect() as db:
                rows = db.execute('SELECT round, branch, name, score, created_at FROM results ORDER BY score DESC, created_at ASC, id ASC').fetchall()
            return self.send_json([dict(r) for r in rows])
        if path.startswith('/api/'):
            return self.send_json({'error': '찾을 수 없는 경로입니다.'}, 404)
        return super().do_GET()

    def do_POST(self):
        if self.path != '/api/submit':
            return self.send_json({'error': '찾을 수 없는 경로입니다.'}, 404)
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 8192:
                raise ValueError('요청 크기가 올바르지 않습니다.')
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError('입력 형식이 올바르지 않습니다.')
            branch, name = data.get('branch'), data.get('name')
            if not isinstance(name, str) or not 1 <= len(name.strip()) <= 30 or branch not in BRANCHES:
                raise ValueError('지점과 이름(1~30자)을 확인해주세요.')
            quiz = next((r for r in rounds() if r['id'] == data.get('round')), None)
            if not quiz or not quiz['open'] or len(quiz['questions']) != 3:
                raise ValueError('아직 참여할 수 없는 회차입니다.')
            answers = data.get('answers')
            if not isinstance(answers, list) or len(answers) != 3 or any(type(a) is not int or not 0 <= a < len(q['options']) for a,q in zip(answers, quiz['questions'])):
                raise ValueError('세 문제에 모두 답해주세요.')
            score = sum(a == q['answer'] for a,q in zip(answers, quiz['questions']))
            with connect() as db:
                db.execute('INSERT INTO results(round,branch,name,score,created_at) VALUES(?,?,?,?,?)', (quiz['id'], branch, name.strip(), score, datetime.now(timezone.utc).isoformat()))
            return self.send_json({'score': score, 'total': 3, 'review': [{'answer': q['answer'], 'explanation': q['explanation'], 'correct': a == q['answer']} for a, q in zip(answers, quiz['questions'])]})
        except sqlite3.IntegrityError:
            return self.send_json({'error': '이 지점과 이름으로 이미 참여한 회차입니다.'}, 409)
        except (ValueError, TypeError, KeyError, json.JSONDecodeError) as e:
            return self.send_json({'error': str(e)}, 400)

if __name__ == '__main__':
    connect().close()
    parser = argparse.ArgumentParser()
    parser.add_argument('--host', default='0.0.0.0')
    parser.add_argument('--port', type=int, default=int(os.environ.get('PORT', '3000')))
    parser.add_argument('--strictPort', action='store_true')
    args = parser.parse_args()
    port = args.port
    print(f'Quiz server: http://localhost:{port}', flush=True)
    ThreadingHTTPServer((args.host, port), Handler).serve_forever()
