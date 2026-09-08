// selftest CLI 러너 — 브라우저에서 ?selftest 를 돌리고 결과를 stdout 마지막 줄과
// exit code 로 낸다. 사람이 탭을 열어 콘솔을 들여다보는 대신 쓴다.
//
// 쓰는 법 (두 줄. HTTP 로 띄워야 한다 — file:// 은 _ds 의 @import 가 안 산다):
//   npx http-server -p 5500 -s
//   node tools/selftest.mjs
//
// 다른 주소를 재려면 인자로 준다:
//   node tools/selftest.mjs http://127.0.0.1:8080/?selftest
//
// playwright 가 필요하다. 전역 설치본을 쓰려면:
//   node --experimental-... 대신 그냥 PW=$(npm root -g)/playwright/index.js 로
//   아래 PW_PATH 환경변수를 넘기면 된다.
//     PW_PATH="$(npm root -g)/playwright/index.js" node tools/selftest.mjs
//
// ★ 뷰포트를 1280x900 으로 **명시**한다. 창 크기를 안 주면 0x0 으로 접혀
//   레이아웃 검사가 엉뚱하게 실패한다(CLAUDE.md 검증 방법).
// ★ 결과를 요약하지 말 것. 통과 개수와 실패한 검사 이름을 출력 그대로 옮긴다.

const PW_PATH = process.env.PW_PATH || 'playwright';
const { chromium } = await import(PW_PATH).then((m) => m.default || m);

const URL = process.argv[2] || 'http://127.0.0.1:5500/?selftest';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const lines = [];
page.on('console', (m) => lines.push(m.type().toUpperCase() + ': ' + m.text()));
page.on('pageerror', (e) => lines.push('PAGEERROR: ' + e.message));

await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
// selftest 는 동기지만 폰트·스냅샷 이후에 다시 재는 코드가 있어 조금 기다린다.
await page.waitForTimeout(4000);
await browser.close();

// CDN(파이어베이스·폰트)이 막힌 환경에서는 리소스 오류가 줄줄이 뜬다 —
// selftest 자체와 무관하므로 눈에서 치운다. 그 밖의 오류는 전부 남긴다.
for (const l of lines) {
  if (l.includes('ERR_TUNNEL_CONNECTION_FAILED') || l.includes('ERR_NAME_NOT_RESOLVED')) continue;
  console.log(l);
}

const pass = lines.find((l) => l.includes('selftest: all '));
console.log('---');
if (pass) {
  console.log(pass.replace(/^LOG: /, ''));
  process.exit(0);
}
const fails = lines.filter((l) => l.includes('selftest FAIL') || l.includes('checks failed'));
console.log(fails.length ? 'FAILED — ' + fails.length + ' line(s) above' : 'NO SELFTEST OUTPUT');
process.exit(1);
