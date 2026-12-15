// Recorded tour video (M4/M5, R-J09; website-v2-story task 4.3 +
// spec "Accessible captioned media"; DW-021; DESIGN §05/§10).
// Renders the real recording slot for a chapter whose media status
// has flipped to 'recorded' in product-tour.ts / tui-recording.ts
// (task 4.2 encodes the media). Muted and inline by default,
// poster-first with preload="none" (lazy: nothing downloads until
// the visitor plays), explicit 16:9 frame, WebVTT captions, a
// play/pause control and a transcript toggle. Autoplay never
// happens here — reduced-motion users (and everyone else) press
// Play. No network calls of its own: only the bundled media files.
import { useRef, useState } from 'react';
import './modules.css';
import type { TourMedia } from './product-tour.ts';

export interface TourVideoProps {
  /** Chapter id used for data hooks and accessible naming. */
  id: string;
  /** Recording title, e.g. "Overview". */
  title: string;
  /** Encoded-media paths from the chapter data module. */
  media: TourMedia;
  /** Accessible alternative describing what the recording shows. */
  alt: string;
  /** Caption lines shown as the transcript text alternative. */
  transcript: readonly string[];
}

export function TourVideo({ id, title, media, alt, transcript }: TourVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
    } else {
      video.pause();
    }
  };

  return (
    <div className="tour-video" data-tour-video={id}>
      <video
        ref={videoRef}
        className="tour-video-frame"
        muted
        playsInline
        preload="none"
        poster={media.poster}
        width={1280}
        height={720}
        aria-label={alt}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={media.webm} type="video/webm" />
        <source src={media.mp4} type="video/mp4" />
        <track kind="captions" src={media.captions} srcLang="en" label="English captions" />
      </video>
      <div className="tour-video-controls" role="group" aria-label={`${title} recording controls`}>
        <button
          type="button"
          className="tour-play-btn"
          data-tour-play={id}
          aria-pressed={playing}
          aria-label={playing ? `Pause the ${title} recording` : `Play the ${title} recording`}
          onClick={togglePlay}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          className="tour-transcript-btn"
          data-tour-transcript-toggle={id}
          aria-expanded={transcriptOpen}
          aria-controls={`tour-transcript-${id}`}
          onClick={() => setTranscriptOpen((open) => !open)}
        >
          {transcriptOpen ? 'Hide transcript' : 'Show transcript'}
        </button>
      </div>
      {transcriptOpen ? (
        <div
          id={`tour-transcript-${id}`}
          className="tour-transcript"
          data-tour-transcript={id}
        >
          <h4>Transcript — {title}</h4>
          <ul>
            {transcript.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
