
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import Admin from './Admin';
import {
  Music2, Search, Home, TrendingUp, Disc3, Library, Clock3,
  Users, Play, Pause, Heart, SkipBack, SkipForward, Volume2,
  VolumeX, ArrowLeft, Headphones, Shield, CalendarDays, Trophy,
  Download, Share2
} from 'lucide-react';

const RECENT_KEY = 'punjabmusic_recent';
const FAV_KEY = 'punjabmusic_favourites';
const VISITOR_KEY = 'punjabmusic_visitor_id';

const readStorage = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, id);
    }

    return id;
  } catch {
    return crypto.randomUUID();
  }
}

const SITE_BASE = '/PunjabMusic.in/';

function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getSongSlug(song, allSongs = []) {
  const base =
    slugify(song?.title) ||
    `song-${String(song?.id || '').slice(0, 8)}`;

  const duplicates = allSongs.filter((item) => {
    const itemBase =
      slugify(item?.title) ||
      `song-${String(item?.id || '').slice(0, 8)}`;

    return itemBase === base;
  });

  if (duplicates.length > 1) {
    return `${base}-${String(song?.id || '').slice(0, 8)}`;
  }

  return base;
}

function restoreGitHubPagesRoute() {
  try {
    const savedPath = sessionStorage.getItem('spa-redirect');

    if (savedPath && savedPath.startsWith(SITE_BASE)) {
      sessionStorage.removeItem('spa-redirect');
      window.history.replaceState({}, '', savedPath);
    }
  } catch (error) {
    console.warn('Could not restore requested song URL:', error);
  }
}

restoreGitHubPagesRoute();

function getSongRouteFromUrl() {
  const legacyId = new URLSearchParams(window.location.search).get('song');
  const match = window.location.pathname.match(/\/song\/([^/]+)\/?$/);

  return {
    legacyId,
    slug: match ? decodeURIComponent(match[1]) : null
  };
}

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds)) return '0:00';

  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60).toString().padStart(2, '0');

  return `${min}:${sec}`;
};

const formatNumber = (value) =>
  new Intl.NumberFormat('en-IN').format(Number(value || 0));

const categories = [
  'All',
  'Punjabi',
  'Haryanvi',
  'Rajasthani',
  'DJ',
  'Bollywood'
];

