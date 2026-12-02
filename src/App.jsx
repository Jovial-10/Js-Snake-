import { useEffect, useState } from 'react';
import { MODES, getMode } from './game/modes/index.js';
import { sound } from './game/sound.js';
import { load, save } from './game/storage.js';
import { useSnakeGame } from './hooks/useSnakeGame.js';
import ModeSwitcher from './components/ModeSwitcher.jsx';
import Hud from './components/Hud.jsx';
import GameStage from './components/GameStage.jsx';
import SoundToggle from './components/SoundToggle.jsx';

export default function App() {
  const [modeId, setModeId] = useState(() => getMode(load('mode')).id);
  const [soundOn, setSoundOn] = useState(() => load('sound', true));
  const mode = getMode(modeId);

  const game = useSnakeGame(mode, {
    onModeKey: (i) => MODES[i] && setModeId(MODES[i].id),
  });
  const ui = game.ui;

  useEffect(() => save('mode', modeId), [modeId]);
  useEffect(() => {
    sound.setEnabled(soundOn);
    save('sound', soundOn);
  }, [soundOn]);

  return (
    <div className="app" style={{ '--accent': mode.accent }} data-mode={modeId}>
      <div className="backdrop" aria-hidden="true">
        <span className="blob blob-a" />
        <span className="blob blob-b" />
        <span className="blob blob-c" />
      </div>

      <header className="topbar">
        <h1 className="logo">
          <span className="logo-mark" aria-hidden="true" />
          Echo<span>Snake</span>
        </h1>
        <SoundToggle on={soundOn} onToggle={() => setSoundOn((v) => !v)} />
      </header>

      <ModeSwitcher
        modes={MODES}
        value={modeId}
        onChange={setModeId}
        locked={ui?.phase === 'playing'}
      />

      <Hud ui={ui} mode={mode} />

      <GameStage game={game} mode={mode} />

      <footer className="hints">
        <span className="hide-touch"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> or <kbd>WASD</kbd> move</span>
        <span className="hide-touch"><kbd>Space</kbd> play / pause</span>
        <span className="hide-touch"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> modes</span>
        <span className="touch-only">Swipe to turn · tap to pause</span>
      </footer>
    </div>
  );
}
