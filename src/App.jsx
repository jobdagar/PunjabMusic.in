
import React, { useState, useEffect, useRef } from 'react';
import {
  Home, TrendingUp, Music2, Disc3, Search,
  Heart, Play, Pause, SkipBack, SkipForward,
  Headphones, Menu, X, Library, Radio,
  LoaderCircle, RefreshCw, ArrowLeft,
  Volume2, Volume1, VolumeX
} from 'lucide-react';

import Admin from './Admin';
import { supabase } from './lib/supabase';

const categories = ['Punjabi', 'Haryanvi', 'Rajasthani', 'DJ', 'Bollywood'];

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';

  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);

  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(null);

  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [active, setActive] = useState('Home');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);

  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pm_favorites') || '[]');
    } catch {
      return [];
    }
  });

  const [playCounts, setPlayCounts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pm_play_counts') || '{}');
    } catch {
      return {};
    }
  });

  const audioRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('pm_favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem('pm_play_counts', JSON.stringify(playCounts));
  }, [playCounts]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  async function loadSongs() {
    if (!supabase) {
      setError('Supabase configuration missing.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    const { data, error } = await supabase
      .from('songs')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setSongs(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadSongs();
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;

    if (playing) {
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }, [playing, current]);

  function playSong(song) {
    if (current?.id === song.id) {
      setPlaying(prev => !prev);
      return;
    }

    setCurrent(song);
    setCurrentTime(0);
    setDuration(0);
    setPlaying(true);

    setPlayCounts(prev => ({
      ...prev,
      [song.id]: (prev[song.id] || 0) + 1
    }));
  }

  function toggleFavorite(song) {
    setFavorites(prev =>
      prev.includes(song.id)
        ? prev.filter(id => id !== song.id)
        : [...prev, song.id]
    );
  }

  function playNext() {
    if (!songs.length) return;

    const index = songs.findIndex(song => song.id === current?.id);
    const next = songs[(index + 1) % songs.length];

    setCurrent(next);
    setCurrentTime(0);
    setDuration(0);
    setPlaying(true);

    setPlayCounts(prev => ({
      ...prev,
      [next.id]: (prev[next.id] || 0) + 1
    }));
  }

  function playPrevious() {
    if (!songs.length) return;

    const audio = audioRef.current;

    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const index = songs.findIndex(song => song.id === current?.id);
    const previous = songs[(index - 1 + songs.length) % songs.length];

    setCurrent(previous);
    setCurrentTime(0);
    setDuration(0);
    setPlaying(true);

    setPlayCounts(prev => ({
      ...prev,
      [previous.id]: (prev[previous.id] || 0) + 1
    }));
  }

  function seekSong(value) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;

    audio.currentTime = Number(value);
    setCurrentTime(Number(value));
  }

  function changePage(page) {
    setActive(page);
    setSearch('');
    setSubmittedSearch('');
    setMobileMenu(false);
  }

  const navigation = [
    { name: 'Home', icon: Home },
    { name: 'Trending', icon: TrendingUp },
    { name: 'New Releases', icon: Music2 },
    { name: 'Albums', icon: Disc3 },
    { name: 'My Library', icon: Library }
  ];

  const searchedSongs = songs.filter(song =>
    `${song.title} ${song.artist} ${song.category}`
      .toLowerCase()
      .includes(submittedSearch.toLowerCase())
  );

  let filtered = searchedSongs;

  if (active === 'Trending') {
    filtered = [...searchedSongs].sort(
      (a, b) => (playCounts[b.id] || 0) - (playCounts[a.id] || 0)
    );
  } else if (active === 'New Releases') {
    filtered = [...searchedSongs].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
  } else if (active === 'My Library') {
    filtered = searchedSongs.filter(song => favorites.includes(song.id));
  } else if (categories.includes(active)) {
    filtered = searchedSongs.filter(song => song.category === active);
  }

  if (showAdmin) {
    return (
      <div>
        <button
          onClick={() => {
            setShowAdmin(false);
            loadSongs();
          }}
          style={{
            position: 'fixed',
            top: '15px',
            left: '15px',
            zIndex: 99999,
            padding: '10px 16px',
            background: '#7539bd',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer'
          }}
        >
          ← Back to Home
        </button>
        <Admin />
      </div>
    );
  }

  const progress = duration > 0
    ? Math.min((currentTime / duration) * 100, 100)
    : 0;

  return (
    <div className="app">

      <audio
        ref={audioRef}
        src={current?.audio_url || undefined}
        preload="metadata"
        onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
        onDurationChange={e => setDuration(e.currentTarget.duration)}
        onEnded={playNext}
        onError={() => setPlaying(false)}
      />

      <aside className={`sidebar ${mobileMenu ? 'show' : ''}`}>
        <div className="logo">
          <div className="logo-icon"><Music2 /></div>
          <div>
            <h2>Punjab<span>music</span></h2>
            <small>FEEL THE MUSIC</small>
          </div>
          <button className="close-menu" onClick={() => setMobileMenu(false)}>
            <X />
          </button>
        </div>

        <p className="side-label">MENU</p>

        {navigation.map(item => (
          <button
            key={item.name}
            className={`nav-item ${active === item.name ? 'active' : ''}`}
            onClick={() => changePage(item.name)}
          >
            <item.icon size={19} />
            {item.name}
          </button>
        ))}

        <div className="sidebar-bottom">
          <Headphones size={28} />
          <h3>Feel Every Beat</h3>
          <p>Your music, your mood, your world.</p>
        </div>
      </aside>

      <main className="main">

        <header className="topbar">
          <button className="menu-btn" onClick={() => setMobileMenu(!mobileMenu)}>
            <Menu />
          </button>

          <form
            className="search-box"
            onSubmit={e => {
              e.preventDefault();
              setSubmittedSearch(search.trim());
              setActive('Home');
            }}
          >
            <button type="submit" aria-label="Search">
              <Search size={19} />
            </button>

            <input
              placeholder="Search songs, artists, albums..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearch('');
                  setSubmittedSearch('');
                  setActive('Home');
                }}
              >
                <X size={18} />
              </button>
            )}
          </form>

          <button className="admin-link" onClick={() => setShowAdmin(true)}>
            Admin
          </button>
        </header>

        {!submittedSearch && (
          <section className="hero">
            <div className="hero-content">
              <span className="hero-tag">YOUR MUSIC DESTINATION</span>
              <h1>Feel The <span>Music.</span></h1>
              <p>Discover your favourite songs. Explore new beats. Live the music.</p>

              <button
                className="hero-button"
                onClick={() => document.getElementById('music-section')?.scrollIntoView({ behavior: 'smooth' })}
              >
                <Play size={18} fill="currentColor" /> Explore Music
              </button>
            </div>

            <div className="hero-art">
              <div className="vinyl">
                <div className="vinyl-center"><Music2 /></div>
              </div>
              <div className="music-note">♫</div>
            </div>
          </section>
        )}

        {!submittedSearch && (
          <section className="categories">
            <div className="section-heading">
              <div>
                <span className="eyebrow">EXPLORE YOUR VIBE</span>
                <h2>Music Categories</h2>
              </div>
            </div>

            <div className="category-list">
              {categories.map(cat => (
                <button
                  key={cat}
                  className={`category-chip ${active === cat ? 'selected' : ''}`}
                  onClick={() => changePage(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </section>
        )}

        {active === 'Albums' && !submittedSearch && (
          <section className="music-section">
            <div className="section-heading">
              <div>
                <span className="eyebrow">BROWSE COLLECTIONS</span>
                <h2>Music Albums</h2>
              </div>
            </div>

            <div className="music-grid">
              {categories.map(cat => {
                const count = songs.filter(song => song.category === cat).length;

                return (
                  <div
                    className="music-card"
                    key={cat}
                    onClick={() => changePage(cat)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="cover">
                      <Disc3 size={75} strokeWidth={1.1} />
                    </div>

                    <div className="card-info">
                      <div>
                        <h3>{cat}</h3>
                        <p>{count} Songs</p>
                      </div>
                      <Play size={20} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {!(active === 'Albums' && !submittedSearch) && (
          <section className="music-section" id="music-section">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  {submittedSearch ? 'SEARCH YOUR MUSIC' : 'MADE FOR YOUR MOOD'}
                </span>

                <h2>
                  {submittedSearch
                    ? 'Search Results'
                    : active === 'Home'
                      ? 'Latest Songs'
                      : active}
                </h2>
              </div>

              <span className="song-count">{filtered.length} Songs</span>
            </div>

            {loading && (
              <p className="empty">
                <LoaderCircle className="spin" /> Loading songs...
              </p>
            )}

            {!loading && error && (
              <div className="empty">
                <p>{error}</p>
                <button onClick={loadSongs}>
                  <RefreshCw size={16} /> Try Again
                </button>
              </div>
            )}

            {!loading && !error && (
              <div className="music-grid">
                {filtered.map(song => (
                  <div className="music-card" key={song.id}>
                    <div
                      className="cover"
                      style={{
                        background: song.cover_url
                          ? `linear-gradient(#0002,#0008), url("${song.cover_url}") center/cover`
                          : 'linear-gradient(145deg, #7539bd, #171020)'
                      }}
                    >
                      {!song.cover_url && (
                        <Disc3 size={75} strokeWidth={1.1} />
                      )}

                      <button className="card-play" onClick={() => playSong(song)}>
                        {playing && current?.id === song.id
                          ? <Pause fill="currentColor" />
                          : <Play fill="currentColor" />}
                      </button>
                    </div>

                    <div className="card-info">
                      <div>
                        <h3>{song.title}</h3>
                        <p>{song.artist} • {song.category}</p>
                      </div>

                      <button
                        className="heart-btn"
                        aria-label="Add to favourites"
                        onClick={() => toggleFavorite(song)}
                      >
                        <Heart
                          size={19}
                          fill={favorites.includes(song.id) ? '#b85cff' : 'none'}
                          color={favorites.includes(song.id) ? '#b85cff' : 'currentColor'}
                        />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loading && !error && filtered.length === 0 && (
              <p className="empty">
                {submittedSearch
                  ? `No results found for "${submittedSearch}".`
                  : active === 'My Library'
                    ? 'Abhi koi favourite song nahi hai. ❤️ par click karke songs save karo.'
                    : songs.length === 0
                      ? 'No songs uploaded yet. New songs will appear here.'
                      : 'No music found.'}
              </p>
            )}
          </section>
        )}

        {active !== 'Home' && (
          <button
            onClick={() => changePage('Home')}
            style={{
              margin: '10px 0 30px',
              padding: '10px 16px',
              border: '1px solid #7540a5',
              borderRadius: '8px',
              background: 'transparent',
              color: 'white',
              cursor: 'pointer'
            }}
          >
            <ArrowLeft size={16} /> Back to Home
          </button>
        )}

        <footer>
          <div className="footer-logo">Punjab<span>music</span>.in</div>
          <p>Feel The Music • Discover Your Sound</p>
          <small>© 2026 Punjabmusic.in. All rights reserved.</small>
        </footer>

      </main>

      <div
        className="player"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(180px, 1.4fr) minmax(100px, 1fr)',
          alignItems: 'center',
          gap: '15px',
          padding: '12px 20px',
          minHeight: '90px'
        }}
      >
        <div className="now-playing" style={{ minWidth: 0 }}>
          <div className="mini-cover">
            {current?.cover_url
              ? <img
                  src={current.cover_url}
                  alt=""
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    borderRadius: '8px'
                  }}
                />
              : <Disc3 />}
          </div>

          <div style={{ minWidth: 0 }}>
            <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {current?.title || 'Punjabmusic.in'}
            </strong>
            <small style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {current?.artist || 'Feel The Music'}
            </small>
          </div>

          {current && (
            <button
              className="heart-btn"
              aria-label="Add to favourites"
              onClick={() => toggleFavorite(current)}
            >
              <Heart
                size={18}
                fill={favorites.includes(current.id) ? '#b85cff' : 'none'}
                color={favorites.includes(current.id) ? '#b85cff' : 'currentColor'}
              />
            </button>
          )}
        </div>

        <div style={{ width: '100%', minWidth: 0 }}>
          <div
            className="player-controls"
            style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '22px' }}
          >
            <button aria-label="Previous" onClick={playPrevious} disabled={!songs.length}>
              <SkipBack />
            </button>

            <button
              className="main-play"
              aria-label={playing ? 'Pause' : 'Play'}
              onClick={() => {
                if (!current && songs.length) {
                  playSong(songs[0]);
                } else if (current) {
                  setPlaying(prev => !prev);
                }
              }}
              disabled={!songs.length}
            >
              {playing
                ? <Pause fill="currentColor" />
                : <Play fill="currentColor" />}
            </button>

            <button aria-label="Next" onClick={playNext} disabled={!songs.length}>
              <SkipForward />
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              width: '100%',
              marginTop: '8px',
              fontSize: '11px',
              color: '#aaa'
            }}
          >
            <span style={{ minWidth: '32px', textAlign: 'right' }}>
              {formatTime(currentTime)}
            </span>

            <input
              type="range"
              min="0"
              max={duration || 0}
              step="0.1"
              value={Math.min(currentTime, duration || 0)}
              onChange={e => seekSong(e.target.value)}
              disabled={!current || !duration}
              aria-label="Song progress"
              style={{
                flex: 1,
                minWidth: 0,
                height: '5px',
                accentColor: '#b85cff',
                cursor: duration ? 'pointer' : 'default'
              }}
            />

            <span style={{ minWidth: '32px' }}>
              {formatTime(duration)}
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: '9px'
          }}
        >
          <button
            aria-label={muted ? 'Unmute' : 'Mute'}
            onClick={() => setMuted(prev => !prev)}
            style={{ color: 'inherit', background: 'transparent', border: 0, cursor: 'pointer' }}
          >
            {muted || volume === 0
              ? <VolumeX size={20} />
              : volume < 0.5
                ? <Volume1 size={20} />
                : <Volume2 size={20} />}
          </button>

          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={muted ? 0 : volume}
            onChange={e => {
              setVolume(Number(e.target.value));
              setMuted(false);
            }}
            aria-label="Volume"
            style={{
              width: '85px',
              accentColor: '#b85cff',
              cursor: 'pointer'
            }}
          />
        </div>
      </div>

    </div>
  );
}
