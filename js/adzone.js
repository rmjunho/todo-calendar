'use strict';
// 광고 자리. 애드센스가 승인되면 아래 AD 의 두 값만 채운다 — 그 전까지는 통째로
// 잠들어 있고 화면이 한 픽셀도 안 바뀐다.
//
// ============================================================================
// IMPORTANT: 광고는 **#app 바깥**에서만 산다. 안으로 옮기지 마라.
//   render() 는 마지막에 `document.getElementById('app').innerHTML = html` 로
//   화면을 통째로 갈아엎는다(calendar.js). 달 넘기기·할 일 체크·탭 전환·1분 타이머·
//   원격 스냅샷이 전부 render() 를 부른다.
//   광고를 #app 안에 두면 그때마다 <ins> 가 파괴되고 다시 만들어지며, 그때마다
//   **새 광고 요청**이 나간다. 구글은 그 반복을 무효 트래픽으로 보고 계정을
//   정지시킨다. 되돌리기 어려운 사고다.
//   그래서 #adzone 은 index.html 에서 #app 의 **형제**로 박혀 있고, render() 는
//   그 노드를 평생 건드리지 않는다. selftest 가 이 관계를 직접 검사한다.
// ============================================================================
//
// 클래식 스크립트다. import/export 를 붙이지 말 것 (js/firebase.js 외 ESM 금지).
// 로드 순서는 i18n → legal → **adzone** → auth → calendar → export → todo →
// firebase 다. 여기가 앞인 이유는 calendar.js 의 render() 가 끝에서
// syncAdZone() 을 부르기 때문이다.
//
// ⚠️ 이 파일은 **차단당해도 된다.** 광고 차단기가 파일 이름에 'ad' 가 들어간
//    스크립트를 막는 것은 흔한 일이다. 그래서 calendar.js 쪽 호출은 전부
//    `typeof syncAdZone === 'function'` 으로 감싸 두었다 — 이 파일이 통째로
//    안 와도 앱은 그대로 돈다. 그게 옳은 동작이지 버그가 아니다.

// ---------------------------------------------------------------- 설정 한 곳
// 애드센스에서 받은 값. **둘 다** 차 있어야 광고가 돈다.
//   client — 계정마다 하나. 'ca-pub-' + 숫자 16자리
//   slot   — 광고 단위마다 하나. [광고] → [광고 단위 기준] → [디스플레이 광고]
//            에서 만들면 나오는 data-ad-slot 숫자
// ★ 비워 두면 아무 일도 안 일어난다 — <ins> 를 안 만들고, 스크립트를 안 부르고,
//   --tc-ad-h 는 0 이라 탭 바도 안 움직인다. 승인 전에는 이 상태가 정답이다.
// ★ 자동 광고(Auto ads)는 켜지 마라. 구글이 DOM 아무 데나 광고를 꽂는데, 이 앱은
//   render() 가 #app 을 갈아엎으므로 꽂힌 자리가 매번 사라진다. 위의 무효 트래픽
//   문제가 그대로 재현된다. 반드시 광고 **단위**로 쓸 것.
const AD = {
  client: '',
  slot: ''
};

// 형식을 실제로 본다. 오타로 'ca-pub-' 만 들어가거나 슬롯이 비면 안 켠다 —
// 잘못된 값으로 요청을 보내면 애드센스 계정에 오류만 쌓인다.
function adConfigured() {
  return /^ca-pub-\d{10,}$/.test(AD.client) && /^\d{6,}$/.test(AD.slot);
}

// ------------------------------------------------------------------ 붙이기
let adMounted = false;   // <ins> 를 만들고 push() 한 적이 있는가 (평생 한 번)

