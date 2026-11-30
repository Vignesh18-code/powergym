import {useEffect, useRef, useState} from 'react';
import './InstagramReels.css';

export const INSTAGRAM_PROFILE = 'https://www.instagram.com/drjaisonspowergym/';

export const REELS = [
  {
    code: 'De9YejDiATZ',
    video: '/assets/powergym/reel-De9YejDiATZ.mp4',
    poster: '/assets/powergym/reel-De9YejDiATZ.jpg',
    label: 'Battle ropes conditioning workout at Power Gym',
  },
  {
    code: 'DQJ9FYNk52o',
    video: '/assets/powergym/reel-DQJ9FYNk52o.mp4',
    poster: '/assets/powergym/reel-DQJ9FYNk52o.jpg',
    label: 'Cable chest crossover strength workout at Power Gym',
  },
  {
    code: 'DE-TIqEzo6q',
    video: '/assets/powergym/reel-DE-TIqEzo6q.mp4',
    poster: '/assets/powergym/reel-DE-TIqEzo6q.jpg',
    label: 'Heavy dumbbell push workout at Power Gym',
  },
  {
    code: 'DHcpR1YBJwq',
    video: '/assets/powergym/reel-DHcpR1YBJwq.mp4',
    poster: '/assets/powergym/reel-DHcpR1YBJwq.jpg',
    label: 'Personal training session at Power Gym Karama',
  },
];

export default function InstagramReels() {
  const rootRef = useRef(null);
  const videoRefs = useRef([]);
  const [playing, setPlaying] = useState(() => REELS.map(() => false));
  const [unmutedIndex, setUnmutedIndex] = useState(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) return undefined;

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries.some(entry => entry.isIntersecting);
        videoRefs.current.forEach(video => {
          if (!video) return;
          if (visible) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        });
      },
      {threshold: 0.25, rootMargin: '120px 0px'},
    );

    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const updatePlayingState = (index, isPlaying) => {
    setPlaying(prev => {
      if (prev[index] === isPlaying) return prev;
      const next = [...prev];
      next[index] = isPlaying;
      return next;
    });
  };

  const togglePlay = index => {
    const video = videoRefs.current[index];
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const toggleSound = (event, index) => {
    event.stopPropagation();
    const video = videoRefs.current[index];
    if (!video) return;
    const nextUnmuted = unmutedIndex === index ? null : index;
    setUnmutedIndex(nextUnmuted);
    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      v.muted = i !== nextUnmuted;
    });
    if (nextUnmuted === index && video.paused) {
      video.play().catch(() => {});
    }
  };

  return (
    <div className="powergym-reels" ref={rootRef} aria-label="Gym training reels from @drjaisonspowergym">
      <div className="powergym-reels__header">
        <a
          className="powergym-reels__profile"
          href={INSTAGRAM_PROFILE}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="powergym-reels__avatar" aria-hidden="true">
            <i className="fab fa-instagram" />
          </span>
          <span className="powergym-reels__identity">
            <span className="powergym-reels__eyebrow">INSTAGRAM REELS</span>
            <span className="powergym-reels__handle">@drjaisonspowergym</span>
          </span>
        </a>

        <a
          className="powergym-reels__follow-btn"
          href={INSTAGRAM_PROFILE}
          target="_blank"
          rel="noopener noreferrer"
        >
          <i aria-hidden="true" className="fab fa-instagram" />
          <span>FOLLOW US</span>
          <i aria-hidden="true" className="fas fa-arrow-right powergym-reels__follow-arrow" />
        </a>
      </div>

      <div className="powergym-reels__grid">
        {REELS.map((reel, index) => {
          const isPlaying = playing[index];
          const isUnmuted = unmutedIndex === index;
          return (
            <div
              key={reel.code}
              className={`powergym-reels__card${isPlaying ? ' is-playing' : ''}${isUnmuted ? ' is-unmuted' : ''}`}
              onClick={() => togglePlay(index)}
            >
              <video
                ref={el => { videoRefs.current[index] = el; }}
                className="powergym-reels__video"
                src={reel.video}
                poster={reel.poster}
                muted={unmutedIndex !== index}
                loop
                playsInline
                preload="metadata"
                aria-label={reel.label}
                onPlay={() => updatePlayingState(index, true)}
                onPause={() => updatePlayingState(index, false)}
              />

              <a
                className="powergym-reels__ig-link"
                href={`https://www.instagram.com/reel/${reel.code}/`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open reel on Instagram (${reel.label})`}
                onClick={e => e.stopPropagation()}
              >
                <i aria-hidden="true" className="fab fa-instagram" />
              </a>

              <div className="powergym-reels__controls">
                <button
                  type="button"
                  className="powergym-reels__btn"
                  aria-label={isPlaying ? `Pause ${reel.label}` : `Play ${reel.label}`}
                  onClick={e => {
                    e.stopPropagation();
                    togglePlay(index);
                  }}
                >
                  <i aria-hidden="true" className={isPlaying ? 'fas fa-pause' : 'fas fa-play'} />
                </button>
                <button
                  type="button"
                  className={`powergym-reels__btn${isUnmuted ? ' is-active' : ''}`}
                  aria-label={isUnmuted ? 'Mute reel audio' : 'Unmute reel audio'}
                  onClick={e => toggleSound(e, index)}
                >
                  <i aria-hidden="true" className={isUnmuted ? 'fas fa-volume-up' : 'fas fa-volume-mute'} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
