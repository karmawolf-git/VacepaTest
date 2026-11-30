import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import server

class ApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        server.DB = Path(cls.temp.name) / 'test.sqlite3'
        cls.http = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        cls.url = f'http://127.0.0.1:{cls.http.server_port}'
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()
    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.temp.cleanup()
    def setUp(self):
        with server.connect() as db:
            db.execute('DELETE FROM results')

    def request(self, path, data=None):
        request = Request(self.url + path, data=None if data is None else json.dumps(data).encode(), headers={'Content-Type':'application/json'})
        try:
            response = urlopen(request)
        except HTTPError as e:
            response = e
        return response.status, json.load(response)
    def test_rounds_and_answer_secrecy(self):
        status, data = self.request('/api/quizzes')
        self.assertEqual(status,200)
        self.assertEqual(data['branches'], [f'GH{i}' for i in range(1,10)] + ['SC1', 'SAM'])
        self.assertEqual(len(data['rounds']),4)
        self.assertEqual([r['open'] for r in data['rounds']], [True,False,False,False])
        for r in data['rounds']:
            self.assertEqual(len(r['questions']),3)
            for q in r['questions']:
                self.assertNotIn('answer',q)
                self.assertNotIn('explanation',q)
    def test_scoring_duplicate_and_shared_board(self):
        for quiz in server.rounds():
            submission = dict(round=quiz['id'],branch='SC1',name='테스트 직원',answers=[q['answer'] for q in quiz['questions']])
            status,result = self.request('/api/submit',submission)
            if not quiz['open']:
                self.assertEqual(status,400)
                continue
            self.assertEqual(status,200)
            self.assertEqual(result['score'],3)
            self.assertEqual(len(result['review']),3)
            self.assertEqual(self.request('/api/submit',submission)[0],409)
        _,results = self.request('/api/results')
        self.assertEqual(len(results),1)
    def test_invalid_submissions(self):
        base = dict(round=1,branch='GH1',name='검증 직원',answers=[0,1,2])
        for changes in [dict(branch='GH10'),dict(name=' '),dict(round=5),dict(answers=[0]),dict(answers=[True,0,0]),dict(answers=[4,0,0])]:
            self.assertEqual(self.request('/api/submit',base|changes)[0],400)
        status,result = self.request('/api/submit',base)
        self.assertEqual(status,200)
        self.assertEqual(result['score'],0)

if __name__ == '__main__':
    unittest.main()