// 애드센스 라이브러리를 부른다. index.html 의 <head> 에 이미 있으면 그걸 쓴다 —
// 심사는 <head> 의 스크립트를 보므로 승인 단계에서는 그쪽이 정본이고, 여기 것은
// 그게 없을 때를 위한 보조다.
function adLoadLib() {
  const src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + AD.client;
  if (document.querySelector('script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  s.crossOrigin = 'anonymous';
  document.head.appendChild(s);
}

function adMount(zone) {
  if (adMounted) return;
  adMounted = true;   // ★ 실패해도 다시 안 탄다. 재시도는 곧 재요청이다.

  // 표시 + 광고 단위. 표시를 먼저 두는 이유는 광고가 화면 맨 아래에 붙어서,
  // 위쪽에 있어야 "이 아래가 광고" 로 읽히기 때문이다.
  const label = document.createElement('div');
  label.className = 'ad-label';
  label.textContent = t('ad.label');

  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.style.display = 'block';
  ins.setAttribute('data-ad-client', AD.client);
  ins.setAttribute('data-ad-slot', AD.slot);
  ins.setAttribute('data-ad-format', 'horizontal');
  // 화면 폭에 맞춰 줄어들게 둔다. 폰에서 고정 폭을 주면 가로로 잘린다.
  ins.setAttribute('data-full-width-responsive', 'true');

  zone.appendChild(label);
  zone.appendChild(ins);

  // 채워졌는지 지켜본다. 애드센스는 요청이 끝나면 <ins> 에 data-ad-status 로
  // 'filled' 또는 'unfilled' 를 적는다.
  // ★ 이걸 보는 이유: 광고 차단기를 쓰거나 재고가 없으면 <ins> 가 영영 비는데,
  //   그때 자리를 미리 잡아 두면 화면 아래에 **빈 띠 60px** 이 남는다. 채워진
  //   것을 확인한 뒤에만 --tc-ad-h 를 올린다.
  // ★ 클릭·입력이 아니라 속성 변화라 위임(delegation)에 얹을 수 없다. 개별
  //   addEventListener 금지 규칙은 클릭·입력 이야기다(CLAUDE.md).
  if (window.MutationObserver) {
    const mo = new MutationObserver(() => { adMeasure(); });
    mo.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
  }

  adLoadLib();
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch (e) {
    // 라이브러리가 안 왔거나 차단기가 막았다. 여기서 던지면 render() 가 통째로
    // 끊겨 화면이 멈춘다 — 광고 하나 때문에 앱을 죽이지 않는다.
    // data-ad-status 가 영영 안 붙으므로 adMeasure() 가 자리를 0 으로 둔다.
  }
}

// ------------------------------------------------------------------- 재기
// 광고 띠가 실제로 차지하는 높이를 **재서** --tc-ad-h 에 넣는다. 이 변수를
// 탭 바의 bottom 과 본문의 padding-bottom 이 함께 읽는다(calendar.js).
// ★ 예상값을 쓰지 않는다. 반응형 광고는 폭에 따라 높이가 달라지고, 안전영역
//   (env(safe-area-inset-bottom))도 기기마다 다르다 — 잰 값만 정직하다.
function adMeasure() {
  const zone = document.getElementById('adzone');
  if (!zone) return;
  const ins = zone.querySelector('ins.adsbygoogle');
  const filled = !!ins && ins.getAttribute('data-ad-status') === 'filled';
  // 안 채워졌으면 자리를 아예 안 잡는다 — 빈 띠를 남기지 않는다.
  zone.classList.toggle('ad-on', filled);
  const h = filled ? zone.offsetHeight : 0;
  document.documentElement.style.setProperty('--tc-ad-h', h + 'px');
}

// ------------------------------------------------------------ render() 훅
// calendar.js 의 render() 가 마지막에 부른다. 여기서 하는 일은 셋뿐이다 —
// 띄울 화면인지 보고, 아직 안 붙였으면 붙이고, 높이를 다시 잰다.
function syncAdZone() {
  const zone = document.getElementById('adzone');
  if (!zone) return;

  // 탭 바가 그려져 있으면 달력 화면이다. 로그인·약관 동의 화면에는 광고를
  // 안 띄운다 — 글이 거의 없는 화면에 광고를 붙이는 것은 애드센스가 직접
  // 막는 것이고(내용 대비 광고 비중), 심사 거절 사유로 흔하다.
  // ★ state 를 안 보고 그려진 DOM 을 본다. 화면과 어긋날 수 없는 쪽이다.
  const onApp = !!document.querySelector('.tabbar');

  if (!onApp || !adConfigured()) {
    zone.classList.remove('ad-on');
    document.documentElement.style.setProperty('--tc-ad-h', '0px');
    return;
  }

  adMount(zone);
  // 언어를 바꾸면 render() 가 도는데 #adzone 은 #app 밖이라 안 다시 그려진다.
  // 표시만 여기서 맞춰 준다.
  const label = zone.querySelector('.ad-label');
  if (label) label.textContent = t('ad.label');
  adMeasure();
}

// 화면을 돌리거나 창을 줄이면 반응형 광고의 높이가 바뀐다 — 다시 안 재면
// 탭 바가 광고를 밟거나 그 위에 떠 버린다.
// ★ 클릭·입력 위임에 얹을 수 없는 **창 단위** 사건이라 여기서 직접 듣는다
//   (calendar.js 의 syncMemoBtns 와 같은 이유·같은 방식).
window.addEventListener('resize', adMeasure);
