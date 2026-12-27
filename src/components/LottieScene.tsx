import React, {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import {getLottieMetadata, Lottie} from '@remotion/lottie';

/**
 * Cena Lottie: carrega public/lottie/<name>.json (solte o arquivo lá —
 * pasta de staging: assets/lottie/). @remotion/lottie (MIT/Remotion),
 * JSONs de terceiros só com licença anotada (docs/ASSETS.md).
 */
export const LottieScene: React.FC<{name?: string; height?: number}> = ({name = 'salto', height = 430}) => {
  const [data, setData] = useState<unknown>(null);
  const [handle] = useState(() => delayRender(`lottie:${name}`));
  useEffect(() => {
    let alive = true;
    fetch(staticFile(`lottie/${name}.json`))
      .then((r) => r.json())
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) continueRender(handle);
      });
    return () => {
      alive = false;
    };
  }, [name, handle]);
  if (!data) {
    return <div style={{height, width: '100%'}} />;
  }
  const meta = getLottieMetadata(data as never);
  if (!meta) {
    return <Lottie animationData={data as never} loop style={{width: '100%', height}} />;
  }
  // lottie-web renderiza no tamanho nativo do comp (ignora style): escalamos
  // via wrapper p/ caber na altura da cena, centrado.
  const scale = Math.min(height / meta.height, 1400 / meta.width);
  return (
    <div style={{display: 'flex', justifyContent: 'center', width: '100%'}}>
      <div style={{width: meta.width * scale, height: meta.height * scale, overflow: 'hidden', position: 'relative'}}>
        <div style={{width: meta.width, height: meta.height, transform: `scale(${scale})`, transformOrigin: 'top left'}}>
          <Lottie animationData={data as never} loop style={{width: meta.width, height: meta.height}} />
        </div>
      </div>
    </div>
  );
};
