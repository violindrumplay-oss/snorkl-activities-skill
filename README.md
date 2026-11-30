# snorkl-activities — 스노클(Snorkl) 도우미 스킬

Claude가 **스노클(Snorkl, teacher.snorkl.app)** 을 쓰는 교사를 돕는 스킬입니다.

- 화이트보드 활동과 액티비티 세트 만들기: 문항을 이미지로 그려 붙이기, AI 피드백 '질문 기반 생성'과 채점 규칙·루브릭 쓰기, 피드백·점수 표시·언어·시도 횟수·코치 설정
- 학급 배정, 내 자료실 폴더 정리와 동료와 함께 쓰기
- 학생 계정으로 시험하기, 스노클 MCP로 응답·점수를 받아 분석하기
- MCP에 없는 친구 댓글(공동 작업 동료 피드백 — 글·이미지·영상)을 교사 화면에서 뽑아 분석하기
- 스노클 도움말 센터 정리(버튼 위치·제한 값 등)

실제 수업에서 활동 수백 개를 만들고 배정하며 확인한 노하우를 모았습니다.

## 설치

**Claude Code**
```
/plugin marketplace add violindrumplay-oss/snorkl-activities-skill
/plugin install snorkl-activities@snorkl-activities-skill
```
또는 `skills/snorkl-activities` 폴더를 `~/.claude/skills/` 안에 복사합니다.

**claude.ai (웹·앱)**
[Releases](../../releases)에서 `snorkl-activities.zip`을 받아, 풀지 말고 설정 → 기능 → 스킬 → "스킬 업로드"로 올립니다.

스노클에는 활동을 만드는 API가 없어서, Claude가 크롬 확장 **Claude in Chrome**으로 교사 편집기를 직접 다룹니다. 그 크롬에서 스노클에 로그인해 두세요. 응답을 읽을 때는 스노클 MCP 커넥터가 있으면 좋습니다.

## 주의

- 친구 댓글 뽑기는 교사 화면이 보내는 요청을 같은 탭에서 다시 보내는 비공식 방식입니다. 로그인 정보는 그 탭 밖으로 내보내지 않으며, 자기 학급에만 쓰세요.
- 편집기 조작은 화면을 직접 다루는 방식이라 **공식 기능이 아니며**, 스노클이 화면을 바꾸면 깨질 수 있습니다. 스노클 이용약관 안에서 **자기 계정·자기 자료에만** 쓰세요.
- 도형 그림은 [수능 도형 생성기](https://suneung-figure-generator.pages.dev/)를 씁니다(제작자 허락을 받아 사용법을 넣었습니다).
- 스노클과 관계없는 개인이 만든 비공식 스킬입니다.

## 라이선스

MIT — 자유롭게 쓰고 고쳐 나눠도 됩니다. 저작권 문구만 남겨 주세요. 단, 수능 도형 생성기 사이트 자체는 이 라이선스에 들어가지 않습니다.
