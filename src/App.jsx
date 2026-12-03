import { useCallback, useEffect, useState } from 'react';
import { MODES, getMode } from './game/modes/index.js';
import { sound } from './game/sound.js';
import { load, save } from './game/storage.js';
import { useSnakeGame } from './hooks/useSnakeGame.js';
import ModeSwitcher from './components/ModeSwitcher.jsx';
import SpeedSwitcher from './components/SpeedSwitcher.jsx';
import { SPEEDS, getSpeed } from './game/speeds.js';
import Hud from './components/Hud.jsx';
import GameStage from './components/GameStage.jsx';
import SoundToggle from './components/SoundToggle.jsx';
import CustomizePanel from './components/CustomizePanel.jsx';
import LeaderboardPanel from './components/LeaderboardPanel.jsx';
import { PaletteIcon, TrophyIcon } from './components/icons.jsx';
import { useLeaderboard } from './hooks/useLeaderboard.js';
import { normalizeSkin } from './game/skins.js';

export default function App() {
  const [modeId, setModeId] = useState(() => getMode(load('mode')).id);
  const [soundOn, setSoundOn] = useState(() => load('sound', true));
  const [skin, setSkin] = useState(() => normalizeSkin(load('skin')));
  const [speedId, setSpeedId] = useState(() => getSpeed(load('speed')).id);
  const [panel, setPanel] = useState(null); // null | 'customize' | 'leaderboard'
  const mode = getMode(modeId);

  const game = useSnakeGame(mode, {
    skin,
    speedId,
    inputBlocked: panel !== null,
    onModeKey: (i) => MODES[i] && setModeId(MODES[i].id),
    onSpeedKey: (step) => {
      const i = SPEEDS.findIndex((s) => s.id === speedId) + step;
      if (SPEEDS[i]) setSpeedId(SPEEDS[i].id);
    },
  });

  const openPanel = (name) => {
    game.actions.pause();
    setPanel(name);
  };
  const closePanel = useCallback(() => setPanel(null), []);
  const ui = game.ui;
  const leaderboard = useLeaderboard();
  const { refresh } = leaderboard;

  // Refresh the boards after each game so "did I make the top 10?" is current.
  useEffect(() => {
    if (ui?.phase === 'over') refresh();
  }, [ui?.phase, refresh]);

  useEffect(() => save('mode', modeId), [modeId]);
  useEffect(() => save('skin', skin), [skin]);
  useEffect(() => save('speed', speedId), [speedId]);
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

      {/* On phones the sidebar dissolves (display: contents) and its parts stack
          around the board; on wide screens it is a column beside the board. */}
      <aside className="sidebar">
        <header className="topbar">
          {/* Pixel wordmark: a red "S" leading a green body, like the snake itself. */}
          <h1 className="logo" aria-label="Snakey">
            <span className="logo-s" aria-hidden="true">S</span>
            <span className="logo-body" aria-hidden="true">nakey</span>
          </h1>
          <div className="toolbar">
            <button type="button" className="icon-btn" aria-label="Leaderboard" data-tip="Leaderboard" onClick={() => openPanel('leaderboard')}>
              <TrophyIcon />
            </button>
            <button type="button" className="icon-btn" aria-label="Customize snake" data-tip="Customize" onClick={() => openPanel('customize')}>
              <PaletteIcon />
            </button>
            <SoundToggle on={soundOn} onToggle={() => setSoundOn((v) => !v)} />
          </div>
        </header>

        <div className="selectors">
          <ModeSwitcher modes={MODES} value={modeId} onChange={setModeId} locked={ui?.phase === 'playing'} />
          <SpeedSwitcher speeds={SPEEDS} value={speedId} onChange={setSpeedId} locked={ui?.phase === 'playing'} />
        </div>

        <Hud ui={ui} mode={mode} />

        <footer className="hints">
          <span className="hide-touch"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> or <kbd>WASD</kbd> move</span>
          <span className="hide-touch"><kbd>Space</kbd> play / pause</span>
          <span className="hide-touch"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> modes</span>
          <span className="hide-touch"><kbd>[</kbd><kbd>]</kbd> speed</span>
          <span className="touch-only">Swipe to turn · tap to pause</span>
        </footer>
      </aside>

      <GameStage
        game={game}
        mode={mode}
        speed={getSpeed(speedId)}
        leaderboard={leaderboard}
        onShowBoard={() => openPanel('leaderboard')}
      />

      {panel === 'customize' && <CustomizePanel skin={skin} onChange={setSkin} onClose={closePanel} />}
      {panel === 'leaderboard' && <LeaderboardPanel leaderboard={leaderboard} initialMode={modeId} initialSpeed={speedId} onClose={closePanel} />}
    </div>
  );
}
