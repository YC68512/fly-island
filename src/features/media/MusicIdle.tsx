import { Pause, Play } from "lucide-react";
import { useTranslation } from "../../i18n";
import "./MusicIdle.css";

/**
 * The music page with nothing playing: a still record, what is going on and what to do, and one
 * button that sends the play key so the last player can carry on. No empty cover, progress or
 * transport waiting for a song. With sound playing but no track details (a player that reports no
 * system media session), it says so and the button pauses instead of resuming.
 */
export function MusicIdle({ onResume, playing = false }: { onResume: () => void; playing?: boolean }) {
  const t = useTranslation();
  const Icon = playing ? Pause : Play;

  return (
    <div className="music-idle">
      <span className="music-idle__record" aria-hidden="true" />
      <div className="music-idle__copy">
        <span className="music-idle__title">{playing ? t.music.playingUnknown : t.music.nothingPlaying}</span>
        <span className="music-idle__hint">{playing ? t.music.playingUnknownHint : t.music.nothingPlayingHint}</span>
        <button className="music-idle__resume" type="button" title={playing ? t.music.pauseHint : t.music.resumeHint} onClick={onResume}>
          <Icon size={12} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
          {playing ? t.music.pause : t.music.resume}
        </button>
      </div>
    </div>
  );
}