export default function App() {
  const [songs, setSongs] = useState([]);
  const [likeCounts, setLikeCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState('Home');
  const [searchText, setSearchText] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [currentSong, setCurrentSong] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [detailSong, setDetailSong] = useState(null);
  const [recentIds, setRecentIds] = useState(() => readStorage(RECENT_KEY, []));
  const [favourites, setFavourites] = useState(() => readStorage(FAV_KEY, []));
  const [visitorId] = useState(getVisitorId);
  const [shareMessage, setShareMessage] = useState('');

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);

  const audioRef = useRef(null);
  const lastCountedSongRef = useRef(null);

  useEffect(() => {
    loadSongs();
  }, []);

  useEffect(() => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
  }, [recentIds]);

  useEffect(() => {
    localStorage.setItem(FAV_KEY, JSON.stringify(favourites));
  }, [favourites]);

  // Song URL synchronization
  useEffect(() => {
    function syncSongFromUrl() {
      const { legacyId, slug } = getSongRouteFromUrl();

      if (legacyId || slug) {
        const found = songs.find((song) =>
          legacyId
            ? song.id === legacyId
            : getSongSlug(song, songs) === slug
        );

        if (found) {
          if (legacyId) {
            window.history.replaceState(
              {},
              '',
              `${SITE_BASE}song/${getSongSlug(found, songs)}`
            );
          }

          setDetailSong(found);
          setPage('Details');
        } else if (!loading) {
          setDetailSong(null);
          setPage('Home');
        }
      } else {
        setDetailSong(null);
        setPage('Home');
      }
    }

    window.addEventListener('popstate', syncSongFromUrl);
    syncSongFromUrl();

    return () => {
      window.removeEventListener('popstate', syncSongFromUrl);
    };
  }, [songs, loading]);

  // Browser title
  useEffect(() => {
    if (page === 'Details' && detailSong) {
      document.title =
        `${detailSong.title} - ${detailSong.artist || 'Music'} | PunjabMusic.in`;
    } else {
      document.title = 'PunjabMusic.in - Feel The Music';
    }
  }, [page, detailSong]);

  // Audio player
  useEffect(() => {
    const audio = audioRef.current;

    if (!audio || !currentSong) return;

    audio.src = currentSong.audio_url;
    audio.volume = muted ? 0 : volume;

    if (playing) {
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }, [currentSong, playing]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  async function loadSongs() {
    setLoading(true);

    if (!supabase) {
      setSongs([]);
      setLoading(false);
      return;
    }

    const [{ data, error }, likesResult] = await Promise.all([
      supabase
        .from('songs')
        .select('*')
        .order('created_at', { ascending: false }),

      supabase.rpc('get_song_like_counts')
    ]);

    if (error) {
      console.error('Songs load error:', error.message);
      setSongs([]);
    } else {
      setSongs(data || []);
    }

    if (likesResult.error) {
      console.error('Likes load error:', likesResult.error.message);
    } else {
      const counts = {};

      (likesResult.data || []).forEach((item) => {
        counts[item.song_id] = Number(item.like_count || 0);
      });

      setLikeCounts(counts);
    }

    setLoading(false);
  }

  async function recordPlay(songId) {
    if (!supabase || lastCountedSongRef.current === songId) return;

    lastCountedSongRef.current = songId;

    const { data, error } = await supabase.rpc('record_song_play', {
      p_song_id: songId
    });

    if (error) {
      console.error('Play count error:', error.message);
      return;
    }

    setSongs((old) =>
      old.map((song) =>
        song.id === songId
          ? { ...song, play_count: Number(data || 0) }
          : song
      )
    );
  }

  async function toggleFavourite(song) {
    if (!supabase) return;

    const { data, error } = await supabase.rpc('toggle_song_like', {
      p_song_id: song.id,
      p_visitor_id: visitorId
    });

    if (error) {
      console.error('Like error:', error.message);
      alert('Like update nahi ho paya. Dobara try karein.');
      return;
    }

    const isLiked = Boolean(data);

    setFavourites((old) => {
      const next = isLiked
        ? [...old.filter((id) => id !== song.id), song.id]
        : old.filter((id) => id !== song.id);

      localStorage.setItem(FAV_KEY, JSON.stringify(next));

      return next;
    });

    setLikeCounts((old) => ({
      ...old,
      [song.id]: Math.max(
        0,
        (old[song.id] || 0) + (isLiked ? 1 : -1)
      )
    }));
  }

  function playSong(song) {
    if (!song?.audio_url) return;

    lastCountedSongRef.current = null;
    setCurrentSong(song);
    setPlaying(true);
    setCurrentTime(0);

    setRecentIds((old) => [
      song.id,
      ...old.filter((id) => id !== song.id)
    ].slice(0, 30));
  }

  function playNext() {
    if (!songs.length) return;

    const index = songs.findIndex(
      (song) => song.id === currentSong?.id
    );

    const next = songs[(index + 1 + songs.length) % songs.length];

    playSong(next);
  }

  function playPrevious() {
    if (!songs.length) return;

    const index = songs.findIndex(
      (song) => song.id === currentSong?.id
    );

    const previous =
      songs[(index - 1 + songs.length) % songs.length];

    playSong(previous);
  }

  function searchSongs(event) {
    event?.preventDefault();

    setActiveSearch(searchText.trim());
    setPage('Search');
    setDetailSong(null);
  }

  // Open song with clean URL
  function openDetails(song) {
    if (!song) return;

    const cleanUrl =
      `${SITE_BASE}song/${encodeURIComponent(getSongSlug(song, songs))}`;

    window.history.pushState({}, '', cleanUrl);

    setDetailSong(song);
    setPage('Details');
    setShareMessage('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  function goBack() {
    window.history.pushState({}, '', SITE_BASE);

    setDetailSong(null);
    setPage('Home');
    setShareMessage('');
  }

  // WhatsApp share with song information
  function shareSong(song) {
    if (!song) return;

    const slug = getSongSlug(song, songs);

    const shareUrl =
      `${window.location.origin}${SITE_BASE}song/${encodeURIComponent(slug)}`;

    const message = [
      `🎵 ${song.title || 'Untitled Song'}`,
      `🎤 Artist: ${song.artist || 'Unknown Artist'}`,
      '',
      '🎧 Listen now on PunjabMusic.in',
      shareUrl
    ].join('\n');

    const whatsappUrl =
      `https://wa.me/?text=${encodeURIComponent(message)}`;

    const openedWindow = window.open(
      whatsappUrl,
      '_blank',
      'noopener,noreferrer'
    );

    if (openedWindow) {
      setShareMessage('WhatsApp opened. Send the message to share this song.');
    } else {
      setShareMessage('WhatsApp could not open. Please allow pop-ups and try again.');
    }
  }

  const filteredSongs = useMemo(() => {
    let result = [...songs];

    if (activeCategory !== 'All') {
      result = result.filter(
        (song) =>
          (song.category || '').toLowerCase() === activeCategory.toLowerCase()
      );
    }

    if (activeSearch) {
      const query = activeSearch.toLowerCase();

      result = result.filter((song) =>
        [song.title, song.artist, song.category]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query))
      );
    }

    return result;
  }, [songs, activeCategory, activeSearch]);

  const trendingSongs = useMemo(
    () =>
      [...songs].sort(
        (a, b) =>
          Number(b.play_count || 0) - Number(a.play_count || 0)
      ),
    [songs]
  );

  const topCharts = trendingSongs.slice(0, 10);

  const recentSongs = useMemo(
    () =>
      recentIds
        .map((id) => songs.find((song) => song.id === id))
        .filter(Boolean),
    [recentIds, songs]
  );

  const favouriteSongs = useMemo(
    () => songs.filter((song) => favourites.includes(song.id)),
    [songs, favourites]
  );

  const popularArtists = useMemo(() => {
    const artists = {};

    songs.forEach((song) => {
      const name = (song.artist || 'Unknown Artist').trim();

      if (!artists[name]) {
        artists[name] = {
          name,
          count: 0,
          plays: 0
        };
      }

      artists[name].count += 1;
      artists[name].plays += Number(song.play_count || 0);
    });

    return Object.values(artists)
      .sort((a, b) => b.plays - a.plays || b.count - a.count)
      .slice(0, 8);
  }, [songs]);

  const newSongs = songs.slice(0, 12);
  const albums = categories.filter((category) => category !== 'All');

  function renderSongCard(song, index = 0) {
    const liked = favourites.includes(song.id);

    return (
      <article className="music-card" key={song.id}>
        <div className="cover-wrap">
          <img
            className="song-cover"
            src={song.cover_url || ''}
            alt={`${song.title} cover`}
            onError={(event) => {
              event.currentTarget.style.display = 'none';
              event.currentTarget.nextSibling.style.display = 'flex';
            }}
          />

          <div className="cover-fallback">
            <Music2 size={38} />
          </div>

          <button
            className="cover-play"
            onClick={() => playSong(song)}
            aria-label="Play song"
          >
            <Play size={21} fill="currentColor" />
          </button>

          <button
            className={`like-button ${liked ? 'liked' : ''}`}
            onClick={() => toggleFavourite(song)}
            aria-label="Like song"
          >
            <Heart
              size={18}
              fill={liked ? 'currentColor' : 'none'}
            />
          </button>

          {page === 'Top Charts' && (
            <span className="chart-rank">#{index + 1}</span>
          )}
        </div>

        <div className="song-card-info">
          <button
            className="song-title-button"
            onClick={() => openDetails(song)}
          >
            {song.title || 'Untitled Song'}
          </button>

          <p>{song.artist || 'Unknown Artist'}</p>

          <span className="song-category">
            {song.category || 'Music'}
          </span>

          <div className="song-metrics">
            <span>
              <Play size={12} /> {formatNumber(song.play_count)}
            </span>
            <span>
              <Heart size={12} /> {formatNumber(likeCounts[song.id])}
            </span>
          </div>
        </div>
      </article>
    );
  }

  function renderSongSection(
    title,
    subtitle,
    list,
    icon = <Music2 size={18} />
  ) {
    if (!list.length) return null;

    return (
      <section className="music-section">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">{subtitle}</span>
            <h2>{icon} {title}</h2>
          </div>

          <span className="song-count">
            {list.length} songs
          </span>
        </div>

        <div className="music-grid">
          {list.slice(0, 8).map((song, index) =>
            renderSongCard(song, index)
          )}
        </div>
      </section>
    );
  }

  if (adminOpen) {
    return (
      <div className="admin-screen">
        <button
          className="admin-back-button"
          onClick={() => {
            setAdminOpen(false);
            loadSongs();
          }}
        >
          <ArrowLeft size={18} /> Back to Website
        </button>

        <Admin />
      </div>
    );
  }

  const pageSongs =
    page === 'Trending' ? trendingSongs :
    page === 'Top Charts' ? topCharts :
    page === 'New Releases' ? newSongs :
    page === 'My Library' ? favouriteSongs :
    page === 'Recently Played' ? recentSongs :
    filteredSongs;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => {
            goBack();
            setPage('Home');
          }}
        >
          <span className="brand-icon">
            <Headphones size={23} />
          </span>

          <span>
            Punjab<span className="brand-highlight">Music</span>
            <small>.in</small>
          </span>
        </button>

        <div className="sidebar-label">MENU</div>

        <nav className="side-nav">
          {[
            { name: 'Home', icon: <Home size={19} /> },
            { name: 'Trending', icon: <TrendingUp size={19} /> },
            { name: 'Top Charts', icon: <Trophy size={19} /> },
            { name: 'New Releases', icon: <Disc3 size={19} /> },
            { name: 'Albums', icon: <Music2 size={19} /> },
            { name: 'My Library', icon: <Library size={19} /> },
            { name: 'Recently Played', icon: <Clock3 size={19} /> },
            { name: 'Artists', icon: <Users size={19} /> }
          ].map((item) => (
            <button
              key={item.name}
              className={`nav-link ${page === item.name ? 'active' : ''}`}
              onClick={() => {
                window.history.pushState({}, '', SITE_BASE);

                setPage(item.name);
                setDetailSong(null);
                setActiveSearch('');
                setActiveCategory('All');
              }}
            >
              {item.icon}
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <div className="promo-icon">
              <Music2 size={20} />
            </div>

            <strong>Feel The Music</strong>
            <p>Your music, your mood.</p>
          </div>

          <button
            className="admin-nav"
            onClick={() => setAdminOpen(true)}
          >
            <Shield size={17} /> Admin Panel
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand">
            <Headphones size={21} /> Punjab<span>Music</span>
          </div>

          <form className="search-form" onSubmit={searchSongs}>
            <Search size={19} />

            <input
              type="search"
              placeholder="Search songs, artists, categories..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />

            <button type="submit">Search</button>
          </form>

          <button
            className="top-admin"
            onClick={() => setAdminOpen(true)}
          >
            <Shield size={17} /> Admin
          </button>
        </header>

        <div className="page-content">
          {page === 'Home' && !detailSong && (
            <>
              <section className="hero-banner">
                <div className="hero-copy">
                  <span className="hero-kicker">
                    <span className="live-dot" />
                    YOUR MUSIC DESTINATION
                  </span>

                  <h1>
                    Feel The <span>Music.</span>
                  </h1>

                  <p>
                    Discover Punjabi, Haryanvi, Rajasthani, DJ and Bollywood
                    music — all in one place.
                  </p>

                  <button
                    onClick={() => setPage('Trending')}
                    className="hero-cta"
                  >
                    <Play size={17} fill="currentColor" />
                    Explore Music
                  </button>
                </div>

                <div className="hero-visual">
                  <div className="hero-orbit orbit-one" />
                  <div className="hero-orbit orbit-two" />

                  <div className="hero-disc">
                    <div className="disc-center">
                      <Music2 size={34} />
                    </div>
                  </div>

                  <div className="hero-floating-note">♫</div>
                </div>
              </section>

              <section className="category-section">
                <div className="section-heading compact-heading">
                  <div>
                    <span className="section-eyebrow">PICK YOUR VIBE</span>
                    <h2>Browse Categories</h2>
                  </div>
                </div>

                <div className="category-chips">
                  {albums.map((category) => (
                    <button
                      key={category}
                      onClick={() => {
                        setActiveCategory(category);
                        setPage('Albums');
                      }}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </section>

              {renderSongSection(
                'Trending Songs',
                'MOST PLAYED GLOBALLY',
                trendingSongs,
                <TrendingUp size={18} />
              )}

              {renderSongSection(
                'Top 10 Charts',
                'TOP SONGS RIGHT NOW',
                topCharts,
                <Trophy size={18} />
              )}

              {renderSongSection(
                'New Releases',
                'FRESH MUSIC',
                newSongs,
                <Disc3 size={18} />
              )}

              {popularArtists.length > 0 && (
                <section className="music-section">
                  <div className="section-heading">
                    <div>
                      <span className="section-eyebrow">FAN FAVOURITES</span>
                      <h2>
                        <Users size={18} /> Popular Artists
                      </h2>
                    </div>
                  </div>

                  <div className="artist-grid">
                    {popularArtists.map((artist) => (
                      <button
                        className="artist-card"
                        key={artist.name}
                        onClick={() => {
                          setSearchText(artist.name);
                          setActiveSearch(artist.name);
                          setPage('Search');
                        }}
                      >
                        <span className="artist-avatar">
                          <Music2 size={25} />
                        </span>

                        <span>
                          <strong>{artist.name}</strong>
                          <small>
                            {artist.count} songs · {formatNumber(artist.plays)} plays
                          </small>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {page === 'Details' && detailSong && (
            <section className="details-page">
              <button className="back-link" onClick={goBack}>
                <ArrowLeft size={17} /> Back
              </button>

              <div className="details-panel">
                <div className="details-art">
                  {detailSong.cover_url ? (
                    <img
                      src={detailSong.cover_url}
                      alt={detailSong.title}
                    />
                  ) : (
                    <div className="details-placeholder">
                      <Music2 size={70} />
                    </div>
                  )}
                </div>

                <div className="details-info">
                  <span className="section-eyebrow">SONG DETAILS</span>

                  <h1>{detailSong.title}</h1>
                  <h3>{detailSong.artist || 'Unknown Artist'}</h3>

                  <div className="details-meta">
                    <span>{detailSong.category || 'Music'}</span>

                    {detailSong.created_at && (
                      <span>
                        <CalendarDays size={15} />
                        {new Date(detailSong.created_at).toLocaleDateString()}
                      </span>
                    )}

                    <span>
                      <Play size={15} />
                      {formatNumber(detailSong.play_count)} plays
                    </span>

                    <span>
                      <Heart size={15} />
                      {formatNumber(likeCounts[detailSong.id])} likes
                    </span>
                  </div>

                  <div className="details-actions">
                    <button
                      className="hero-cta"
                      onClick={() => playSong(detailSong)}
                    >
                      <Play size={18} fill="currentColor" />
                      Play Song
                    </button>

                    <button
                      className={`details-fav ${
                        favourites.includes(detailSong.id) ? 'liked' : ''
                      }`}
                      onClick={() => toggleFavourite(detailSong)}
                    >
                      <Heart
                        size={18}
                        fill={
                          favourites.includes(detailSong.id)
                            ? 'currentColor'
                            : 'none'
                        }
                      />

                      {favourites.includes(detailSong.id)
                        ? 'Liked'
                        : 'Like Song'}
                    </button>

                    <button
                      className="details-fav"
                      onClick={() => shareSong(detailSong)}
                    >
                      <Share2 size={18} />
                      Share on WhatsApp
                    </button>

                    {detailSong.allow_download === true && (
                      <a
                        className="details-fav"
                        href={detailSong.audio_url}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download size={18} />
                        Download Song
                      </a>
                    )}
                  </div>

                  {detailSong.allow_download !== true && (
                    <p className="download-note">
                      Download is available only for songs approved for downloading.
                    </p>
                  )}

                  {shareMessage && (
                    <p className="admin-message" role="status">
                      {shareMessage}
                    </p>
                  )}

                  <p className="song-share-url">
                    Song link: {`${window.location.origin}${SITE_BASE}song/${getSongSlug(detailSong, songs)}`}
                  </p>
                </div>
              </div>

              {renderSongSection(
                'More Music',
                'KEEP LISTENING',
                songs
                  .filter((song) => song.id !== detailSong.id)
                  .slice(0, 4)
              )}
            </section>
          )}

          {page !== 'Home' && page !== 'Details' && (
            <section className="listing-page">
              <div className="page-title-block">
                <span className="section-eyebrow">PUNJABMUSIC.IN</span>

                <h1>
                  {page === 'Search' ? 'Search Results' : page}
                </h1>

                <p>
                  {page === 'Search'
                    ? `Results for "${activeSearch}"`
                    : page === 'Recently Played'
                    ? 'Your recently played songs.'
                    : page === 'Top Charts'
                    ? 'The ten most played songs across the platform.'
                    : page === 'Artists'
                    ? 'Discover the artists behind the music.'
                    : 'Explore your music collection.'}
                </p>
              </div>

              {page === 'Albums' && (
                <div className="category-chips listing-categories">
                  {categories.map((category) => (
                    <button
                      className={
                        activeCategory === category ? 'selected' : ''
                      }
                      key={category}
                      onClick={() => setActiveCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              )}

              {page === 'Artists' ? (
                <div className="artist-grid artist-list">
                  {popularArtists.map((artist) => (
                    <button
                      className="artist-card"
                      key={artist.name}
                      onClick={() => {
                        setSearchText(artist.name);
                        setActiveSearch(artist.name);
                        setPage('Search');
                      }}
                    >
                      <span className="artist-avatar">
                        <Music2 size={25} />
                      </span>

                      <span>
                        <strong>{artist.name}</strong>
                        <small>
                          {artist.count} songs · {formatNumber(artist.plays)} plays
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="music-grid listing-grid">
                  {pageSongs.map((song, index) =>
                    renderSongCard(song, index)
                  )}
                </div>
              )}

              {!loading && page !== 'Artists' && pageSongs.length === 0 && (
                <div className="empty-state">
                  <Music2 size={38} />
                  <h3>No songs found</h3>
                  <p>
                    Try another search or check back after songs are uploaded.
                  </p>
                </div>
              )}
            </section>
          )}

          {loading && (
            <div className="loading-state">
              <span className="loader" />
              Loading music...
            </div>
          )}
        </div>

        <footer className="site-footer">
          <div className="footer-brand">
            <Headphones size={19} />
            PunjabMusic.in
          </div>

          <p>Feel The Music. Discover your sound.</p>

          <span>© {new Date().getFullYear()} PunjabMusic.in</span>
        </footer>
      </main>

      {currentSong && (
        <div className="music-player">
          <div className="player-song">
            {currentSong.cover_url ? (
              <img src={currentSong.cover_url} alt="" />
            ) : (
              <div className="player-cover-fallback">
                <Music2 size={21} />
              </div>
            )}

            <div className="player-song-text">
              <strong>{currentSong.title}</strong>
              <span>{currentSong.artist || 'Unknown Artist'}</span>
            </div>

            <button
              className={`player-heart ${
                favourites.includes(currentSong.id) ? 'liked' : ''
              }`}
              onClick={() => toggleFavourite(currentSong)}
              aria-label="Like song"
            >
              <Heart
                size={18}
                fill={
                  favourites.includes(currentSong.id)
                    ? 'currentColor'
                    : 'none'
                }
              />
            </button>
          </div>

          <div className="player-center">
            <div className="player-buttons">
              <button onClick={playPrevious} aria-label="Previous">
                <SkipBack size={19} fill="currentColor" />
              </button>

              <button
                className="player-main-button"
                onClick={() => setPlaying(!playing)}
                aria-label="Play or pause"
              >
                {playing ? (
                  <Pause size={20} fill="currentColor" />
                ) : (
                  <Play size={20} fill="currentColor" />
                )}
              </button>

              <button onClick={playNext} aria-label="Next">
                <SkipForward size={19} fill="currentColor" />
              </button>
            </div>

            <div className="progress-row">
              <span>{formatTime(currentTime)}</span>

              <input
                type="range"
                min="0"
                max={duration || 0}
                value={Math.min(currentTime, duration || 0)}
                onChange={(event) => {
                  const value = Number(event.target.value);

                  if (audioRef.current) {
                    audioRef.current.currentTime = value;
                  }

                  setCurrentTime(value);
                }}
              />

              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="player-volume">
            <button
              onClick={() => setMuted(!muted)}
              aria-label="Mute"
            >
              {muted || volume === 0 ? (
                <VolumeX size={19} />
              ) : (
                <Volume2 size={19} />
              )}
            </button>

            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={muted ? 0 : volume}
              onChange={(event) => {
                setVolume(Number(event.target.value));
                setMuted(false);
              }}
            />
          </div>
        </div>
      )}

      <audio
        ref={audioRef}
        onPlay={() => currentSong && recordPlay(currentSong.id)}
        onTimeUpdate={() =>
          setCurrentTime(audioRef.current?.currentTime || 0)
        }
        onLoadedMetadata={() =>
          setDuration(audioRef.current?.duration || 0)
        }
        onEnded={playNext}
        onError={() => setPlaying(false)}
      />
    </div>
  );
}
