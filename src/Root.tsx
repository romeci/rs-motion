import React from 'react';
import {Composition} from 'remotion';
import {TutorialVideo} from './components/Template';
import {StoryWideVideo} from './components/StoryWide';
import {CharacterDemo} from './components/CharacterDemo';
import {AssetsDemo} from './components/AssetsDemo';
import {RiveDemo} from './components/RiveDemo';
import {Dialogo, dialogoMetadata} from './components/Dialogo';
import {Dialogo2, dialogo2Metadata} from './components/Dialogo2';
import {GenDemo} from './components/GenDemo';
import {BeatrizTest, beatrizMetadata} from './components/BeatrizTest';
import {ElencoTest, elencoMetadata} from './components/ElencoTest';
import {LineupTest, lineupMetadata} from './components/LineupTest';
import {ElencoVideo, elencoVideoMetadata} from './components/ElencoVideo';
import {Historia, historiaMetadata} from './components/Historia';
import {StylesDemo} from './components/StylesDemo';
import stylesData from './data/styles.json';
import timings from './data/timings.json';
import timingsStory from './data/timings-story.json';
import timingsParte1 from './data/timings-parte1.json';
import timingsParte2 from './data/timings-parte2.json';
import timingsParte3 from './data/timings-parte3.json';
import timingsGato from './data/timings-gato.json';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="ShortTutorial"
      component={TutorialVideo}
      durationInFrames={timings.totalFrames}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{themeName: 'dark'}}
    />
    <Composition
      id="ShortLight"
      component={TutorialVideo}
      durationInFrames={timings.totalFrames}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{themeName: 'light'}}
    />
    <Composition
      id="StoryWide"
      component={StoryWideVideo}
      durationInFrames={timingsStory.totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{themeName: 'dark'}}
    />
    <Composition
      id="MisterioParte1"
      component={StoryWideVideo}
      durationInFrames={timingsParte1.totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        themeName: 'dark',
        data: timingsParte1.scenes,
        narrationFile: 'parte1-narration.wav',
        sfxFile: 'parte1-sfx.wav',
      }}
    />
    <Composition
      id="MisterioParte2"
      component={StoryWideVideo}
      durationInFrames={timingsParte2.totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        themeName: 'dark',
        data: timingsParte2.scenes,
        narrationFile: 'parte2-narration.wav',
        sfxFile: 'parte2-sfx.wav',
      }}
    />
    <Composition
      id="MisterioParte3"
      component={StoryWideVideo}
      durationInFrames={timingsParte3.totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        themeName: 'dark',
        data: timingsParte3.scenes,
        narrationFile: 'parte3-narration.wav',
        sfxFile: 'parte3-sfx.wav',
      }}
    />
    <Composition
      id="TikTok"
      component={TutorialVideo}
      durationInFrames={timings.totalFrames}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{themeName: 'dark', format: 'tiktok'}}
    />
    <Composition
      id="YTShorts"
      component={TutorialVideo}
      durationInFrames={timings.totalFrames}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{themeName: 'dark', format: 'ytshorts'}}
    />
    <Composition
      id="StoryIG"
      component={TutorialVideo}
      durationInFrames={timings.totalFrames}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{themeName: 'dark', format: 'storyig'}}
    />
    <Composition
      id="Feed45"
      component={TutorialVideo}
      durationInFrames={timings.totalFrames}
      fps={30}
      width={1080}
      height={1350}
      defaultProps={{themeName: 'dark', format: 'feed45'}}
    />
    <Composition
      id="Square"
      component={TutorialVideo}
      durationInFrames={timings.totalFrames}
      fps={30}
      width={1080}
      height={1080}
      defaultProps={{themeName: 'dark', format: 'square'}}
    />
    <Composition
      id="YouTube"
      component={StoryWideVideo}
      durationInFrames={timingsStory.totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{themeName: 'dark', format: 'youtube'}}
    />
    <Composition
      id="GatoHistoria"
      component={StoryWideVideo}
      durationInFrames={timingsGato.totalFrames}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        themeName: 'dark',
        data: timingsGato.scenes,
        narrationFile: 'gato-narration.wav',
        sfxFile: 'gato-sfx.wav',
      }}
    />
    <Composition
      id="CharacterDemo"
      component={CharacterDemo}
      durationInFrames={240}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{themeName: 'dark'}}
    />
    <Composition
      id="AssetsDemo"
      component={AssetsDemo}
      durationInFrames={450}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{themeName: 'dark'}}
    />
    <Composition
      id="RiveDemo"
      component={RiveDemo}
      durationInFrames={270}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{themeName: 'dark'}}
    />
    <Composition
      id="DialogoJardim"
      component={Dialogo}
      durationInFrames={600}
      calculateMetadata={dialogoMetadata}
      defaultProps={{lines: [], totalFrames: 600, audioFile: ''}}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="BiduSumiu"
      component={Dialogo2}
      durationInFrames={600}
      calculateMetadata={dialogo2Metadata}
      defaultProps={{lines: [], totalFrames: 600, audioFile: ''}}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="BeatrizTest"
      component={BeatrizTest}
      durationInFrames={410}
      calculateMetadata={beatrizMetadata}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="ElencoTest"
      component={ElencoTest}
      durationInFrames={499}
      calculateMetadata={elencoMetadata}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="LineupTest"
      component={LineupTest}
      durationInFrames={259}
      calculateMetadata={lineupMetadata}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="ElencoVideo"
      component={ElencoVideo}
      durationInFrames={613}
      calculateMetadata={elencoVideoMetadata}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Historia"
      component={Historia}
      durationInFrames={600}
      calculateMetadata={historiaMetadata}
      defaultProps={{lines: [], totalFrames: 600, audioFile: '', title: 'HISTÓRIA', names: {}}}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="GenDemo"
      component={GenDemo}
      durationInFrames={360}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="EstilosDemo"
      component={StylesDemo}
      durationInFrames={(stylesData as {totalFrames: number}).totalFrames}
      fps={30}
      width={1920}
      height={1080}
    />
  </>
);
