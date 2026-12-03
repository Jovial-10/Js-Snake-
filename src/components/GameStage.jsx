import Overlay from './Overlay.jsx';

export default function GameStage({ game, mode, speed, leaderboard, onShowBoard }) {
  const { canvasRef, stageRef, stageHandlers, ui, actions } = game;
  const phase = ui?.phase ?? 'ready';
  const crashed = phase === 'over' && !ui?.won;
  const turns = ui?.turns ?? 0;

  return (
    <div className={`stage${crashed ? ' shake' : ''}`} ref={stageRef} {...stageHandlers}>
      <div
        className={`board${turns === 0 ? ' no-anim' : ''}`}
        style={{ transform: `rotate(${turns * 90}deg)` }}
      >
        <canvas ref={canvasRef} aria-label="Game board" />
      </div>
      <Overlay
        ui={ui}
        mode={mode}
        speed={speed}
        onPrimary={actions.primary}
        leaderboard={leaderboard}
        getRun={actions.getRun}
        onShowBoard={onShowBoard}
      />
    </div>
  );
}
