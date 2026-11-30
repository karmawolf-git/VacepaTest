import {readFile,mkdir,writeFile,copyFile,cp} from 'node:fs/promises';
const assets={};
for(const [path,file,type] of [['/','index.html','text/html; charset=utf-8'],['/style.css','style.css','text/css; charset=utf-8'],['/app.js','app.js','text/javascript; charset=utf-8']]) assets[path]={body:await readFile(`public/${file}`,'utf8'),type};
assets['/index.html']=assets['/'];
assets['/vascepa-hero.png']={body:(await readFile('public/vascepa-hero.png')).toString('base64'),type:'image/png',base64:true};
const generated=`const quizzes=${await readFile('quizzes.json','utf8')};\nconst assets=${JSON.stringify(assets)};\n`;
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/server/index.js',generated+(await readFile('worker/index.mjs','utf8')).replace("import { quizzes, assets } from './generated.mjs';",''));
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
await writeFile('dist/server/package.json','{"type":"module"}');

await cp('drizzle','dist/drizzle',{recursive:true});
