// Re-export MatchPlaybackEngine types/class so existing imports remain compatible with zero duplication.
export {
  MatchPlaybackEngine as LivePlayEngine,
  PHASE_TIMINGS_MS,
  detectPrimarySpecial,
  getResultLabel,
  type OverBreakSummary,
  type PlaybackPhase as LivePlayPhase,
  type PlaybackSnapshot as LivePlaySnapshot,
  type SpecialEvent,
  type WicketSequenceStep,
} from './MatchPlaybackEngine';
