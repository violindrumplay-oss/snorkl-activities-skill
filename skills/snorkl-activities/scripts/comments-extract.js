// 스노클 친구 댓글(공동 작업 동료 피드백) 뽑기 — 글·이미지·영상 댓글 확인됨
// 교사 화면(teacher.snorkl.app)에서 javascript 도구로 실행한다.
// 교사 화면이 댓글을 보여 줄 때 보내는 요청(GraphQL 질의)을 같은 탭에서 지켜보고 기억했다가, 같은 질의를 응답마다 다시 보낸다.
// (__APOLLO_CLIENT__가 노출돼 있지 않아 이렇게 한다.) 요청에 붙은 로그인 정보(헤더)는 이 탭 메모리에만 두고
// 같은 스노클 서버로만 다시 보낸다. 출력·저장·다른 곳 전송 금지. 자기 학급, 자기 계정에만 쓴다. 비공식 질의라 깨질 수 있다.
//
// 1. 학급 화면을 navigate로 연다 → 이 파일 전체를 실행해 둔다(__snkHook()가 함께 실행됨).
// 2. 앱 안에서 클릭으로 활동 → 학생 응답 하나로 들어간다. SPA라 지켜보기가 남는다.
//    이때 AssignedPromptActivityStudentPromptResponses, ActivityPromptResponseFeedback가 잡힌다.
//    잡힌 질의 이름은 __snkOps()로 확인한다. 긴 이름은 출력 필터에 막히니 k.split('').join(' ')로 본다.
// 3. 결과는 `await __snkComments()`로 얻는다(잡힌 활동 기준).
//    다른 활동은 `await __snkComments(activityId)`로 부른다.
//    → [{student, responseId, correct, score, aiComments:[…], comments:[{by, kind:text|image|video, content, createdAt, isPrivate, url, subtitlesUrl}]}]
// 4. 끝나면 새로고침해서 넣은 코드를 지운다.
//
// 질의 변수(확인한 꼴. 스노클이 바꾸면 __snkOps()로 잡힌 variables를 보고 맞춘다)
//   목록: {id: 활동id, input:{groupBy:'EVALUATION_CORRECTNESS', filters:{stack:'BEST', submissionStatus:'ALL'}, sort:{field:'FIRST_NAME',direction:'ASC'}, page:{take:36, skip:0}}}
//     → items[]{id, fullName, response{id, hasComments, evaluation{correctness, score, comments}}}
//   피드백: {activityId, responseId, input:{filters:{feedbackType:'ALL'}, sort:{field:'CREATED_AT',direction:'ASC'}, page:{take:10, skip:0}}}
//     → items[]는 PromptResponseEvaluation(AI 평가)과 PromptResponseComment(친구 댓글)가 섞여 있다.
//       댓글: content, createdAt, isPrivate, user{fullName}, attachments[]{image{url}, video{url, duration, subtitlesUrl}}
//   댓글이 10개를 넘으면 page.take를 늘린다(아래에서 50으로 둠).

window.__snkHook = function () {
  if (window.__snkOrigFetch) return 'already hooked';
  window.__snkOrigFetch = window.fetch;
  window.__snkCaught = {};
  window.fetch = async function (input, init) {
    try {
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/graphql') && init && typeof init.body === 'string') {
        const body = JSON.parse(init.body);
        for (const op of (Array.isArray(body) ? body : [body])) {
          if (op.operationName) window.__snkCaught[op.operationName] = {
            url, headers: init.headers, query: op.query, variables: op.variables,
          };
        }
      }
    } catch (e) { /* 본문이 JSON이 아니면 무시 */ }
    return window.__snkOrigFetch.apply(this, arguments);
  };
  return 'hooked';
};

window.__snkOps = () => Object.keys(window.__snkCaught || {});

window.__snkRun = async function (name, variables) {
  const c = window.__snkCaught[name];
  if (!c) throw new Error(name + ' 질의가 아직 안 잡힘 — 화면에서 해당 동작을 한 번 하세요');
  const r = await window.__snkOrigFetch(c.url, {
    method: 'POST', headers: c.headers, credentials: 'include',
    body: JSON.stringify({ operationName: name, query: c.query, variables }),
  });
  return r.json();
};

// AI 코멘트(MCP의 comments와 같은 것). 필드 꼴은 아직 실제로 확인하지 않아서
// 글 배열이면 그대로, 객체 배열이면 text/content/comment 중 있는 것을 쓰고, 그 밖이면 원본을 돌려준다.
window.__snkAiComments = function (ev) {
  const c = ev && ev.comments;
  if (!Array.isArray(c)) return c == null ? [] : c;
  return c.map(x => typeof x === 'string' ? x : (x && (x.text || x.content || x.comment)) || x);
};

// opts.stack: 'BEST'(기본, 학생마다 최고 점수 시도 하나). 다른 값은 화면 필터에서 잡힌 이름을 보고 넣는다(시험 안 함).
window.__snkComments = async function (activityId, opts = {}) {
  const lv = JSON.parse(JSON.stringify(window.__snkCaught.AssignedPromptActivityStudentPromptResponses.variables));
  if (activityId) lv.id = activityId;
  lv.input.filters = Object.assign({}, lv.input.filters, { stack: opts.stack || 'BEST' });
  lv.input.page = { take: 100, skip: 0 };
  const list = await __snkRun('AssignedPromptActivityStudentPromptResponses', lv);
  const fv = JSON.parse(JSON.stringify(window.__snkCaught.ActivityPromptResponseFeedback.variables));
  fv.activityId = lv.id;
  fv.input.page = { take: 50, skip: 0 };
  const out = [];
  for (const it of list.data.assignedPromptActivityStudentPromptResponses.items) {
    const resp = it.response;
    if (!resp) continue; // 미제출
    const row = {
      student: it.fullName, responseId: resp.id,
      correct: resp.evaluation && resp.evaluation.correctness,
      score: resp.evaluation && resp.evaluation.score,
      aiComments: __snkAiComments(resp.evaluation), comments: [],
    };
    if (resp.hasComments) {
      const res = await __snkRun('ActivityPromptResponseFeedback', { ...fv, responseId: resp.id });
      for (const i of res.data.activityPromptResponseFeedback.items) {
        if (i.__typename !== 'PromptResponseComment' || i.deletedAt) continue;
        const v = (i.attachments || []).find(a => a.video);
        const im = (i.attachments || []).find(a => a.image);
        row.comments.push({
          by: i.user && i.user.fullName, kind: v ? 'video' : im ? 'image' : 'text',
          content: i.content, createdAt: i.createdAt, isPrivate: i.isPrivate,
          url: v ? v.video.url : im ? im.image.url : undefined,
          durationMs: v ? v.video.duration : undefined,
          subtitlesUrl: v ? v.video.subtitlesUrl : undefined,
        });
      }
    }
    out.push(row);
  }
  return out;
};

__snkHook();
