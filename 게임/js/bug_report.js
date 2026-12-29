/* ============================================================
 *  버그 신고 — 배포판에서 사용자가 문제를 알려 오게 한다 (2026-11-09)
 *
 *  사장님 11-09 「한편, 배포하면서 버그리포트도 가능하도록 만들어야해」 → 고르심 «둘 다»
 *    (신고 묶음 파일을 만들고, 받을 주소가 정해져 있으면 보내기도)
 *
 *  · 여는 길: 어디서든 F8 · 게임설정 › 일반 › 「버그 신고」 (game_settings.js)
 *  · 모으는 것: 사용자 설명 · 지금 장면(셸 화면·시나리오·모드·턴) · 설정 · 전투 유닛 요약 · 대본 기록 끝 · 콘솔/오류 기록(최근 400줄)
 *  · 앱(일렉트론 · window.G2앱): 화면 그림·세이브·설정까지 zip 하나로 만들어 폴더를 연다 (앱/main.js «버그신고»)
 *    받을 주소(앱/신고설정.json «주소»)가 있으면 «보내기»도 된다
 *  · 브라우저(개발판): 정보 JSON 을 내려받는다 (화면 그림·세이브는 빠진다)
 * ============================================================ */
(function (root) {
  'use strict';
  var 판 = '0.1.0';

  /* ── 콘솔·오류 기록 — 가장 먼저 실려 뒤에 나는 것을 다 모은다 ── */
  var 기록 = [], 기록한도 = 400;
  function 적기(수준, 인자) {
    try {
      var 글 = Array.prototype.map.call(인자, function (a) {
        if (a instanceof Error) return a.stack || a.message;
        if (typeof a === 'object') { try { return JSON.stringify(a).slice(0, 500); } catch (e) { return String(a); } }
        return String(a);
      }).join(' ');
      기록.push(new Date().toISOString().slice(11, 23) + ' [' + 수준 + '] ' + 글.slice(0, 2000));
      if (기록.length > 기록한도) 기록.splice(0, 기록.length - 기록한도);
    } catch (e) { }
  }
  if (root.console) ['log', 'info', 'warn', 'error'].forEach(function (k) {
    var 옛 = root.console[k];
    if (typeof 옛 !== 'function') return;
    root.console[k] = function () { 적기(k, arguments); return 옛.apply(this, arguments); };
  });
  /* ── 정본 337 — 화면 속도(장 사이 시간) 최근 600장 · 신고의 «진단» 칸이 쓴다 (사장님 11-20 「혹시 로그 기능을 첨부해서 해당 로그파일만 바로 전달받으면 수정도 쉽지 않을까?」)
   *   «이동이 느리다»(아이폰 1-2)·«메탈이 아니라 CPU 로 그린다» 같은 제보를 신고 파일 하나로 가른다 ── */
  var 장사이 = [];
  (function 재기() {
    if (typeof root.requestAnimationFrame !== 'function') return;
    var 앞 = 0;
    function 한장(t) { if (앞 && t - 앞 < 2000) { 장사이.push(t - 앞); if (장사이.length > 600) 장사이.shift(); 초에넣기(t, t - 앞); } 앞 = t; root.requestAnimationFrame(한장); }
    root.requestAnimationFrame(한장);
  })();
  /* 정본 341 — 휴대폰은 옵션을 열어야 신고할 수 있어 «최근 600장»이 옵션 화면 값으로 바뀐다
   *   (사장님 11-20 「일단 패드에서 접수를 하려면 옵션을 열어서 할수밖에 없어. 느린 화면에서 바로 보낼수가 없어」)
   *   ⇒ 최근 3분을 1초씩(장면 이름·장 수·가장 긴 장) 적어 두고, 장면별 요약도 따로 — 옵션을 열기 전 느린 구간이 신고에 남는다 */
  var 초기록 = [], 장면별 = {};
  function 지금장면() {
    var 셸 = '', 맵 = '';
    try { 셸 = root.__셸 && root.__셸.수명주기 ? root.__셸.수명주기().화면 || '' : ''; } catch (e) { }
    try { var G = root.G2; 맵 = G && G.scene ? G.scene._시나리오 || G.scene['맵파일'] || '' : ''; } catch (e) { }
    return 셸 + (맵 ? ' ' + 맵 : '');
  }
  function 초에넣기(t, 사이) {
    var 초 = Math.floor(t / 1000), 끝 = 초기록[초기록.length - 1], 면 = 지금장면();
    if (!끝 || 끝.초 !== 초 || 끝.장면 !== 면) {   /* 1초 안에서 장면이 바뀌어도 칸을 새로 — 옵션 장이 앞 장면 값에 섞이지 않게 */
      끝 = { 초: 초, 장면: 면, 장: 0, 합: 0, 최장: 0 }; 초기록.push(끝); if (초기록.length > 240) 초기록.shift();
    }
    끝.장++; 끝.합 += 사이; if (사이 > 끝.최장) 끝.최장 = 사이;
    var s = 장면별[끝.장면] || (장면별[끝.장면] = { 장: 0, 합: 0, 끊김: 0 });
    s.장++; s.합 += 사이; if (사이 > 50) s.끊김++;
  }
  function 진단() {
    var o = {};
    o.화면속도 = 해(function () {
      if (!장사이.length) return null;
      var 정렬 = 장사이.slice().sort(function (a, b) { return a - b; }), 합 = 장사이.reduce(function (s, v) { return s + v; }, 0);
      var 느림 = 정렬[Math.floor(정렬.length * 0.95)] || 정렬[정렬.length - 1];
      return { 장: 장사이.length, 평균fps: Math.round(1000 / (합 / 장사이.length) * 10) / 10, 느린5퍼fps: Math.round(1000 / 느림 * 10) / 10, 끊김장_50ms넘음: 장사이.filter(function (v) { return v > 50; }).length };
    });
    /* 정본 341 — 장면별 평균 · 최근 3분 1초씩(지금에서 몇 초 전 · 장면 · fps · 가장 긴 장 ms) */
    o.장면별화면속도 = 해(function () {
      var r = {};
      Object.keys(장면별).forEach(function (k) { var s = 장면별[k]; r[k || '(모름)'] = { 장: s.장, 평균fps: Math.round(1000 / (s.합 / s.장) * 10) / 10, 끊김장_50ms넘음: s.끊김 }; });
      return r;
    });
    o.최근3분 = 해(function () {
      var 끝 = 초기록.length ? 초기록[초기록.length - 1].초 : 0;
      return 초기록.map(function (c) { return (끝 - c.초) + '초 전 · ' + (c.장면 || '(모름)') + ' · ' + Math.round(1000 / (c.합 / c.장)) + 'fps · 최장 ' + Math.round(c.최장) + 'ms'; });
    });
    o.그래픽 = 해(function () {
      var c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'), r = { webgl: !!gl, webgl2: !!(gl && root.WebGL2RenderingContext && gl instanceof root.WebGL2RenderingContext) };
      if (gl) {
        var d = gl.getExtension('WEBGL_debug_renderer_info');
        r.장치 = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        r.만든곳 = d ? gl.getParameter(d.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        r.텍스처한도 = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      }
      return r;
    });
    o.화면 = 해(function () { return { 배율: root.devicePixelRatio, 기기화면: screen.width + '×' + screen.height, 창: root.innerWidth + '×' + root.innerHeight }; });
    o.스케일러배 = 해(function () { return root.G2Scaler && G2Scaler.N ? G2Scaler.N() : null; });
    o.보기3D = 해(function () { return localStorage.getItem('리마스터3D보기'); });
    /* 정본 428 — «캐릭터가 안 보여요»(R0.1.85 PC · 재현 안 됨) — 유닛 그림이 어디서 끊겼는지 신고가 스스로 담는다
     *   요소(보임·크기)·안의 캔버스에 칠한 점이 있나·유닛 층(숨김·투명)·3D·GPU 칠하기·받기 실패한 파일(404 등) · 신고자에게 되물을 수 없다 */
    o.유닛그림 = 해(function () {
      var R = root.R; if (!R || !R.unitEls) return null;
      var 보 = function (e) { var s = getComputedStyle(e), r = e.getBoundingClientRect(); return { 보임: s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0, 크기: Math.round(r.width) + '×' + Math.round(r.height), 자리: Math.round(r.left) + ',' + Math.round(r.top) }; };
      var 칠함 = function (c) { try { var w = c.width, h = c.height; if (!w || !h) return '빈 캔버스'; var cx0 = c.getContext('2d'); if (cx0 && cx0.isContextLost && cx0.isContextLost()) return '잃음';   /* 정본 460 — 그래픽 카드가 멈췄다 돌아오면 2D 캔버스가 «잃음»이 되어 칠해도 빈다 */ var d = c.getContext('2d').getImageData(0, 0, w, h).data, n = 0; for (var i = 3; i < d.length; i += 4) if (d[i]) n++; return n + '점'; } catch (e) { return '못 읽음(' + (e && e.name) + ')'; } };
      var 키 = Object.keys(R.unitEls), 표본 = 키.slice(0, 8).map(function (k) {
        var e = R.unitEls[k], b = 보(e), 캔 = [].slice.call(e.querySelectorAll('canvas')).map(function (c) { return c.width + '×' + c.height + ' ' + 칠함(c); });
        return k + ' ' + (b.보임 ? '보임' : '숨김') + ' ' + b.크기 + ' @' + b.자리 + ' 그림:' + (e.style.backgroundImage ? '있음' : '없음') + ' 캔버스[' + 캔.join(' · ') + ']';
      });
      var 층 = []; for (var p = 키.length ? R.unitEls[키[0]].parentElement : null, i = 0; p && i < 6; p = p.parentElement, i++) { var s = getComputedStyle(p); 층.push((p.id || p.className || p.tagName).toString().slice(0, 30) + ' ' + s.display + '/' + s.visibility + '/' + s.opacity); }
      var 실패 = []; try { (performance.getEntriesByType('resource') || []).forEach(function (r) { if (r.responseStatus >= 400) 실패.push(r.responseStatus + ' ' + decodeURIComponent(String(r.name).replace(/^https?:\/\/[^/]+/, ''))); }); } catch (e) { }
      var 모든캔 = document.getElementsByTagName('canvas'), 합화소 = 0, 잃은 = 0; for (var ci = 0; ci < 모든캔.length; ci++) { 합화소 += 모든캔[ci].width * 모든캔[ci].height; }
      [].slice.call(document.querySelectorAll('.g2-sprite-layer canvas')).forEach(function (c) { try { var x = c.getContext('2d'); if (x && x.isContextLost && x.isContextLost()) 잃은++; } catch (e) { } });
      return { 수: 키.length, 표본: 표본, 층: 층, 캔버스: 모든캔.length + '장 ' + (합화소 / 1e6).toFixed(1) + 'M화소', 유닛층잃은캔버스: 잃은, GPU끔: !!root.__유닛GPU끔, 보기3D: !!document.querySelector('.g2-3d맵'), GPU칠하기: root.G2PaletteGPU && G2PaletteGPU.상태 ? G2PaletteGPU.상태() : null, 받기실패: 실패.slice(-20) };
    });
    o.모바일 = 모바일;
    o.메모리MB = 해(function () { return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' / ' + Math.round(performance.memory.jsHeapSizeLimit / 1048576) : null; });
    o.리마스터판 = 해(function () { return root.G2리마스터판 || (typeof document !== 'undefined' && document.title) || ''; });
    /* 정본 343 — 아이폰 «종료» 창구(앱 본체 R0.1.21 아이폰_시작.swift G2ExitGate)가 달렸나 · 신고 «판» 은 패치 판이라 본체가 새것인지 이것으로 가른다 */
    o.종료창구 = 해(function () { return !!(root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.g2exit); });
    return o;
  }
  /* 휴대폰(주소 «모바일=1»)은 앱 창구(G2앱)가 없다 — 신고를 zip 으로 묶어 같은 받는 곳(구글 드라이브 Apps Script · 앱/신고설정.json 과 같은 주소)으로 곧바로 보낸다 */
  var 모바일 = false; try { var 물 = String(location.search || ''); try { 물 = decodeURIComponent(물); } catch (e1) { } 모바일 = /[?&]모바일=1/.test(물); } catch (e2) { }
  var 휴대폰신고주소 = 'https://script.google.com/macros/s/AKfycbyWAiC12QPSOFv7RvUnGeJSHEbyY1YHKQQeD7mR_6XUlIhv3WrGmR-zCyBgBLtvotZU/exec';   /* 02_실행기/앱/신고설정.json «주소» 와 같게 */
  /* 압축 없는 zip (설명·정보·콘솔·화면) — 받는 쪽이 zip 으로 저장한다 */
  var 크표 = null;
  function 크32(b) { if (!크표) { 크표 = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; 크표[n] = c >>> 0; } }
    var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) x = 크표[(x ^ b[i]) & 0xFF] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
  function zip만들기(목록) {
    var 조각 = [], 가운데 = [], 자리 = 0, 엔 = new TextEncoder();
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    목록.forEach(function (f) {
      var 이름 = 엔.encode(f.이름), 몸 = f.바이트, crc = 크32(몸);
      var 머리 = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0), u32(crc), u32(몸.length), u32(몸.length), u16(이름.length), u16(0));
      조각.push(new Uint8Array(머리), 이름, 몸);
      가운데.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0), u32(crc), u32(몸.length), u32(몸.length), u16(이름.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(자리))), 이름);
      자리 += 머리.length + 이름.length + 몸.length;
    });
    var 가운데길이 = 가운데.reduce(function (s, a) { return s + a.length; }, 0);
    var 끝 = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(목록.length), u16(목록.length), u32(가운데길이), u32(자리), u16(0)));
    var 모두 = 조각.concat(가운데, [끝]), 길이 = 모두.reduce(function (s, a) { return s + a.length; }, 0), 밖 = new Uint8Array(길이), p = 0;
    모두.forEach(function (a) { 밖.set(a, p); p += a.length; });
    return 밖;
  }
  function 바64(b) { var s = '', 덩 = 0x8000; for (var i = 0; i < b.length; i += 덩) s += String.fromCharCode.apply(null, b.subarray(i, i + 덩)); return btoa(s); }
  if (root.addEventListener) {
    root.addEventListener('error', function (e) { 적기('오류', [(e.message || '') + ' @' + (e.filename || '') + ':' + (e.lineno || '') + (e.error && e.error.stack ? '\n' + e.error.stack : '')]); });
    root.addEventListener('unhandledrejection', function (e) { 적기('약속거부', [e.reason]); });
  }

  /* ── 지금 상태 모으기 — 실패해도 신고는 만든다(칸마다 감싼다) ── */
  function 해(f) { try { return f(); } catch (e) { return '읽기 실패: ' + (e && e.message); } }
  function 모으기(설명) {
    var b = root.battle, ct = root.ctrl, G = root.G2;
    return {
      판: root.G2리마스터판 || 판, 때: new Date().toISOString(), 설명: 설명 || '',
      앱: !!root.G2앱, 주소: 해(function () { return location.pathname + location.search; }),
      창: 해(function () { return root.innerWidth + '×' + root.innerHeight; }),
      셸화면: 해(function () { return root.__셸 && __셸.수명주기 ? __셸.수명주기().화면 : null; }),
      시나리오: 해(function () { return G && G.scene ? G.scene._시나리오 || G.scene['맵파일'] : null; }),
      모드: 해(function () { return ct ? ct.mode : null; }),
      턴: 해(function () { return b ? { turn: b.turn, phase: b.phase, timeIdx: b.timeIdx } : null; }),
      설정: 해(function () { return root.G2Opt && G2Opt.cfg ? JSON.parse(JSON.stringify(G2Opt.cfg)) : null; }),
      스케일러: 해(function () { return root.G2Scaler && G2Scaler.cur ? G2Scaler.cur() : null; }),
      유닛: 해(function () {
        return b && b.units ? b.units.map(function (u) {
          return [u.id, String(u.name || '').trim(), u.charCode, 'side' + u.side, '팀' + u.팀, '그룹' + u.그룹, u.x + ',' + u.y,
                  'hp' + u.hp + '/' + u.maxHp, 'job' + u.job, 'lv' + u.level, u.alive ? '' : '죽음'].join(' ');
        }) : null;
      }),
      대본기록: 해(function () {
        var L = root.__SCE런타임 && __SCE런타임.로그 && __SCE런타임.로그.줄;
        return L ? L.slice(-60).map(function (x) { return (x.수준 || '') + ' ' + (x.글 || ''); }) : null;
      }),
      브라우저: 해(function () { return navigator.userAgent; }),
      진단: 진단(),   /* 정본 337 — 화면 속도 · 그래픽 장치 · 배율 · 스케일러 · 3D */
      배경음점검: 배경음점검   /* 정본 362 — 원본·CD 경로 · /CD/2·/CD/11 응답 */
    };
  }

  /* ── 신고 창 (DOM 덮개 — 게임 그림과 상관없이 늘 같은 자리) ── */
  var 창 = null, 찍은화면 = null, 주소있음 = false;
  function 닫기() { if (창 && 창.parentNode) 창.parentNode.removeChild(창); 창 = null; 찍은화면 = null; }
  function 알림(글) { var e = 창 && 창.querySelector('.g2신고-알림'); if (e) e.textContent = 글; }
  function 내려받기(이름, 글) {
    var a = document.createElement('a'), u = URL.createObjectURL(new Blob([글], { type: 'application/json' }));
    a.href = u; a.download = 이름; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); if (a.parentNode) a.parentNode.removeChild(a); }, 1000);
  }
  function 만들기(보내기) {
    var 설명 = (창.querySelector('textarea').value || '').trim();
    if (!설명) { 알림('무엇이 잘못됐는지 한 줄이라도 적어 주세요.'); return; }
    var 정보 = 모으기(설명), 콘솔 = 기록.join('\n');
    if (root.G2앱 && typeof root.G2앱.버그신고 === 'function') {
      알림(보내기 ? '묶어서 보내는 중…' : '묶는 중…');
      root.G2앱.버그신고({ 정보: JSON.stringify(정보, null, 1), 콘솔: 콘솔, 설명: 설명, 화면: 찍은화면, 보내기: !!보내기 })
        .then(function (r) {
          if (!r) { 알림('만들지 못했습니다.'); return; }
          var 말 = '만들었습니다 — ' + r.파일;
          if (보내기) 말 += r.보냄 ? ' · 보냈습니다. 고맙습니다!' : ' · 보내지 못했습니다(' + (r.실패 || '?') + ') — 파일을 직접 보내 주세요.';
          알림(말);
        }, function (e) { 알림('만들지 못했습니다: ' + (e && e.message)); });
      return;
    }
    /* 휴대폰 — zip 으로 묶어 받는 곳으로 곧바로 (정본 337) · 응답은 못 읽는다(다른 주소라) — 보낸 것까지만 알린다 */
    if (모바일) {
      try {
        var 엔 = new TextEncoder(), 이름 = '버그신고_휴대폰_' + 정보.때.replace(/[-:]/g, '').replace('T', '_').slice(0, 15) + '.zip';
        var 목록 = [{ 이름: '설명.txt', 바이트: 엔.encode(설명) }, { 이름: '정보.json', 바이트: 엔.encode(JSON.stringify(정보, null, 1)) }, { 이름: '콘솔.txt', 바이트: 엔.encode(콘솔) }];
        if (찍은화면) 목록.push({ 이름: '화면.png', 바이트: Uint8Array.from(atob(찍은화면), function (ch) { return ch.charCodeAt(0); }) });
        if (튕김글) 목록.push({ 이름: '튕김기록.txt', 바이트: 엔.encode(튕김글) });   /* 정본 371 */
        var 묶음 = zip만들기(목록);
        알림('보내는 중…');
        fetch(휴대폰신고주소, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ 이름: 이름, 설명: 설명.slice(0, 2000), zip: 바64(묶음) }) })
          .then(function () { 알림('보냈습니다. 고맙습니다! (' + 이름 + ')'); }, function (e) { 알림('보내지 못했습니다 — 인터넷을 확인해 주세요 (' + (e && e.message) + ')'); });
      } catch (e3) { 알림('만들지 못했습니다: ' + (e3 && e3.message)); }
      return;
    }
    /* 브라우저(개발판) — 정보만 내려받는다 */
    내려받기('버그신고_' + 정보.때.replace(/[:.]/g, '-') + '.json', JSON.stringify({ 정보: 정보, 콘솔: 기록 }, null, 1));
    알림('정보 파일을 내려받았습니다 (브라우저에서는 화면 그림·세이브가 빠집니다).');
  }
  /* 정본 362 — 배경음 점검(신고 창을 열 때 미리) · 서버가 아는 원본·CD 경로와 /CD/n 이 돌려준 것 — 서버 쪽 실패 까닭은 신고에 안 남아 «왜 안 나오나»를 못 가렸다
   *   (신고 버그신고_휴대폰_20261120_202452 · 아이패드 미니6 R0.1.43 「브금은 여전히 안나옵니다」) */
  var 배경음점검 = null;
  /* 정본 371 — 휴대폰 튕김 기록: 화면 오류를 본체 «/crashlog» 로 남기고(기록만 · 보내지 않음) · 버그 신고에 튕김 기록을 담는다
   *   (사장님 11-22 「모바일도 해야지」 · 튕김 판정은 본체가 운영체제 종료 까닭으로 한다 — 본체.js 주석) */
  var 튕김글 = '', 화면오류수 = 0;
  if (모바일) {
    var 화면오류 = function (글) { if (++화면오류수 > 30) return; try { fetch('http://127.0.0.1:47861/crashlog', { method: 'POST', mode: 'no-cors', body: String(글).slice(0, 3000) }).catch(function () { }); } catch (e) { } };
    root.addEventListener('error', function (e) { 화면오류((e && e.message) + ' @ ' + (e && e.filename || '').replace(/^.*\//, '') + ':' + (e && e.lineno) + ' ' + (e && e.error && e.error.stack || '')); });
    root.addEventListener('unhandledrejection', function (e) { 화면오류('약속 오류 ' + (e && e.reason && (e.reason.stack || e.reason.message) || e && e.reason)); });
    /* 정본 400 — 마지막 상태: 30초마다 · 뒤로 넘어갈 때 본체 «/laststate» 에 덮어쓴다 — 메모리 부족 튕김처럼 꺼지기 전에 아무것도 못 남기는 때를 위해
     *   다음에 켤 때 튕김이 있으면 본체가 튕김 기록에 한 줄 붙인다 (이용 안내 «끊김 전후의 게임 진행 기록과 메모리 사용량» 안 · 사장님 11-23) */
    var 마지막상태보낸때 = 0, 마지막상태열쇠 = '';
    var 마지막상태보내기 = function (바뀔때만) {
      try {
        var o = { 때: new Date().toISOString(), 켠뒤초: Math.round(performance.now() / 1000) };
        try { o.화면 = root.__셸 && root.__셸.수명주기 ? root.__셸.수명주기().화면 || '' : ''; } catch (e1) { }
        try { var G = root.G2; o.맵 = G && G.scene ? G.scene._시나리오 || G.scene['맵파일'] || '' : ''; } catch (e2) { }
        try { if (root.ctrl) o.모드 = root.ctrl.mode; if (root.battle) o.턴 = root.battle.turn + '/' + root.battle.phase; } catch (e3) { }
        try { var R0 = root.R; if (R0 && R0.cam) { o.기울기 = Math.round(R0.cam.tilt || 0); o.켬3D = !!(R0.host && R0.host.classList && R0.host.classList.contains('g2-3d맵')); } } catch (e4) { }
        try { if (root.G2Scaler && root.G2Scaler.cur) o.스케일러 = root.G2Scaler.cur(); } catch (e5) { }
        try { if (root.localStorage && root.localStorage.getItem('g2.팔레트GPU끔') === '1') o.팔레트GPU끔 = true; } catch (e5b) { }   /* 정본 592 — 껐는데도 죽는지 신고로 가린다 */
        try { if (root.localStorage && root.localStorage.getItem('g2.전투3D굽기끔') === '1') o.전투3D굽기끔 = true; } catch (e5c) { }   /* 정본 701 — 3D 굽기까지 끈 뒤에도 죽는지 */
        try { if (performance.memory) o.메모리MB = Math.round(performance.memory.usedJSHeapSize / 1048576) + ' / ' + Math.round(performance.memory.jsHeapSizeLimit / 1048576); } catch (e6) { }
        /* 캔버스 — 그림 메모리를 가장 많이 먹는다(화면에 붙은 것만 셈) */
        try { var cs = document.getElementsByTagName('canvas'), 화소 = 0; for (var ci = 0; ci < cs.length; ci++) 화소 += (cs[ci].width * cs[ci].height) || 0; o.캔버스 = cs.length + '장 ' + (화소 / 1e6).toFixed(1) + 'M화소'; o.요소 = document.getElementsByTagName('*').length; } catch (e7) { }
        /* 정본 577 — 5초마다 살펴 화면·맵·모드·3D 가 바뀌었을 때만 바로 보낸다(그 밖엔 30초마다) — 켜고 33초 만에 꺼진 튕김에 마지막 상태가 하나도 없었다(튕김기록_휴대폰_20261203_003541) */
        var 열쇠 = [o.화면, o.맵, o.모드, o.켬3D, o.기울기, o.스케일러].join('|'), 지금 = Date.now();
        if (바뀔때만 && 열쇠 === 마지막상태열쇠 && 지금 - 마지막상태보낸때 < 30000) return;
        마지막상태열쇠 = 열쇠; 마지막상태보낸때 = 지금;
        fetch('http://127.0.0.1:47861/laststate', { method: 'POST', mode: 'no-cors', body: JSON.stringify(o) }).catch(function () { });
      } catch (e) { }
    };
    /* 정본 454 — 켤 때 한 번: 지난 튕김이 네이티브 충돌·메모리 부족이고 그때 스케일러가 3·4배였으면 2배로 낮춘다(G2Scaler.튕김낮추기)
     *   본체가 켤 때 튕김 기록에 «[튕김] …» 다음 줄로 «[마지막 상태] {…스케일러…}» 를 붙인다(본체.js 지난상태) · 같은 튕김은 한 번만(g2.튕김낮춤확인 = 그 줄의 때) */
    var 튕김살피기 = function () {
      fetch('http://127.0.0.1:47861/crashlog', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (글) {
        var 줄 = String(글 || '').split('\n'), 본 = ''; try { 본 = root.localStorage.getItem('g2.튕김낮춤확인') || ''; } catch (e0) { }
        for (var i = 줄.length - 1; i >= 0; i--) {
          if (줄[i].indexOf('[튕김]') < 0 || !/네이티브 충돌|메모리 부족|CRASH|LOW_MEMORY|그림 프로세스 죽음/.test(줄[i])) continue;
          var 때 = 줄[i].split(' ')[0]; if (!때 || 때 <= 본) return;
          try { root.localStorage.setItem('g2.튕김낮춤확인', 때); } catch (e1) { }
          for (var j = i + 1; j < Math.min(줄.length, i + 6); j++) {
            var m = /\[마지막 상태\] (\{.*\})\s*$/.exec(줄[j]); if (!m) continue;
            var 상 = null; try { 상 = JSON.parse(m[1]); } catch (e2) { }
            if (상 && 상.스케일러 && root.G2Scaler && root.G2Scaler.튕김낮추기) root.G2Scaler.튕김낮추기(상.스케일러);
            /* 정본 562 — 스케일러가 이미 2배 이하(더 낮출 것 없음)인데 3D 로 전투 중 꺼졌으면 다음 실행은 3D 를 끈다(원작 평면 · 기울기 0) + 알림
             *   신고 튕김기록_휴대폰_20261201_215733·215827·223528·223607·20261202_000550 — AYN Odin2(Adreno 740 · 웹뷰 Chrome 101) xbrz2n 3D 로 1-1·2-1 전투 시작 때 네이티브 충돌 다섯 번
             *   (같은 칩 Odin2 Mini·Portal 은 웹뷰 Chrome 109 로 3D 전투 기록 있음) · 사장님 12-02 「일단 문제가 되는 원인 파악해서 수정해야지」 · 끄기 __튕김3D끔막음 */
            if (상 && 상.켬3D && /^BATTLE/.test(String(상.화면 || '')) && !root.__튕김3D끔막음 && root.G2Scaler && root.G2Scaler.factor &&
                (root.G2Scaler.factor(상.스케일러) | 0) <= 2 && root.G2공유시점 && root.G2공유시점.읽기('tilt') > 0) {
              root.G2공유시점.쓰기('tilt', 0);
              try { if (typeof root.G2시점다시적용 === 'function') root.G2시점다시적용(); } catch (e3) { }
              try { if (root.console) root.console.warn('[3D] 지난번에 3D 전투를 시작하다 게임이 꺼져(튕김) 3D 를 껐습니다'); } catch (e4) { }
              if (root.G2Scaler.알림) root.G2Scaler.알림('지난번에 3D 전투를 시작하다 게임이 꺼져 3D 화면을 껐습니다.\n게임 설정 › 화면 › 3D 기울기에서 다시 켤 수 있습니다.');
            }
            /* 정본 592 — 웹뷰 그림 프로세스가 전투 중 죽었으면(새 앱 1001) 다음부터 유닛·맵 색 바꾸기를 그래픽 카드(WebGL2 · palettegpu.js) 대신 CPU 로
             *   신고 튕김기록_휴대폰_20261204_010632·011037·013035 — AYN Odin2 웹뷰 101 · 1-1(3D 켬·끔)·2-1(기울기 0 · 3D 끔) 전투 시작(BOOTSTRAP) 15~21초에 «충돌»
             *   ⇒ 3D 가 아니다(562 짐작 틀림) · 전투에서만 쓰는 그래픽 카드 길은 팔레트 GPU(WebGL2 그림을 2D 판으로 옮김) · 끄기 __튕김팔레트끔막음 */
            /* 정본 712 — 마을·월드에서 죽어도 팔레트 GPU(마을 대사창 어둡게도 같은 길 · towntalk.js 어GPU준비)를 끈다 · 3D 굽기 끔(701)은 전투에서 죽었을 때만 */
            if (상 && /그림 프로세스 죽음/.test(줄[i]) && /^(BATTLE|TOWN|WORLD)/.test(String(상.화면 || '')) && !root.__튕김팔레트끔막음) {
              var 이미 = ''; try { 이미 = root.localStorage.getItem('g2.팔레트GPU끔') || ''; } catch (e5) { }
              if (이미 !== '1') {
                try { root.localStorage.setItem('g2.팔레트GPU끔', '1'); } catch (e6) { }
                try { if (root.console) root.console.warn('[튕김] 지난번 전투 중 화면 그림 프로세스가 죽어 팔레트 GPU 를 껐습니다(CPU 로 칠함)'); } catch (e7) { }
                if (root.G2Scaler && root.G2Scaler.알림) root.G2Scaler.알림('지난번 전투 중 화면이 꺼져, 이 기기에서는 그래픽 가속 일부를 끄고 그립니다.\n게임 속도가 조금 느려질 수 있습니다.');
              } else if (상.팔레트GPU끔 && /^BATTLE/.test(String(상.화면 || '')) && !root.__튕김3D굽기끔막음) {
                /* ★ 정본 701 — 팔레트 GPU 를 끈 «뒤에도» 전투에서 또 죽었으면 다음 단계: 3D 맵을 아예 굽지 않는다(리마스터3D.js 스위치 · 3D 를 꺼도 전투마다 WebGL 판을 지어 두었다)
                 *   신고 튕김기록_휴대폰_20261222_002800·002841·002937 — 웹뷰 101 · 1-1 전투 시작(BOOTSTRAP) 11~20초 «충돌» 4분 새 네 번 · 3D 끔 · 기울기 0 · 팔레트GPU끔 켜진 채 */
                var 이미3 = ''; try { 이미3 = root.localStorage.getItem('g2.전투3D굽기끔') || ''; } catch (e8) { }
                if (이미3 !== '1') {
                  try { root.localStorage.setItem('g2.전투3D굽기끔', '1'); } catch (e9) { }
                  try { if (root.console) root.console.warn('[튕김] 팔레트 GPU 를 끈 뒤에도 전투 중 화면 그림 프로세스가 죽어 3D 맵 굽기를 껐습니다'); } catch (e10) { }
                  if (root.G2Scaler && root.G2Scaler.알림) root.G2Scaler.알림('지난번 전투 중 화면이 또 꺼져, 이 기기에서는 3D 맵을 쓰지 않고 원작 화면으로 그립니다.');
                }
              }
            }
            break;
          }
          return;
        }
      }).catch(function () { });
    };
    /* 정본 585 — 안드로이드 앱의 웹뷰(Android System WebView)가 오래된 판이면 Play 스토어 업데이트를 한 번 안내한다(같은 판이면 다시 안 띄움)
     *   AYN Odin2 · 웹뷰 Chrome 101 · 초반 튕김(정본 562·577) — 같은 칩 Odin2 Mini·Portal 은 웹뷰 109 로 3D 전투 기록 있음 ⇒ 109 미만 · 사장님 12-03 「안내는 띄워주고」 · 끄기 __웹뷰안내끔 */
    var 웹뷰살피기 = function () {
      try {
        var ua = String((root.navigator && root.navigator.userAgent) || '');
        if (root.__웹뷰안내끔 || !/Android/.test(ua) || !/; wv\)/.test(ua)) return null;
        var m = /Chrome\/(\d+)/.exec(ua), 판 = m ? +m[1] : 0;
        if (!판 || 판 >= 109) return null;
        var 본 = ''; try { 본 = root.localStorage.getItem('g2.웹뷰안내') || ''; } catch (e0) { }
        if (본 === String(판)) return null;
        try { root.localStorage.setItem('g2.웹뷰안내', String(판)); } catch (e1) { }
        var 글 = '이 기기의 «Android System WebView» 가 오래된 판(' + 판 + ')입니다.\nPlay 스토어에서 업데이트하면 게임이 더 안정적으로 돕니다.';
        if (root.G2Scaler && root.G2Scaler.알림) root.G2Scaler.알림(글);
        return 글;
      } catch (e) { return null; }
    };
    if (root.document && root.document.addEventListener && typeof setInterval === 'function') {   /* 화면·타이머가 있을 때만(노드 시험에서는 안 건다) */
      setTimeout(튕김살피기, 2500);
      setTimeout(웹뷰살피기, 4000);
      setInterval(function () { if (!root.document.hidden) 마지막상태보내기(true); }, 5000);
      root.document.addEventListener('visibilitychange', function () { if (root.document.hidden) 마지막상태보내기(); });
    }
  }
  function 배경음살피기() {
    배경음점검 = { 상태: '재는 중' };
    var 결과 = {};
    var 트랙 = function (n) {
      return fetch('/CD/' + n, { headers: { Range: 'bytes=0-43' }, cache: 'no-store' })
        .then(function (r) { 결과['CD' + n] = r.status + ' ' + (r.headers.get('content-type') || '') + ' ' + (r.headers.get('content-range') || r.headers.get('content-length') || ''); return r.arrayBuffer(); })
        .then(function () { }, function (e) { 결과['CD' + n] = '실패 ' + (e && e.message); });
    };
    var 환경 = fetch('/__환경', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (e) {
      결과.원본경로 = e && e.원본경로; 결과.CD경로 = e && e.CD경로; 결과.CD찾음 = e && e.CD찾음; 결과.세이브경로 = e && e.세이브경로;
      if (e && e.CD음악) 결과.CD음악 = e.CD음악;   /* 정본 529 — 새 앱 서버: CD 폴더 목록·cue 풀이 · 지금 고른 이미지 */
    }, function (e) { 결과.환경 = '실패 ' + (e && e.message); });
    /* 휴대폰 — 앱 설치 서버(본체 47861 /cdcheck)의 CD폴더·원본 폴더 파일 목록과 cue 안 FILE (사장님은 신고자에게 되물을 수 없다 · 11-21) */
    var 설치CD = !모바일 ? Promise.resolve() : fetch('http://127.0.0.1:47861/cdcheck', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { 결과.설치CD = j; }, function (e) { 결과.설치CD = '실패 ' + (e && e.message); });
    /* 정본 371 — 휴대폰 튕김 기록(본체 /crashlog)을 신고 묶음에 */
    var 튕김 = !모바일 ? Promise.resolve() : fetch('http://127.0.0.1:47861/crashlog', { cache: 'no-store' }).then(function (r) { return r.text(); })
      .then(function (t) { 튕김글 = t || ''; }, function () { });
    Promise.all([환경, 트랙(2), 트랙(11), 설치CD, 튕김]).then(function () { 배경음점검 = 결과; }, function () { 배경음점검 = 결과; });
  }
  /* ★ 정본 410 — 배경음 재생이 실패하면(audio.js «[BGM] 원본 CD 를 못 읽었습니다») 하루 한 번 배경음 점검을 돌려 «배경음진단_…zip» 으로 보낸다
   *   사장님 11-23 「같은 원본으로 설치했는데 윈도우판은 배경음이 나오는데, 안드로이드(ayn thor)게임기에서는 안나온다는 제보도 있어」·
   *   「아까 bgm문제 관련하여 윈도우, 안드로이드스마트폰은 잘 작동하는데, 아까 말한 안드로이드 게임기에서만 배경음이 안나온다고 하네. 이부분도 확인꼭 해줘.」
   *   성능 기록(AYN Thor · 웹뷰 크롬 109)에는 «트랙 11 을 안 틉니다»만 있고 까닭(CD 경로·/CD 응답·설치 폴더)이 없었다 — 신고자에게 되물을 수 없다
   *   앱(PC)·휴대폰만 · 이용 안내 «오류 기록» 수집 · 하루 한 번 */
  var 배경음진단보냄 = false;
  function 배경음진단보내기(까닭) {
    if (배경음진단보냄 || !(모바일 || root.G2앱)) return false;
    try { if (navigator.webdriver) return false; } catch (e웹) { }
    var 오늘 = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem('g2.배경음진단날') === 오늘) return false; localStorage.setItem('g2.배경음진단날', 오늘); } catch (e날) { }
    배경음진단보냄 = true;
    try { 배경음살피기(); } catch (e살) { return false; }
    var 기다림 = 0;
    (function 보면() {
      if (배경음점검 && 배경음점검.상태 === '재는 중' && ++기다림 < 40) { setTimeout(보면, 250); return; }
      try {
        var 정보 = 모으기('배경음 진단(저절로) — ' + (까닭 || ''));
        var 엔 = new TextEncoder(), 때 = new Date(), 붙 = function (n) { return (n < 10 ? '0' : '') + n; };
        var 이름 = '배경음진단_' + (모바일 ? '휴대폰' : 'PC') + '_' + 때.getFullYear() + 붙(때.getMonth() + 1) + 붙(때.getDate()) + '_' + 붙(때.getHours()) + 붙(때.getMinutes()) + 붙(때.getSeconds()) + '.zip';
        var zip = zip만들기([{ 이름: '정보.json', 바이트: 엔.encode(JSON.stringify(정보, null, 1)) }, { 이름: '콘솔끝.txt', 바이트: 엔.encode(기록.slice(-80).join('\n')) }]);
        fetch(휴대폰신고주소, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ 이름: 이름, 설명: String(정보.설명).slice(0, 1000), zip: 바64(zip) }) }).catch(function () { });
      } catch (e보) { }
    })();
    return true;
  }
  /* ★ 정본 428 — 전투에서 유닛이 «하나도 안 그려진» 채로 있으면 앱이 스스로 알아채 고쳐 보고, 그래도 안 되면 진단을 저절로 보낸다
   *   신고(R0.1.85 PC · 3-5A · 맵·HUD 는 보이는데 유닛 몸만 없음)는 재현이 안 됐고 신고자에게 되물을 수 없다
   *   (사장님 11-23 「내가 어떻게 개별적으로 전달하냐고!」) ⇒ 사람에게 «다시 신고해 달라»고 하지 않는다
   *   전투 대기(FRAME_IDLE) · 살아 있는 유닛 둘 이상 · 3초마다: 상자가 없거나 상자 안 캔버스에 칠한 점이 하나도 없으면 «안 보임»
   *   9초 이어지면 유닛 상자를 다시 짓게 한다(updateUnit — 층이 비면 다시 지음) · 18초 이어지면 고치기 전후 상태를 담아 하루 한 번 «유닛안보임진단_…zip» */
  var 유닛감시 = { 연속: 0, 고친앞: null, 보냄: false, 고친때: 0 };
  function 점있나(c) { try { if (!c.width || !c.height) return false; var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (var i = 3; i < d.length; i += 4) if (d[i]) return true; } catch (e) { return true; } return false; }   /* 못 읽으면 «있음»으로 — 잘못 알리지 않게 */
  function 유닛안보이나() {
    var R = root.R, B = root.battle, C = root.ctrl;
    if (!R || !R.unitEls || !B || !B.units || !C || C.mode !== 'FRAME_IDLE') return null;
    try { var 셸 = root.__셸 && root.__셸.수명주기 ? root.__셸.수명주기().화면 : ''; if (셸 && 셸 !== 'BATTLE') return null; } catch (e) { }
    var 살아 = B.units.filter(function (u) { return u && u.alive !== false && !u.감춤 && u.hp > 0; });
    if (살아.length < 2) return null;
    /* ★ 정본 436 — «몸» 층만 센다. 그림자(_shd) 캔버스까지 세면 몸이 비어도 «칠함»이 됐다
     *   (신고 R0.1.93 9-8 «케릭터가그림자만남았어요»: 그림자 1888점 · 몸 0점인데 감시가 못 잡았다) */
    var 상자 = 0, 칠함 = 0;
    for (var i = 0; i < 살아.length && 상자 < 6; i++) {
      var e = R.unitEls[살아[i].id]; if (!e || e.style.display === 'none') continue;
      var 층들 = (e._layers || []).filter(function (L) { return L && L.el && L.el.style.display !== 'none'; });
      if (!층들.length) continue;   /* 지금 몸을 안 그리는 유닛(연출로 감춤 등)은 안 센다 */
      상자++;
      for (var k = 0; k < 층들.length; k++) {
        var 판 = 층들[k].el._판;
        if (판 && 판.style.display !== 'none' ? 점있나(판) : !!층들[k].el.style.backgroundImage) { 칠함++; break; }
      }
      if (칠함) return false;   /* 하나라도 칠했으면 그만 읽는다 — 정상일 때는 유닛 하나만 읽는다 */
    }
    if (!상자) return null;
    return 칠함 === 0;   /* 상자가 하나도 없어도 «안 보임» */
  }
  function 유닛다시짓기(GPU끔, 새캔버스) {
    var R = root.R, B = root.battle;
    /* ★ 정본 436 — 빈 그림이 담긴 장 캐시·유닛 GPU 판까지 비운다(상자만 다시 지으면 같은 빈 장을 또 칠했다)
     *   두 번째(GPU끔)부터는 유닛 몸을 그래픽 카드 없이(CPU 길로) 칠한다 — render.js 유닛공급자 */
    try {
      var 바들 = R._유닛바탕, G = root.G2PaletteGPU;
      if (바들 && G) Object.keys(바들).forEach(function (f) { var 판들 = 바들[f] && 바들[f].판; if (판들) Object.keys(판들).forEach(function (k) { if (판들[k]) G.버리기(판들[k]); }); });
      R._유닛바탕 = null; R._uurl = {};
    } catch (e1) { }
    if (GPU끔) root.__유닛GPU끔 = true;
    /* ★ 정본 460 — 몸 캔버스도 새로 만든다: 그래픽 카드가 멈췄다 돌아오면 옛 캔버스가 «잃음»이라 무엇을 칠해도 빈 채였다(같은 캔버스에 다시 칠하던 옛 길로는 안 나음 · 고성능 카드 신고) */
    if (새캔버스) B.units.forEach(function (u) { var e = u && R.unitEls[u.id]; if (!e) return; (e._layers || []).forEach(function (L) { if (L && L.el && L.el._판) { try { if (L.el._판.parentNode) L.el._판.parentNode.removeChild(L.el._판); } catch (x) { } L.el._판 = null; } }); });
    /* ★ 정본 522 — 유닛 그림 공급자(파일마다 프레임 캔버스를 쥔 캐시)도 지금 색판으로 새로 만든다 — 그래픽 카드가 멈췄다 돌아오면 «잃음» 표시 없이 그 캔버스들이 비어
     *   몸 캔버스를 새로 만들어도 빈 조각을 옮겨 그렸다 (신고 유닛안보임진단_PC_20261129_105251 · R0.1.145 · 4-3F · RTX 4070 Ti · 앞서 그래픽 카드 958ms 멈춤 · 몸 0점 · 잃은 캔버스 0 —
     *   같은 갈래 4060 Ti(510) · 5070 Ti(460)) · 팔레트만갈기 = 색판 걸음과 같은 길(공급자 · 바닥·타일 그림 다시) · 끄개 __공급자다시끔 */
    if (새캔버스 && !root.__공급자다시끔 && R.팔레트만갈기 && R._palette) { try { R.팔레트만갈기(R._palette); } catch (e공) { } }
    B.units.forEach(function (u) { var e = u && R.unitEls[u.id]; if (e) { e._layerSig = null; (e._layers || []).forEach(function (L) { if (L && L.el) L.el._url = null; }); } try { R.updateUnit(u); } catch (e2) { } });
    try { if (R.apply) R.apply(); } catch (e3) { }
  }
  function 유닛진단보내기(까닭) {
    if (유닛감시.보냄 || !(모바일 || root.G2앱)) return false;
    try { if (navigator.webdriver) return false; } catch (e웹) { }
    var 오늘 = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem('g2.유닛진단날') === 오늘) return false; localStorage.setItem('g2.유닛진단날', 오늘); } catch (e날) { }
    유닛감시.보냄 = true;
    try {
      var 정보 = 모으기('유닛 안 보임 진단(저절로) — ' + (까닭 || ''));
      정보.고치기전유닛그림 = 유닛감시.고친앞;
      var 엔 = new TextEncoder(), 때 = new Date(), 붙 = function (n) { return (n < 10 ? '0' : '') + n; };
      var 이름 = '유닛안보임진단_' + (모바일 ? '휴대폰' : 'PC') + '_' + 때.getFullYear() + 붙(때.getMonth() + 1) + 붙(때.getDate()) + '_' + 붙(때.getHours()) + 붙(때.getMinutes()) + 붙(때.getSeconds()) + '.zip';
      var zip = zip만들기([{ 이름: '정보.json', 바이트: 엔.encode(JSON.stringify(정보, null, 1)) }, { 이름: '콘솔끝.txt', 바이트: 엔.encode(기록.slice(-150).join('\n')) }]);
      fetch(휴대폰신고주소, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ 이름: 이름, 설명: String(정보.설명).slice(0, 1000), zip: 바64(zip) }) }).catch(function () { });
    } catch (e보) { }
    return true;
  }
  if (typeof setInterval === 'function' && typeof document !== 'undefined') setInterval(function () {
    try {
      if (document.hidden) return;
      var 안 = 유닛안보이나();
      if (안 !== true) { if (안 === false && 유닛감시.고친때) { console.warn('[유닛감시] 다시 보인다 — 고친 뒤 ' + Math.round((Date.now() - 유닛감시.고친때) / 1000) + '초 (그래픽 카드 없이 · 새 캔버스)'); 유닛감시.고친때 = 0; } 유닛감시.연속 = 0; return; }
      유닛감시.연속++;
      if (유닛감시.연속 === 3) {
        try { 유닛감시.고친앞 = 진단().유닛그림; } catch (e진) { }
        /* ★ 정본 460 — 9초째에 곧바로 그래픽 카드 없이 · 몸 캔버스도 새로 (옛: 9초 GPU 길로 다시 · 18초 CPU 길 — 같은 캔버스라 둘 다 빈 채 · 고성능 카드에서도 18초 빈 채) */
        console.warn('[유닛감시] 전투 유닛이 9초째 하나도 안 그려졌다 — 그래픽 카드 없이 · 몸 캔버스를 새로 만들어 다시 짓는다');
        유닛다시짓기(true, true); 유닛감시.고친때 = Date.now();
      }
      if (유닛감시.연속 === 6) {
        console.warn('[유닛감시] 그래픽 카드 없이 · 새 캔버스로 다시 지어도 안 보인다 — 진단을 보내고 한 번 더 짓는다');
        유닛진단보내기('그래픽 카드 없이 · 새 캔버스로 다시 지어도 18초째 안 보임');
        /* ★ 정본 492 — 3·4배 스케일러면 그 자리에서 2배로 낮춘다(그림 메모리 ¼) · 그 뒤 다시 짓기 · 다시 보이면 위 «다시 보인다» 줄에 남는다 */
        try { var 낮 = root.G2Scaler && root.G2Scaler.메모리낮추기 && root.G2Scaler.메모리낮추기(); if (낮) { 유닛감시.낮춤 = 낮; console.warn('[유닛감시] 스케일러를 ' + 낮 + ' 로 낮추고 다시 짓는다'); } } catch (e낮) { }
        유닛다시짓기(true, true);
      }
    } catch (e) { }
  }, 3000);
  function 열기() {
    if (창) return;
    try { 배경음살피기(); } catch (e배) { 배경음점검 = { 상태: '못 잼 ' + (e배 && e배.message) }; }
    var 시작 = function () {
      창 = document.createElement('div');
      창.className = 'g2신고';
      창.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:15px "Malgun Gothic",sans-serif;';
      창.innerHTML =
        '<div style="background:#1c2620;border:2px solid #7c9478;color:#f0e0a0;padding:18px 20px;width:min(560px,92vw);box-shadow:0 8px 30px #000">' +
        '<div style="font-size:19px;margin-bottom:8px">버그 신고</div>' +
        '<div style="color:#c8b890;font-size:13px;line-height:1.6;margin-bottom:10px">무엇이 잘못됐는지, 어떻게 하다 그랬는지 적어 주세요.<br>' +
        '지금 화면 그림 · 장면 정보 · 세이브 · 기록을 함께 묶습니다.</div>' +
        '<textarea style="width:100%;height:130px;box-sizing:border-box;background:#0e1410;color:#f0e0a0;border:1px solid #5e7660;font:14px \'Malgun Gothic\',sans-serif;padding:8px" placeholder="예) 24-1A 에서 아수라파천무가 안 나가요"></textarea>' +
        '<div class="g2신고-알림" style="min-height:20px;margin:8px 0;color:#ffcf8a;font-size:13px;word-break:break-all"></div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end">' +
        (모바일 ? '' : '<button data-k="만들기">묶음 파일 만들기</button>') +   /* 휴대폰은 파일을 남길 수 없다 — 보내기만 */
        (주소있음 || 모바일 ? '<button data-k="보내기">만들어서 보내기</button>' : '') +
        '<button data-k="닫기">닫기 (Esc)</button></div></div>';
      Array.prototype.forEach.call(창.querySelectorAll('button'), function (bt) {
        bt.style.cssText = 'font:14px "Malgun Gothic",sans-serif;color:#f8e890;background:#4a5e4a;border:2px solid #1c1c1c;padding:6px 14px;cursor:pointer';
        bt.addEventListener('click', function (e) {
          e.stopPropagation();
          var k = bt.getAttribute('data-k');
          if (k === '닫기') 닫기(); else 만들기(k === '보내기');
        });
      });
      /* 신고 창 안의 키는 게임으로 새지 않게 */
      ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'click', 'wheel', 'contextmenu'].forEach(function (t) {
        창.addEventListener(t, function (e) { if (t === 'keydown' && e.key === 'Escape') 닫기(); e.stopPropagation(); });
      });
      document.body.appendChild(창);
      setTimeout(function () { var ta = 창 && 창.querySelector('textarea'); if (ta) ta.focus(); }, 30);
    };
    /* 앱이면 신고 창을 띄우기 «전»에 지금 화면을 찍어 둔다 · 주소가 있는지도 묻는다 */
    if (root.G2앱 && typeof root.G2앱.화면찍기 === 'function') {
      Promise.all([root.G2앱.화면찍기().catch(function () { return null; }),
                   (root.G2앱.신고주소있나 ? root.G2앱.신고주소있나() : Promise.resolve(false)).catch(function () { return false; })])
        .then(function (r) { 찍은화면 = r[0]; 주소있음 = !!r[1]; 시작(); });
    } else {
      /* 휴대폰 — 게임 화면 캔버스(#화면)를 찍어 둔다(3D 판은 따로라 안 담길 수 있다) */
      if (모바일) try { var cv = document.getElementById('화면'); if (cv && cv.toDataURL) 찍은화면 = cv.toDataURL('image/png').split(',')[1] || null; } catch (e4) { 찍은화면 = null; }
      시작();
    }
  }


  /* ── 정본 409 — 이용 안내(게임 로그 수집) · 처음 켤 때 동의해야 게임 ──
   *   사장님 11-23 「방금 말한거 결국 로그 수집이잖아. 대부분 게임에서 한다는데, 릴리즈 노트처럼 이용약관 간단하게 넣고 게임 로그 수집한다라고 하면 되는거 아니야?」·
   *   「끄는걸 끄고 동의해야 게임할 수있도록 하면 되는거 아닌가?」 · 고르심 «동의해야 게임 (끄는 칸 없음)»
   *   ★ 글을 바꾸면 첫 화면 두 곳(앱/설치.html · 모바일/nodejs/설치.html)의 같은 글도 바꾼다 */
  var 이용안내글 = [   /* 사장님 11-23 「멘트 좀 수정해야해;; 너무 ai스러워」 → 흔한 게임 약관 말투로 */
    '창세기전 2 리마스터는 버그 수정과 성능 개선을 위해',
    '게임 이용 중 발생하는 기록(게임 로그)을 수집합니다.',
    '────────────────',
    '수집 항목',
    '────────────────',
    '· 화면 끊김이나 속도 저하가 발생한 시점의 처리 시간과 오래 걸린 처리 부분',
    '· 당시 게임 상황 (진행 중인 맵, 턴, 사용한 기술 등)',
    '· 끊김 전후의 게임 진행 기록(게임 로그)과 메모리 사용량',
    '· 게임 설정, 기기 정보 (기기 종류, 그래픽 카드, 화면 해상도)',
    '· 오류 및 비정상 종료 기록',
    '· 배경음악이 재생되지 않을 때의 원인 기록 (CD 위치, 음악 파일 응답)',
    '────────────────',
    '수집하지 않는 항목',
    '────────────────',
    '· 이름, 연락처, 계정 등 개인을 식별할 수 있는 정보',
    '· 세이브 파일, 게임 화면',
    '  (버그 신고(F8)를 직접 보낼 때는 확인을 위해 게임 화면과 세이브가 함께 전송됩니다)',
    '────────────────',
    '이용 목적 및 전송',
    '────────────────',
    '· 수집된 정보는 버그 수정과 성능 개선에만 사용되며, 외부에 제공되지 않습니다.',
    '· 1회 약 10KB, 하루 최대 8회 전송되며 게임 진행에 영향을 주지 않습니다.',
    '────────────────',
    '동의하셔야 게임을 이용하실 수 있습니다.',
    '이 안내는 게임 설정 > 일반 > 이용 안내에서 다시 확인할 수 있습니다.'
  ];
  /* 동의 창은 배포 첫 화면(앱/설치.html · 모바일/nodejs/설치.html)에 있다 — 처음 한 번 (사장님 11-23 「저 화면은 인게임에서말고 배포 첫화면에서 하면 좋겠어」) */

  /* F8 — 어디서든 (게임 키 처리보다 먼저 잡는다) */
  if (root.addEventListener) root.addEventListener('keydown', function (e) {
    if (e.key === 'F8') { e.preventDefault(); e.stopPropagation(); if (창) 닫기(); else 열기(); }
  }, true);

  var API = { 유닛다시짓기: 유닛다시짓기, 이용안내글: 이용안내글, 배경음진단보내기: 배경음진단보내기, 열기: 열기, 닫기: 닫기, 모으기: 모으기, 기록: function () { return 기록.slice(); }, 판: 판, _zip: zip만들기, _바64: 바64, _만들기: function (보내기) { return 만들기(보내기); }, _유닛안보이나: 유닛안보이나, _유닛다시짓기: 유닛다시짓기, _유닛감시: 유닛감시 };   /* _ 붙은 것은 시험용 */
  root.G2버그신고 = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
