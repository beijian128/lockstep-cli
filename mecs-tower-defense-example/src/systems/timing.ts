import { gui } from './render';

const timingInfo = {
  /**
   * A multiplier on the passage of time of the simulation
   * */
  timeScale: 1,

  /**
   * This should affect only the simulation. Typically this means rendering should still happen, for example
   * */
  isSimulationPaused: false,

  /** The current frame number */
  frame: 0,

  /**
   * The value of performance.now() for the current frame, in milliseconds
   * Raw here implies unmodified by timeScale or pause state
   * */
  rawNowMs: 0,
  /**
   * The value of performance.now() for the current frame, in seconds
   * Raw here implies unmodified by timeScale or pause state
   * */
  rawNowS: 0,
  /**
   * The value of performance.now() for the previous frame, in milliseconds
   * Raw here implies unmodified by timeScale or pause state
   * */
  previousRawNowMs: 0,

  /**
   * The accumulated time since start, in milliseconds
   * Scaled here implies modified by timeScale
   * Accumulation continues during pause
   * */
  scaledNowMs: 0,
  /**
   * The accumulated time since start, in seconds
   * Scaled here implies modified by timeScale
   * Accumulation continues during pause
   * */
  scaledNowS: 0,

  /**
   * The accumulated time since start, in milliseconds
   * Pausable here means no accumulation happens during pause
   * Scaled here implies modified by timeScale
   * */
  pausableScaledNowMs: 0,
  /**
   * The accumulated time since start, in seconds
   * Pausable here means no accumulation happens during pause
   * Scaled here implies modified by timeScale
   * */
  pausableScaledNowS: 0,

  /**
   * The time difference between the current and previous frame, in milliseconds
   * Raw here implies unmodified by timeScale or pause state
   * */
  rawDeltaMs: 0,
  /**
   * The time difference between the current and previous frame, in seconds
   * Raw here implies unmodified by timeScale or pause state
   * */
  rawDeltaS: 0,

  /**
   * The time difference between the current and previous frame, in milliseconds
   * Scaled here implies modified by timeScale
   * Unaffected by pause state
   * */
  scaledDeltaMs: 0,
  /**
   * The time difference between the current and previous frame, in seconds
   * Scaled here implies modified by timeScale
   * Unaffected by pause state
   * */
  scaledDeltaS: 0,
};

function update() {
  timingInfo.rawNowMs = performance.now();
  if (timingInfo.previousRawNowMs === 0) {
    timingInfo.previousRawNowMs = timingInfo.rawNowMs - 16;
  }

  // cap rawDeltaMs to avoid unintended large time jumps (e.g. when user is in another tab, or has a CPU usage spike)
  // 40ms = 0.04s = 1/25s
  timingInfo.rawDeltaMs = Math.min(40, timingInfo.rawNowMs - timingInfo.previousRawNowMs);
  timingInfo.scaledDeltaMs = timingInfo.rawDeltaMs * Math.max(0, timingInfo.timeScale);
  timingInfo.scaledNowMs += timingInfo.scaledDeltaMs;

  timingInfo.previousRawNowMs = timingInfo.rawNowMs;
  timingInfo.frame += 1;

  timingInfo.rawNowS = timingInfo.rawNowMs / 1000;
  timingInfo.rawDeltaS = timingInfo.rawDeltaMs / 1000;
  timingInfo.scaledDeltaS = timingInfo.scaledDeltaMs / 1000;
  timingInfo.scaledNowS = timingInfo.pausableScaledNowMs / 1000;

  if (!timingInfo.isSimulationPaused) {
    timingInfo.pausableScaledNowMs += timingInfo.scaledDeltaMs;
    timingInfo.pausableScaledNowS = timingInfo.pausableScaledNowMs / 1000;
  }
}

gui.addFolder('Timing').add(timingInfo, 'timeScale', 0.01, 4, 0.01).name('Time Scale');

const timingSystem = {
  update,
  timingInfo,
};

export default timingSystem;