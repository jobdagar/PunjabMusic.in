
import React, { useState } from 'react';
import {
  Home, TrendingUp, Music2, Disc3, Search,
  Heart, Play, Pause, SkipBack, SkipForward,
  Headphones, Menu, X, Library, Radio
} from 'lucide-react';

import Admin from './Admin';

const songs = [
  { title: 'Latest Punjabi Hits', artist: 'Trending Collection', category: 'Punjabi', color: '#7539bd' },
  { title: 'Haryanvi Beats', artist: 'DJ Collection', category: 'Haryanvi', color: '#b34c36' },
  { title: 'Rajasthani Folk', artist: 'Desi Collection', category: 'Rajasthani', color: '#b77924' },
  { title: 'Bollywood Mix', artist: 'Popular Collection', category: 'Bollywood', color: '#3464ae' },
  { title: 'DJ Party Mix', artist: 'DJ Collection', category: 'DJ', color: '#9d397d' },
  { title: 'New Music', artist: 'Latest Collection', category: 'New Releases', color: '#287c75' }
];

export default function App() {
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(null);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('Home');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const filtered = songs.filter(song =>
    `${song.title} ${song.artist} ${song.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  function playSong(song) {
    setCurrent(song);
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
            onClick={() => {
              setActive(item.name);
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
          <button className="menu-btn" onClick={() => setMobileMenu(!mobileMenu)}>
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
            <p>Discover your favourite songs. Explore new beats. Live the music.</p>
            <button
              className="hero-button"
              onClick={() => {
                document.getElementById('music-section')?.scrollIntoView({
                  behavior: 'smooth'
                });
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
                  setSearch(cat);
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
                {search ? 'Search Results' : active === 'Home' ? 'Explore Music' : active}
              </h2>
            </div>
            <span className="song-count">{filtered.length} Collections</span>
          </div>

          <div className="music-grid">
            {filtered.map(song => (
              <div className="music-card" key={song.title}>
                <div
                  className="cover"
                  style={{
                    background: `linear-gradient(145deg, ${song.color}, #171020)`
                  }}
                >
                  <Disc3 size={75} strokeWidth={1.1} />
                  <button className="card-play" onClick={() => playSong(song)}>
                    {playing && current?.title === song.title
                      ? <Pause fill="currentColor" />
                      : <Play fill="currentColor" />}
                  </button>
                </div>

                <div className="card-info">
                  <div>
                    <h3>{song.title}</h3>
                    <p>{song.artist}</p>
                  </div>
                  <button className="heart-btn" aria-label="Like">
                    <Heart size={19} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && <p className="empty">No music found.</p>}
        </section>

        <footer>
          <div className="footer-logo">Punjab<span>music</span>.in</div>
          <p>Feel The Music • Discover Your Sound</p>
          <small>© 2026 Punjabmusic.in. All rights reserved.</small>
        </footer>
      </main>

      <div className="player">
        <div className="now-playing">
          <div className="mini-cover"><Disc3 /></div>
          <div>
            <strong>{current?.title || 'Punjabmusic.in'}</strong>
            <small>{current?.artist || 'Feel The Music'}</small>
          </div>
        </div>

        <div className="player-controls">
          <button aria-label="Previous"><SkipBack /></button>
          <button className="main-play" onClick={() => setPlaying(!playing)}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <button aria-label="Next"><SkipForward /></button>
        </div>

        <div className="player-status">
          <span>{playing ? 'Playing' : 'Ready to play'}</span>
          <Radio size={19} />
        </div>
      </div>
    </div>
  );
}
