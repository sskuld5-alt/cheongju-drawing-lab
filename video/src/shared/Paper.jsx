import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Img, staticFile, useDelayRender} from 'remotion';

let fontReady;
function loadFont() {
  fontReady ??= new FontFace('DrawingLab', `url("${staticFile('fonts/Pretendard-Regular.woff2')}")`)
    .load().then((font) => document.fonts.add(font));
  return fontReady;
}

export function Paper({children}) {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender('한글 자막 글꼴'));
  useEffect(() => {
    loadFont().then(() => continueRender(handle)).catch(cancelRender);
  }, [handle, continueRender, cancelRender]);
  return <AbsoluteFill className="paper">{children}</AbsoluteFill>;
}

// Crop coordinates use a 900px-wide preview of each original screenshot.
export function Capture({file, crop}) {
  const [x, y, width, height] = crop;
  const scale = Math.min(1680 / width, 782 / height);
  return <div className="stage">
    <div className="capture" style={{width: width * scale, height: height * scale}}>
      <Img src={staticFile(`screenshots/${file}.png`)} style={{
        position: 'absolute', left: -x * scale, top: -y * scale, width: 900 * scale,
      }} />
    </div>
  </div>;
}

export function Caption({children, opacity}) {
  return <div className="caption" style={{opacity}}>{children}</div>;
}
