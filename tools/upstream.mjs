// 바퀴를 시작할 때마다: 포크한 원본을 받아 와 이 브랜치와 견준다. 원본과 내 main은 읽기만 한다.
//   node tools/upstream.mjs          받아 와서 무엇이 달라졌는지 보여 준다
//   node tools/upstream.mjs merge    달라졌으면 지금 브랜치에 합친다 (main에서는 안 한다)
import { execFileSync } from 'node:child_process';
const URL = 'https://github.com/yoonhlee/heumul_delivery', T = 'upstream/main';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), lines = (s) => (s ? s.split('\n') : []);
if (!lines(git('remote')).includes('upstream')) git('remote', 'add', 'upstream', URL);
git('remote', 'set-url', '--push', 'upstream', 'DISABLED'); // 원본에는 올리지 않는다
git('fetch', '--prune', 'upstream');
const here = git('rev-parse', '--abbrev-ref', 'HEAD'), base = git('merge-base', 'HEAD', T), news = lines(git('log', '--reverse', '--format=%h %ad %s', '--date=short', `HEAD..${T}`));
console.log(`${here} ↔ 원본 main ${git('rev-parse', '--short', T)}: 새 커밋 ${news.length}개`); for (const l of news) console.log('  ' + l);
if (news.length) {
  const theirs = lines(git('diff', '--name-only', base, T)), mine = new Set(lines(git('diff', '--name-only', base)));
  console.log(`원본에서 바뀐 파일 ${theirs.length}개, 그중 여기서도 바꾼 파일 ${theirs.filter((f) => mine.has(f)).length}개`); for (const f of theirs) console.log(`  ${mine.has(f) ? '겹침' : '    '} ${f}`);
}
for (const b of lines(git('for-each-ref', '--format=%(refname:short)', 'refs/remotes/upstream'))) if (b !== T && !/HEAD$|^upstream$/.test(b)) console.log(`아직 main에 안 들어간 원본 가지 ${b}: ${git('rev-list', '--count', `${T}..${b}`)}개 앞섬, 마지막 ${git('log', '-1', '--format=%ad %s', '--date=short', b)}`);
if (process.argv[2] === 'merge' && news.length) {
  if (here === 'main') { console.error('main에는 합치지 않는다. 작업 브랜치에서 할 것'); process.exit(1); }
  try { console.log(execFileSync('git', ['merge', '--no-edit', T], { encoding: 'utf8' })); } catch (e) { console.error(`${e.stdout || ''}\n충돌이 났다. 원본 쪽을 기준으로 풀고 시험을 다시 돌릴 것`); process.exit(1); }
}
