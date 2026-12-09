import { mountArtemisExperience } from './index';

declare global {
  interface Window {
    __artemisHandle?: ReturnType<typeof mountArtemisExperience>;
  }
}

const host = document.getElementById('artemis-host');
if (host) {
  const experience = mountArtemisExperience(host, {
    autoTour: false,
    initialAspect: 'full',
    respectReducedMotion: true,
    enableAudio: true,
    // Ví dụ thay model .glb thật sau này (không cần sửa code core):
    // assets: {
    //   giftBox: '/models/hop-qua.glb',
    //   spaceshipExterior: '/models/tau-artemis.glb',
    // },
  });

  if (import.meta.env.DEV) {
    window.__artemisHandle = experience;
  }

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      experience.dispose();
      if (window.__artemisHandle === experience) {
        delete window.__artemisHandle;
      }
    });
  }
}
