# 도면 작업실 소개 영상

저장소의 맨 위 폴더에서 아래 명령을 실행하세요. Node.js와 npm이 필요합니다.

```powershell
cd video
npm.cmd ci
npm.cmd run render:trailer
```

완성된 파일은 `video/out/trailer.mp4`입니다. 길이는 45초이고, 화면 크기는 1920×1080입니다. 1초에 30장을 보여 주며 소리 없이 자막으로 진행합니다.

Windows에서 설치된 Chrome으로 렌더링하려면 마지막 명령을 다음과 같이 실행하세요.

```powershell
npm.cmd run render:trailer -- --browser-executable="C:\Program Files\Google\Chrome\Application\chrome.exe"
```

장면을 미리 보려면 `video` 폴더에서 `npm.cmd run studio`를 실행한 뒤 `Trailer`를 선택하세요. macOS나 Linux에서는 `npm.cmd` 대신 `npm`을 쓰세요.

## 장면 수정과 다음 영상

- `src/trailer/Trailer.jsx`에서 장면 순서, 화면 이동, 자막을 수정할 수 있습니다. 시간은 프레임 단위입니다.
- 캡처와 한글 글꼴은 `public/`에 들어 있습니다. 영상은 이 복사본을 사용합니다.
- 과정 영상을 추가할 때는 `src/process/`에 장면을 만들고 `src/index.jsx`에 새 작품을 등록하세요. 종이 배경, 캡처 틀, 자막은 `src/shared/`에서 함께 쓸 수 있습니다.
