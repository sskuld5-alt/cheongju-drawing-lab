import React from 'react';
import {AbsoluteFill, Easing, interpolate, Sequence, useCurrentFrame} from 'remotion';
import {Caption, Capture, Paper} from '../shared/Paper';

export const trailerFrames = 1350;
const dissolve = 10;
const title = [182, 35, 305, 98];
const shots = [
  {at: 0, file: '04-isogrid-after', from: [178, 35, 320, 102], to: title},
  {at: 150, file: '04-isogrid-after', from: title, to: [184, 173, 526, 289], move: 96},
  {at: 360, file: '05-hidden-wrong', from: [187, 40, 479, 195], to: [463, 52, 182, 181], move: 155},
  {at: 600, file: '05-hidden-after', from: [213, 183, 466, 232], to: [413, 183, 218, 227], move: 103},
  {at: 720, file: '06-backview-after', from: [209, 169, 470, 271], to: [216, 170, 196, 264]},
  {at: 840, file: '07-hint-after', from: [406, 194, 299, 284], to: [408, 418, 295, 59], move: 110},
  {at: 1080, file: '05-hidden-result', from: [337, 41, 372, 430], to: [350, 49, 348, 394], move: 110},
];
const captions = [
  [0, '입체를 세 방향에서 본다면?'],
  [150, '청주여중 2학년 정투상도 연습, 도면 작업실'],
  [360, '칠하고, 확인하고, 다시 생각하고'],
  [600, '보이지 않는 모서리까지'],
  [840, '막히면 AI 힌트 선생님이 생각할 거리를'],
  [1080, 'cheongju-drawing-lab.vercel.app'],
];

const smooth = (frame, last) => interpolate(frame, [0, last], [0, 1], {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin),
});

function Shot({shot, duration}) {
  const frame = useCurrentFrame();
  const progress = smooth(frame, shot.move ?? duration - 1);
  const crop = shot.from.map((value, i) => value + (shot.to[i] - value) * progress);
  return <AbsoluteFill className="paper" style={{opacity: shot.at ? smooth(frame, dissolve) : 1}}>
    <Capture file={shot.file} crop={crop} />
  </AbsoluteFill>;
}

function SceneCaption({text, duration, first, last}) {
  const frame = useCurrentFrame();
  const enter = first ? 1 : smooth(frame, 8);
  const leave = last ? 1 : smooth(duration - frame - 1, 8);
  return <Caption opacity={enter * leave}>{text}</Caption>;
}

export function Trailer() {
  return <Paper>
    {shots.map((shot, i) => {
      const next = shots[i + 1]?.at ?? trailerFrames;
      return <Sequence key={shot.at} from={shot.at} durationInFrames={next - shot.at + (shots[i + 1] ? dissolve : 0)}>
        <Shot shot={shot} duration={next - shot.at} />
      </Sequence>;
    })}
    {captions.map(([at, text], i) => {
      const duration = (captions[i + 1]?.[0] ?? trailerFrames) - at;
      return <Sequence key={at} from={at} durationInFrames={duration}>
        <SceneCaption text={text} duration={duration} first={i === 0} last={i === captions.length - 1} />
      </Sequence>;
    })}
  </Paper>;
}
