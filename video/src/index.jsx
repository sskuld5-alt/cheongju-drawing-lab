import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Trailer, trailerFrames} from './trailer/Trailer';
import './shared/paper.css';

const VideoRoot = () => (
  <Composition id="Trailer" component={Trailer} width={1920} height={1080}
    fps={30} durationInFrames={trailerFrames} />
);

registerRoot(VideoRoot);
