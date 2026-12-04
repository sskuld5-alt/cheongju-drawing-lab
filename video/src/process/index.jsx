import React from 'react';
import {Composition, Img, Sequence, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import {Paper} from '../shared/Paper';
import '../shared/paper.css';
import {scenes} from './story';
import './process.css';

const fps = 30;
const starts = [];
let duration = 0;
for (const scene of scenes) {
  starts.push(duration);
  duration += Math.round(scene.seconds * fps);
}

function Photo({shots, time, paired}) {
  const {file, crop} = shots.findLast((s) => s.at <= time);
  const [x, y, w, h] = crop;
  const scale = Math.min((paired ? 820 : 1620) / w, (paired ? 442 : 550) / h);
  return <div className="process-photo">
    <div style={{position: 'relative', overflow: 'hidden', width: w * scale, height: h * scale}}>
      <Img src={staticFile(`screenshots/${file}.png`)} style={{
        position: 'absolute', width: 450 * scale, left: -x * scale, top: -y * scale,
      }} />
    </div>
  </div>;
}

function Panel({heading, phase, shots, note, time}) {
  return <section className="process-panel">
    <header>{heading}<small>{phase}</small></header>
    <Photo shots={shots} time={time} paired />
    <div className="process-note">{note}</div>
  </section>;
}

function Scene({scene}) {
  const time = useCurrentFrame() / fps;
  if (scene.links) {
    return <div className="process-end">
      <h1>{scene.title}</h1>
      <div><b>앱</b>cheongju-drawing-lab.vercel.app</div>
      <div><b>GitHub</b>github.com/sskuld5-alt/cheongju-drawing-lab</div>
    </div>;
  }
  const [, label, subtitle] = scene.cues.findLast(([at]) => at <= time);
  const phase = scene.phases?.findLast(([at]) => at <= time)?.[1];
  return <main className="process-frame">
    <h1>{scene.title}</h1>
    {scene.left ? <div className="process-pair">
      <Panel heading="AI가 처음 준 것" shots={scene.left} time={time} note={scene.notes[0]} />
      <Panel heading="내가 바꾼 것" phase={phase} shots={scene.right} time={time} note={scene.notes[1]} />
    </div> : <div className="process-single"><Photo shots={scene.shots} time={time} /></div>}
    <footer><b>{label}</b><span>{subtitle}</span></footer>
  </main>;
}

function ProcessVideo() {
  return <Paper>{scenes.map((scene, i) =>
    <Sequence key={scene.title} from={starts[i]} durationInFrames={scene.seconds * fps}>
      <Scene scene={scene} />
    </Sequence>)}</Paper>;
}

registerRoot(() => <Composition id="Process" component={ProcessVideo}
  width={1920} height={1080} durationInFrames={duration} fps={fps} />);
