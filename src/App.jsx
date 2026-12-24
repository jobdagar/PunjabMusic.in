
import React, { useState, useEffect, useRef } from 'react';
import {
  Home, TrendingUp, Music2, Disc3, Search,
  Heart, Play, Pause, SkipBack, SkipForward,
  Headphones, Menu, X, Library, Radio,
  LoaderCircle, RefreshCw
} from 'lucide-react';

import Admin from './Admin';
import { supabase } from './lib/supabase';

export default function App() {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(null);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('Home');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const audioRef = useRef(null);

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

  const filtered = songs.filter(song => {
    const matchesSearch =
      `${song.title} ${song.artist} ${song.category}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesCategory =
      active === 'Home' ||
      active === 'Trending' ||
      active === 'New Releases' ||
      active === 'Albums' ||
      active === 'My Library' ||
      song.category === active;

    return matchesSearch && matchesCategory;
  });

  function playSong(song) {
    if (current?.id === song.id) {
      setPlaying(!playing);
    } else {
      setCurrent(song);
      setPlaying(true);
    }
  }

  function playNext() {
    if (!songs.length) return;

    const index = songs.findIndex(song => song.id === current?.id);
    const next = songs[(index + 1) % songs.length];

    setCurrent(next);
    setPlaying(true);
  }

  function playPrevious() {
    if (!songs.length) return;

    const index = songs.findIndex(song => song.id === current?.id);
    const previous = songs[
      (index - 1 + songs.length) % songs.length
    ];

    setCurrent(previous);
    setPlaying(true);
  }

  const navigation = [
    { name: 'Home', icon: Home },
    { name: 'Trending', icon: TrendingUp },
    { name: 'New Releases', icon: Music2 },
    { name: 'Albums', icon: Disc3 },
    { name: 'My Library', icon: Library }
  ];

  if (showAdmin) {
    return (
      <div>
        <button
          onClick={() => setShowAdmin(false)}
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

  return (
    <div className="app">

      <audio
        ref={audioRef}
        src={current?.audio_url || undefined}
        onEnded={playNext}
        onError={() => {
          setPlaying(false);
          setError('This audio could not be played.');
        }}
      />

      <aside className={`sidebar ${mobileMenu ? 'show' : ''}`}>
        <div className="logo">
          <div className="logo-icon"><Music2 /></div>
          <div>
            <h2>Punjab<span>music</span></h2>
            <small>FEEL THE MUSIC</small>
          </div>
          <button
            className="close-menu"
            onClick={() => setMobileMenu(false)}
          >
            <X />
          </button>
        </div>

        <p className="side-label">MENU</p>

        {navigation.map(item => (
          <button
            key={item.name}
            className={`nav-item ${active === item.name ? 'active' : ''}`}
            onClick={() => {
              setActive(item.name);
              setSearch('');
              setMobileMenu(false);
            }}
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
          <button
            className="menu-btn"
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            <Menu />
          </button>

          <div className="search-box">
            <Search size={19} />
            <input
              placeholder="Search songs, artists, albums..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <button
            className="admin-link"
            onClick={() => setShowAdmin(true)}
          >
            Admin
          </button>
        </header>

        <section className="hero">
          <div className="hero-content">
            <span className="hero-tag">YOUR MUSIC DESTINATION</span>
            <h1>Feel The <span>Music.</span></h1>
            <p>
              Discover your favourite songs. Explore new beats. Live the music.
            </p>
            <button
              className="hero-button"
              onClick={() => {
                document.getElementById('music-section')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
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

        <section className="categories">
          <div className="section-heading">
            <div>
              <span className="eyebrow">EXPLORE YOUR VIBE</span>
              <h2>Music Categories</h2>
            </div>
          </div>

          <div className="category-list">
            {['Punjabi', 'Haryanvi', 'Rajasthani', 'DJ', 'Bollywood'].map(cat => (
              <button
                key={cat}
                className={`category-chip ${active === cat ? 'selected' : ''}`}
                onClick={() => {
                  setActive(cat);
                  setSearch('');
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        <section className="music-section" id="music-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">MADE FOR YOUR MOOD</span>
              <h2>
                {search
                  ? 'Search Results'
                  : active === 'Home'
                    ? 'Latest Songs'
                    : active}
              </h2>
            </div>

            <span className="song-count">
              {filtered.length} Songs
            </span>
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

                    <button
                      className="card-play"
                      onClick={() => playSong(song)}
                    >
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
                      aria-label="Like"
                    >
                      <Heart size={19} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <p className="empty">
              {songs.length === 0
                ? 'No songs uploaded yet. New songs will appear here.'
                : 'No music found.'}
            </p>
          )}
        </section>

        <footer>
          <div className="footer-logo">
            Punjab<span>music</span>.in
          </div>
          <p>Feel The Music • Discover Your Sound</p>
          <small>© 2026 Punjabmusic.in. All rights reserved.</small>
        </footer>

      </main>

      <div className="player">
        <div className="now-playing">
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
          <div>
            <strong>{current?.title || 'Punjabmusic.in'}</strong>
            <small>{current?.artist || 'Feel The Music'}</small>
          </div>
        </div>

        <div className="player-controls">
          <button
            aria-label="Previous"
            onClick={playPrevious}
            disabled={!songs.length}
          >
            <SkipBack />
          </button>

          <button
            className="main-play"
            onClick={() => {
              if (!current && songs.length) {
                playSong(songs[0]);
              } else {
                setPlaying(!playing);
              }
            }}
            disabled={!songs.length}
          >
            {playing
              ? <Pause fill="currentColor" />
              : <Play fill="currentColor" />}
          </button>

          <button
            aria-label="Next"
            onClick={playNext}
            disabled={!songs.length}
          >
            <SkipForward />
          </button>
        </div>

        <div className="player-status">
          <span>{playing ? 'Playing' : 'Ready to play'}</span>
          <Radio size={19} />
        </div>
      </div>

    </div>
  );
}
