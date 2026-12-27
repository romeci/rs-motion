import React from 'react';
import {Composition} from 'remotion';
import {TutorialVideo} from './components/Template';
import {StoryWideVideo} from './components/StoryWide';
import timings from './data/timings.json';
import timingsStory from './data/timings-story.json';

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
  </>
);
