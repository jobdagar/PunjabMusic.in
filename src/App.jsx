
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import Admin from './Admin';
import {
  Music2, Search, Home, TrendingUp, Disc3, Library, Clock3,
  Users, Play, Pause, Heart, SkipBack, SkipForward, Volume2,
  VolumeX, ArrowLeft, Headphones, Shield, CalendarDays, Trophy,
  Download, Share2, MessageCircle, Send, Copy, QrCode,
  Music, Mic2, Radio, Tag, ExternalLink
} from 'lucide-react';

const SITE_BASE = import.meta.env.BASE_URL || '/';
const RECENT_KEY = 'punjabmusic_recent';
const FAV_KEY = 'punjabmusic_favourites';
const VISITOR_KEY = 'punjabmusic_visitor_id';

const categories = [
  'All', 'Punjabi', 'Haryanvi', 'Rajasthani', 'DJ', 'Bollywood'
];

const legalPages = {
  'About Us': {
    title: 'About PunjabMusic.in',
    intro: 'PunjabMusic.in is a music discovery platform created for listeners who enjoy Punjabi, Haryanvi, Rajasthani, DJ and Bollywood music.',
    sections: [
      { heading: 'Our purpose', text: 'Our aim is to make discovering music simple. Visitors can explore available songs, browse music categories, discover artists and share song links.' },
      { heading: 'Our platform', text: 'The website may provide song information, audio playback and downloads where the relevant content and permissions allow it.' },
      { heading: 'Content and rights', text: 'Music, artwork, names and other materials may belong to their respective artists, labels or copyright owners. PunjabMusic.in does not claim ownership of third-party content unless explicitly stated.' }
    ]
  },
  'Privacy Policy': {
    title: 'Privacy Policy',
    intro: 'This page explains, in general terms, how PunjabMusic.in may handle information when visitors use the website.',
    sections: [
      { heading: 'Information stored in your browser', text: 'The website may store basic preferences such as recently played songs, favourite song IDs and a browser visitor identifier in local storage.' },
      { heading: 'Website services', text: 'The website uses Supabase services to retrieve song information and related website data. Technical information may be processed by hosting and service providers.' },
      { heading: 'Cookies and analytics', text: 'The website may use browser storage or third-party services if these are enabled. This policy should be updated if analytics, advertising cookies or other tracking services are added.' },
      { heading: 'External links', text: 'The website may link to services such as WhatsApp, Telegram, Facebook or Instagram. Those services have their own privacy policies.' },
      { heading: 'Policy updates', text: 'This policy may be updated when website features or data practices change.' }
    ]
  },
  'Contact Us': {
    title: 'Contact PunjabMusic.in',
    intro: 'Have a question, suggestion, copyright concern or website-related issue? Contact the PunjabMusic.in website team.',
    sections: [
      { heading: 'General enquiries', text: 'For general questions, feedback or corrections, please contact the website owner by email.' },
      { heading: 'Copyright concerns', text: 'If you own content appearing on this website or are authorised to represent the copyright owner, please send the relevant song or page URL and details of your concern.' },
      { heading: 'Contact email', text: 'punjabmusic8@gmail.com' }
    ]
  },
  'Copyright Policy': {
    title: 'Copyright Policy',
    intro: 'PunjabMusic.in respects the intellectual property rights of artists, music labels, creators and copyright owners.',
    sections: [
      { heading: 'Ownership of content', text: 'Songs, recordings, lyrics, artwork, photographs, logos and other third-party materials may be owned by their respective copyright holders.' },
      { heading: 'Permission and authorisation', text: 'Content should only be uploaded, streamed, shared or made available for download when the necessary rights or permissions have been obtained.' },
      { heading: 'Copyright complaints', text: 'If you believe material on this website infringes your copyright, contact us at punjabmusic8@gmail.com. Include the URL of the material and information showing your authority to submit the request.' },
      { heading: 'Review and action', text: 'We will review properly submitted copyright concerns and take appropriate action where necessary.' }
    ]
  }
};

const readStorage = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn('Could not save local data:', error);
  }
}

function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = globalThis.crypto?.randomUUID?.() ||
        `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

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
  const base = slugify(song?.title) ||
    `song-${String(song?.id || '').slice(0, 8)}`;

  const duplicates = allSongs.filter((item) => {
    const itemBase = slugify(item?.title) ||
      `song-${String(item?.id || '').slice(0, 8)}`;
    return itemBase === base;
  });

  return duplicates.length > 1
    ? `${base}-${String(song?.id || '').slice(0, 8)}`
    : base;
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
  let slug = null;

  if (match) {
    try {
      slug = decodeURIComponent(match[1]);
    } catch {
      slug = match[1];
    }
  }
  return { legacyId, slug };
}

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${min}:${sec}`;
};

const formatNumber = (value) =>
  new Intl.NumberFormat('en-IN').format(Number(value || 0));

function getFirstValue(song, fields) {
  for (const field of fields) {
    const value = song?.[field];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return value;
    }
  }
  return '';
}

function splitNames(value) {
  if (Array.isArray(value)) return value.map(String).map(x => x.trim()).filter(Boolean);
  return String(value || '')
    .split(/[,;|]/)
    .map(x => x.trim())
    .filter(Boolean);
}

function getSongDate(song) {
  const value = getFirstValue(song, ['release_date', 'released_at', 'created_at']);
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
}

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
  const [downloadingSongId, setDownloadingSongId] = useState(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);

  const audioRef = useRef(null);
  const lastCountedSongRef = useRef(null);

  useEffect(() => {
    loadSongs();
  }, []);

  useEffect(() => writeStorage(RECENT_KEY, recentIds), [recentIds]);
  useEffect(() => writeStorage(FAV_KEY, favourites), [favourites]);

  useEffect(() => {
    function syncSongFromUrl() {
      const { legacyId, slug } = getSongRouteFromUrl();

      if (legacyId || slug) {
        const found = songs.find((song) =>
          legacyId ? song.id === legacyId : getSongSlug(song, songs) === slug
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
    return () => window.removeEventListener('popstate', syncSongFromUrl);
  }, [songs, loading]);

  useEffect(() => {
    const title = page === 'Details' && detailSong
      ? `${detailSong.title} - ${detailSong.artist || 'Music'} | PunjabMusic.in`
      : legalPages[page]
      ? `${legalPages[page].title} | PunjabMusic.in`
      : page === 'Artists'
      ? 'Artists | PunjabMusic.in'
      : 'PunjabMusic.in - Feel The Music';

    document.title = title;
  }, [page, detailSong]);

  useEffect(() => {
    const description = page === 'Details' && detailSong
      ? `Listen to ${detailSong.title} by ${detailSong.artist || 'Unknown Artist'} on PunjabMusic.in. Explore song details, related music and more.`
      : legalPages[page]
      ? legalPages[page].intro
      : 'Listen to Punjabi, Haryanvi, Rajasthani, DJ and Bollywood songs on PunjabMusic.in.';

    function setMeta(selector, attribute, value) {
      let element = document.querySelector(selector);
      if (!element) {
        element = document.createElement('meta');
        const match = selector.match(/\[(name|property)="([^"]+)"\]/);
        if (match) element.setAttribute(match[1], match[2]);
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    }

    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', document.title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:type"]', 'content', 'music.song');

    const canonicalUrl = page === 'Details' && detailSong
      ? `${window.location.origin}${SITE_BASE}song/${encodeURIComponent(getSongSlug(detailSong, songs))}`
      : `${window.location.origin}${SITE_BASE}`;

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    setMeta('meta[property="og:url"]', 'content', canonicalUrl);

    if (detailSong?.cover_url) {
      setMeta('meta[property="og:image"]', 'content', detailSong.cover_url);
    }

    let structuredData = document.querySelector('#song-structured-data');
    if (!structuredData) {
      structuredData = document.createElement('script');
      structuredData.id = 'song-structured-data';
      structuredData.type = 'application/ld+json';
      document.head.appendChild(structuredData);
    }

    if (page === 'Details' && detailSong) {
      const data = {
        '@context': 'https://schema.org',
        '@type': 'MusicRecording',
        name: detailSong.title || 'Music',
        byArtist: {
          '@type': 'MusicGroup',
          name: detailSong.artist || 'Unknown Artist'
        },
        url: canonicalUrl,
        ...(detailSong.cover_url ? { image: detailSong.cover_url } : {}),
        ...(detailSong.category ? { genre: detailSong.category } : {}),
        ...(detailSong.created_at ? { datePublished: detailSong.created_at } : {})
      };
      structuredData.textContent = JSON.stringify(data);
    } else {
      structuredData.textContent = '';
    }
  }, [page, detailSong, songs]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    if (audio.src !== currentSong.audio_url) {
      audio.src = currentSong.audio_url;
      audio.load();
    }

    audio.volume = muted ? 0 : volume;

    if (playing) {
      audio.play().catch((error) => {
        console.warn('Audio playback could not start:', error);
        setPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [currentSong, playing]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  async function loadSongs() {
    setLoading(true);

    if (!supabase) {
      setSongs([]);
      setLikeCounts({});
      setLoading(false);
      return;
    }

    try {
      const [songsResult, likesResult] = await Promise.all([
        supabase.from('songs').select('*').order('created_at', { ascending: false }),
        supabase.rpc('get_song_like_counts')
      ]);

      if (songsResult.error) {
        console.error('Songs load error:', songsResult.error.message);
        setSongs([]);
      } else {
        setSongs(songsResult.data || []);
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
    } catch (error) {
      console.error('Website data loading error:', error);
      setSongs([]);
    } finally {
      setLoading(false);
    }
  }

  async function recordPlay(songId) {
    if (!supabase || lastCountedSongRef.current === songId) return;
    lastCountedSongRef.current = songId;

    try {
      const { data, error } = await supabase.rpc('record_song_play', {
        p_song_id: songId
      });

      if (error) {
        console.error('Play count error:', error.message);
        return;
      }

      const updatedCount = Number(data || 0);
      setSongs((old) => old.map((song) =>
        song.id === songId ? { ...song, play_count: updatedCount } : song
      ));
      setDetailSong((old) =>
        old?.id === songId ? { ...old, play_count: updatedCount } : old
      );
    } catch (error) {
      console.error('Could not record song play:', error);
    }
  }

  async function toggleFavourite(song) {
    if (!supabase || !song?.id) return;

    try {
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
        writeStorage(FAV_KEY, next);
        return next;
      });

      setLikeCounts((old) => ({
        ...old,
        [song.id]: Math.max(0, (old[song.id] || 0) + (isLiked ? 1 : -1))
      }));
    } catch (error) {
      console.error('Could not update like:', error);
      alert('Like update nahi ho paya. Dobara try karein.');
    }
  }

  function playSong(song) {
    if (!song?.audio_url) {
      setShareMessage('Is song ka audio abhi available nahi hai.');
      return;
    }

    lastCountedSongRef.current = null;
    setCurrentSong(song);
    setPlaying(true);
    setCurrentTime(0);
    setDuration(0);
    setRecentIds((old) =>
      [song.id, ...old.filter((id) => id !== song.id)].slice(0, 30)
    );
  }

  async function downloadSong(song) {
    if (!song?.audio_url) {
      setShareMessage('Is song ki audio file available nahi hai.');
      return;
    }
    if (downloadingSongId) return;

    setDownloadingSongId(song.id);
    setShareMessage('');

    const safeName = `${song.title || 'PunjabMusic-Song'}`
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
      .trim()
      .slice(0, 100) || 'PunjabMusic-Song';

    try {
      const response = await fetch(song.audio_url);
      if (!response.ok) throw new Error(`Download failed: ${response.status}`);

      const blob = await response.blob();
      if (!blob.size) throw new Error('Audio file is empty');

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${safeName}.mp3`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      setShareMessage('Download shuru ho gaya!');
    } catch (error) {
      console.error('Song download error:', error);

      try {
        const link = document.createElement('a');
        link.href = song.audio_url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = `${safeName}.mp3`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setShareMessage('Song link open ho gaya. Agar download start na ho, browser ke download option ka use karein.');
      } catch (fallbackError) {
        console.error('Download fallback error:', fallbackError);
        setShareMessage('Download nahi ho paya. Dobara try karein.');
      }
    } finally {
      setDownloadingSongId(null);
    }
  }

  function playNext() {
    if (!songs.length) return;
    const index = songs.findIndex((song) => song.id === currentSong?.id);
    playSong(songs[index < 0 ? 0 : (index + 1) % songs.length]);
  }

  function playPrevious() {
    if (!songs.length) return;
    const index = songs.findIndex((song) => song.id === currentSong?.id);
    playSong(songs[index < 0 ? 0 : (index - 1 + songs.length) % songs.length]);
  }

  function searchSongs(event) {
    event?.preventDefault();
    setActiveSearch(searchText.trim());
    setActiveCategory('All');
    setPage('Search');
    setDetailSong(null);
    window.history.pushState({}, '', SITE_BASE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openDetails(song) {
    if (!song) return;
    const cleanUrl = `${SITE_BASE}song/${encodeURIComponent(getSongSlug(song, songs))}`;
    window.history.pushState({}, '', cleanUrl);
    setDetailSong(song);
    setPage('Details');
    setShareMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goBack() {
    window.history.pushState({}, '', SITE_BASE);
    setDetailSong(null);
    setPage('Home');
    setShareMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateToPage(pageName) {
    window.history.pushState({}, '', SITE_BASE);
    setPage(pageName);
    setDetailSong(null);
    setActiveSearch('');
    setSearchText('');
    setActiveCategory('All');
    setShareMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function searchByName(name) {
    if (!name) return;
    setSearchText(name);
    setActiveSearch(name);
    setActiveCategory('All');
    setDetailSong(null);
    setPage('Search');
    window.history.pushState({}, '', SITE_BASE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function getShareData(song) {
    const slug = getSongSlug(song, songs);
    const url = `${window.location.origin}${SITE_BASE}song/${encodeURIComponent(slug)}`;
    const title = song.title || 'Untitled Song';
    const artist = song.artist || 'Unknown Artist';
    const message = `🎵 ${title}\n🎤 Artist: ${artist}\n\n🎧 Listen now on PunjabMusic.in\n${url}`;
    return { url, title, message };
  }

  function openShareWindow(url, successMessage) {
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    setShareMessage(opened
      ? successMessage
      : 'New window nahi khuli. Browser pop-ups allow karke dobara try karein.');
  }

  async function shareSong(song, platform) {
    if (!song) return;
    const { url, title, message } = getShareData(song);

    if (platform === 'whatsapp') {
      openShareWindow(`https://wa.me/?text=${encodeURIComponent(message)}`,
        'WhatsApp opened. Ab message send kar sakte hain.');
    } else if (platform === 'telegram') {
      openShareWindow(
        `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`🎵 ${title} - ${song.artist || 'Unknown Artist'}`)}`,
        'Telegram opened. Ab song share kar sakte hain.'
      );
    } else if (platform === 'facebook') {
      openShareWindow(
        `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
        'Facebook share window opened.'
      );
    } else if (platform === 'instagram') {
      copySongLink(url);
    } else if (platform === 'native' && navigator.share) {
      try {
        await navigator.share({ title, text: message, url });
        setShareMessage('Share menu opened.');
      } catch (error) {
        if (error.name !== 'AbortError') setShareMessage('Sharing nahi ho payi.');
      }
    }
  }

  async function copySongLink(url) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard is not available');
      await navigator.clipboard.writeText(url);
      setShareMessage('Song link copy ho gaya! Ab Instagram par paste karke share karein.');
    } catch {
      window.prompt('Song link copy karein:', url);
      setShareMessage('Song link ko copy karke Instagram par paste karein.');
    }
  }

  const filteredSongs = useMemo(() => {
    let result = [...songs];

    if (activeCategory !== 'All') {
      result = result.filter((song) =>
        (song.category || '').toLowerCase() === activeCategory.toLowerCase()
      );
    }

    if (activeSearch) {
      const query = activeSearch.toLowerCase();
      result = result.filter((song) =>
        [
          song.title, song.artist, song.category,
          song.album, song.music_director, song.label, song.lyrics
        ].filter(Boolean).some((value) =>
          String(value).toLowerCase().includes(query)
        )
      );
    }
    return result;
  }, [songs, activeCategory, activeSearch]);

  const trendingSongs = useMemo(() =>
    [...songs].sort((a, b) =>
      Number(b.play_count || 0) - Number(a.play_count || 0)
    ), [songs]);

  const topCharts = trendingSongs.slice(0, 10);

  const recentSongs = useMemo(() =>
    recentIds.map((id) => songs.find((song) => song.id === id)).filter(Boolean),
    [recentIds, songs]);

  const favouriteSongs = useMemo(() =>
    songs.filter((song) => favourites.includes(song.id)),
    [songs, favourites]);

  const popularArtists = useMemo(() => {
    const artists = {};
    songs.forEach((song) => {
      splitNames(song.artist || 'Unknown Artist').forEach((name) => {
        if (!artists[name]) artists[name] = { name, count: 0, plays: 0 };
        artists[name].count += 1;
        artists[name].plays += Number(song.play_count || 0);
      });
    });
    return Object.values(artists)
      .sort((a, b) => b.plays - a.plays || b.count - a.count)
      .slice(0, 8);
  }, [songs]);

  const newSongs = songs.slice(0, 12);
  const albums = categories.filter((category) => category !== 'All');

  const pageSongs =
    page === 'Trending' ? trendingSongs :
    page === 'Top Charts' ? topCharts :
    page === 'New Releases' ? newSongs :
    page === 'My Library' ? favouriteSongs :
    page === 'Recently Played' ? recentSongs :
    filteredSongs;

  const isLegalPage = Boolean(legalPages[page]);

  const detailArtist = detailSong?.artist || '';
  const detailAlbum = getFirstValue(detailSong, ['album', 'album_name']);
  const detailMusic = getFirstValue(detailSong, ['music_director', 'music', 'composer']);
  const detailLyrics = getFirstValue(detailSong, ['lyrics', 'lyricist']);
  const detailLabel = getFirstValue(detailSong, ['label', 'music_label', 'record_label']);
  const detailDuration = getFirstValue(detailSong, ['duration', 'duration_text']);
  const detailTags = splitNames(getFirstValue(detailSong, ['tags', 'keywords']));
  const detailDate = getSongDate(detailSong || {});

  const relatedSongs = useMemo(() => {
    if (!detailSong) return [];
    const others = songs.filter((song) => song.id !== detailSong.id);
    const sameArtist = others.filter((song) =>
      splitNames(song.artist).some((name) =>
        splitNames(detailSong.artist).some((artist) =>
          name.toLowerCase() === artist.toLowerCase()
        )
      )
    );
    const sameCategory = others.filter((song) =>
      song.category && song.category === detailSong.category &&
      !sameArtist.some((item) => item.id === song.id)
    );
    return [...sameArtist, ...sameCategory, ...others]
      .filter((song, index, arr) => arr.findIndex(x => x.id === song.id) === index)
      .slice(0, 8);
  }, [detailSong, songs]);

  function renderSongCard(song, index = 0) {
    const liked = favourites.includes(song.id);
    const isDownloading = downloadingSongId === song.id;

    return (
      <article className="music-card" key={song.id}>
        <div className="cover-wrap">
          <img
            className="song-cover"
            src={song.cover_url || ''}
            alt={`${song.title || 'Song'} cover`}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.style.display = 'none';
              const fallback = event.currentTarget.parentElement?.querySelector('.cover-fallback');
              if (fallback) fallback.style.display = 'flex';
            }}
          />
          <div className="cover-fallback" style={{ display: song.cover_url ? 'none' : 'flex' }}>
            <Music2 size={38} />
          </div>
          <button className="cover-play" onClick={() => playSong(song)} aria-label={`Play ${song.title || 'song'}`}>
            <Play size={21} fill="currentColor" />
          </button>
          <button className={`like-button ${liked ? 'liked' : ''}`} onClick={() => toggleFavourite(song)} aria-label={liked ? 'Unlike song' : 'Like song'}>
            <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
          </button>
          {page === 'Top Charts' && <span className="chart-rank">#{index + 1}</span>}
        </div>

        <div className="song-card-info">
          <button className="song-title-button" onClick={() => openDetails(song)}>
            {song.title || 'Untitled Song'}
          </button>
          <p>{song.artist || 'Unknown Artist'}</p>
          <span className="song-category">{song.category || 'Music'}</span>
          <div className="song-metrics">
            <span><Play size={12} />{formatNumber(song.play_count)}</span>
            <span><Heart size={12} />{formatNumber(likeCounts[song.id])}</span>
          </div>
          <button className="song-download-button" onClick={() => downloadSong(song)} disabled={Boolean(downloadingSongId)}>
            <Download size={16} />
            {isDownloading ? 'Downloading...' : 'Download'}
          </button>
        </div>
      </article>
    );
  }

  function renderSongSection(title, subtitle, list, icon = <Music2 size={18} />) {
    if (!list.length) return null;
    return (
      <section className="music-section">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">{subtitle}</span>
            <h2>{icon} {title}</h2>
          </div>
          <span className="song-count">{list.length} songs</span>
        </div>
        <div className="music-grid">
          {list.slice(0, 8).map((song, index) => renderSongCard(song, index))}
        </div>
      </section>
    );
  }

  function renderArtistButtons(value) {
    const names = splitNames(value);
    if (!names.length) return null;

    return (
      <div className="detail-person-list">
        {names.map((name) => (
          <button key={name} className="detail-person-link" onClick={() => searchByName(name)}>
            {name} <ExternalLink size={13} />
          </button>
        ))}
      </div>
    );
  }

  if (adminOpen) {
    return (
      <div className="admin-screen">
        <button className="admin-back-button" onClick={() => {
          setAdminOpen(false);
          loadSongs();
        }}>
          <ArrowLeft size={18} />Back to Website
        </button>
        <Admin />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigateToPage('Home')}>
          <span className="brand-icon"><Headphones size={23} /></span>
          <span>Punjab<span className="brand-highlight">Music</span><small>.in</small></span>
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
            <button key={item.name} className={`nav-link ${page === item.name ? 'active' : ''}`} onClick={() => navigateToPage(item.name)}>
              {item.icon}<span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <div className="promo-icon"><Music2 size={20} /></div>
            <strong>Feel The Music</strong>
            <p>Your music, your mood.</p>
          </div>
          <button className="admin-nav" onClick={() => setAdminOpen(true)}>
            <Shield size={17} />Admin Panel
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand">
            <Headphones size={21} />Punjab<span>Music</span>
          </div>
          <form className="search-form" onSubmit={searchSongs}>
            <Search size={19} />
            <input type="search" placeholder="Search songs, artists, categories..." value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            <button type="submit">Search</button>
          </form>
          <button className="top-admin" onClick={() => setAdminOpen(true)}>
            <Shield size={17} />Admin
          </button>
        </header>

        <div className="page-content">
          {page === 'Home' && !detailSong && (
            <>
              <section className="hero-banner">
                <div className="hero-copy">
                  <span className="hero-kicker"><span className="live-dot" />YOUR MUSIC DESTINATION</span>
                  <h1>Feel The <span>Music.</span></h1>
                  <p>Discover Punjabi, Haryanvi, Rajasthani, DJ and Bollywood music — all in one place.</p>
                  <button onClick={() => navigateToPage('Trending')} className="hero-cta">
                    <Play size={17} fill="currentColor" />Explore Music
                  </button>
                </div>
                <div className="hero-visual">
                  <div className="hero-orbit orbit-one" />
                  <div className="hero-orbit orbit-two" />
                  <div className="hero-disc"><div className="disc-center"><Music2 size={34} /></div></div>
                  <div className="hero-floating-note">♫</div>
                </div>
              </section>

              <section className="category-section">
                <div className="section-heading compact-heading">
                  <div><span className="section-eyebrow">PICK YOUR VIBE</span><h2>Browse Categories</h2></div>
                </div>
                <div className="category-chips">
                  {albums.map((category) => (
                    <button key={category} onClick={() => {
                      setActiveCategory(category);
                      setActiveSearch('');
                      setPage('Albums');
                    }}>{category}</button>
                  ))}
                </div>
              </section>

              {renderSongSection('Trending Songs', 'MOST PLAYED GLOBALLY', trendingSongs, <TrendingUp size={18} />)}
              {renderSongSection('Top 10 Charts', 'TOP SONGS RIGHT NOW', topCharts, <Trophy size={18} />)}
              {renderSongSection('New Releases', 'FRESH MUSIC', newSongs, <Disc3 size={18} />)}

              {popularArtists.length > 0 && (
                <section className="music-section">
                  <div className="section-heading">
                    <div><span className="section-eyebrow">FAN FAVOURITES</span><h2><Users size={18} /> Popular Artists</h2></div>
                  </div>
                  <div className="artist-grid">
                    {popularArtists.map((artist) => (
                      <button className="artist-card" key={artist.name} onClick={() => searchByName(artist.name)}>
                        <span className="artist-avatar"><Music2 size={25} /></span>
                        <span><strong>{artist.name}</strong><small>{artist.count} songs · {formatNumber(artist.plays)} plays</small></span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {page === 'Details' && detailSong && (
            <section className="details-page">
              <button className="back-link" onClick={goBack}><ArrowLeft size={17} />Back</button>

              <div className="details-panel">
                <div className="details-art">
                  {detailSong.cover_url ? (
                    <img src={detailSong.cover_url} alt={detailSong.title} onError={(event) => {
                      event.currentTarget.style.display = 'none';
                      const fallback = event.currentTarget.parentElement?.querySelector('.details-placeholder');
                      if (fallback) fallback.style.display = 'flex';
                    }} />
                  ) : null}
                  <div className="details-placeholder" style={{ display: detailSong.cover_url ? 'none' : 'flex' }}>
                    <Music2 size={70} />
                  </div>
                </div>

                <div className="details-info">
                  <span className="section-eyebrow">SONG DETAILS</span>
                  <h1>{detailSong.title}</h1>
                  <h3>{detailArtist || 'Unknown Artist'}</h3>

                  <div className="details-meta">
                    <span>{detailSong.category || 'Music'}</span>
                    {detailDate && <span><CalendarDays size={15} />{detailDate}</span>}
                    <span><Play size={15} />{formatNumber(detailSong.play_count)} plays</span>
                    <span><Heart size={15} />{formatNumber(likeCounts[detailSong.id])} likes</span>
                  </div>

                  <div className="details-actions">
                    <button className="hero-cta" onClick={() => playSong(detailSong)}>
                      <Play size={18} fill="currentColor" />Play Song
                    </button>
                    <button className={`details-fav ${favourites.includes(detailSong.id) ? 'liked' : ''}`} onClick={() => toggleFavourite(detailSong)}>
                      <Heart size={18} fill={favourites.includes(detailSong.id) ? 'currentColor' : 'none'} />
                      {favourites.includes(detailSong.id) ? 'Liked' : 'Like Song'}
                    </button>
                    <button className="details-fav song-download-button" onClick={() => downloadSong(detailSong)} disabled={Boolean(downloadingSongId)}>
                      <Download size={18} />
                      {downloadingSongId === detailSong.id ? 'Downloading...' : 'Download Song'}
                    </button>
                  </div>

                  <div className="song-information">
                    <h2><Music size={18} />Song Information</h2>

                    {detailArtist && (
                      <div className="song-info-row">
                        <span><Mic2 size={16} />Singer / Artist</span>
                        {renderArtistButtons(detailArtist)}
                      </div>
                    )}

                    {detailAlbum && (
                      <div className="song-info-row">
                        <span><Disc3 size={16} />Album</span>
                        <strong>{detailAlbum}</strong>
                      </div>
                    )}

                    {detailMusic && (
                      <div className="song-info-row">
                        <span><Radio size={16} />Music Director</span>
                        {renderArtistButtons(detailMusic)}
                      </div>
                    )}

                    {detailLyrics && (
                      <div className="song-info-row">
                        <span><Music2 size={16} />Lyrics</span>
                        <strong>{detailLyrics}</strong>
                      </div>
                    )}

                    {detailLabel && (
                      <div className="song-info-row">
                        <span><Tag size={16} />Music Label</span>
                        <strong>{detailLabel}</strong>
                      </div>
                    )}

                    {detailDuration && (
                      <div className="song-info-row">
                        <span><Clock3 size={16} />Duration</span>
                        <strong>{detailDuration}</strong>
                      </div>
                    )}

                    {detailDate && (
                      <div className="song-info-row">
                        <span><CalendarDays size={16} />Release Date</span>
                        <strong>{detailDate}</strong>
                      </div>
                    )}

                    <div className="song-info-row">
                      <span><Tag size={16} />Category</span>
                      <strong>{detailSong.category || 'Music'}</strong>
                    </div>
                  </div>

                  {detailTags.length > 0 && (
                    <div className="song-tags">
                      <h3>Related Tags</h3>
                      <div className="song-tag-list">
                        {detailTags.map((tag) => (
                          <button key={tag} onClick={() => searchByName(tag)}>#{tag}</button>
                        ))}
                      </div>
                    </div>
                  )}

                  {detailLyrics && (
                    <div className="song-lyrics">
                      <h2>Lyrics / Credits</h2>
                      <p>{detailLyrics}</p>
                    </div>
                  )}

                  <div className="share-panel">
                    <h3><Share2 size={18} />Share this song</h3>
                    <div className="share-options">
                      <button className="share-option whatsapp-share" onClick={() => shareSong(detailSong, 'whatsapp')}>
                        <MessageCircle size={20} /><span>WhatsApp</span>
                      </button>
                      <button className="share-option telegram-share" onClick={() => shareSong(detailSong, 'telegram')}>
                        <Send size={20} /><span>Telegram</span>
                      </button>
                      <button className="share-option facebook-share" onClick={() => shareSong(detailSong, 'facebook')}>
                        <Share2 size={20} /><span>Facebook</span>
                      </button>
                      <button className="share-option instagram-share" onClick={() => shareSong(detailSong, 'instagram')}>
                        <Copy size={20} /><span>Copy Link</span>
                      </button>
                      {typeof navigator !== 'undefined' && navigator.share && (
                        <button className="share-option" onClick={() => shareSong(detailSong, 'native')}>
                          <Share2 size={20} /><span>More</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="song-qr-panel">
                    <div>
                      <h3><QrCode size={18} />Song QR Code</h3>
                      <p>Scan this code to open this song page.</p>
                    </div>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data=${encodeURIComponent(getShareData(detailSong).url)}`}
                      alt={`QR code for ${detailSong.title}`}
                      loading="lazy"
                    />
                  </div>

                  {shareMessage && <p className="admin-message" role="status">{shareMessage}</p>}
                  <p className="song-share-url">
                    Song link: <a href={getShareData(detailSong).url}>{getShareData(detailSong).url}</a>
                  </p>
                </div>
              </div>

              {renderSongSection('Related Songs', 'YOU MAY ALSO LIKE', relatedSongs)}
            </section>
          )}

          {isLegalPage && (
            <section className="legal-page">
              <button className="back-link" onClick={() => navigateToPage('Home')}>
                <ArrowLeft size={17} />Back to Home
              </button>
              <div className="legal-page-card">
                <span className="section-eyebrow">PUNJABMUSIC.IN</span>
                <h1>{legalPages[page].title}</h1>
                <p className="legal-intro">{legalPages[page].intro}</p>
                {legalPages[page].sections.map((section) => (
                  <div className="legal-section" key={section.heading}>
                    <h2>{section.heading}</h2>
                    <p>{section.text}</p>
                  </div>
                ))}
                {page === 'Contact Us' && (
                  <a className="contact-email-link" href="mailto:punjabmusic8@gmail.com">
                    Email: punjabmusic8@gmail.com
                  </a>
                )}
                <p className="legal-updated">Last updated: 27 December 2026</p>
              </div>
            </section>
          )}

          {page !== 'Home' && page !== 'Details' && !isLegalPage && (
            <section className="listing-page">
              <div className="page-title-block">
                <span className="section-eyebrow">PUNJABMUSIC.IN</span>
                <h1>{page === 'Search' ? 'Search Results' : page}</h1>
                <p>
                  {page === 'Search' ? `Results for "${activeSearch}"` :
                    page === 'Recently Played' ? 'Your recently played songs.' :
                    page === 'Top Charts' ? 'The ten most played songs across the platform.' :
                    page === 'Artists' ? 'Discover the artists behind the music.' :
                    'Explore your music collection.'}
                </p>
              </div>

              {page === 'Albums' && (
                <div className="category-chips listing-categories">
                  {categories.map((category) => (
                    <button className={activeCategory === category ? 'selected' : ''} key={category} onClick={() => setActiveCategory(category)}>
                      {category}
                    </button>
                  ))}
                </div>
              )}

              {page === 'Artists' ? (
                <div className="artist-grid artist-list">
                  {popularArtists.map((artist) => (
                    <button className="artist-card" key={artist.name} onClick={() => searchByName(artist.name)}>
                      <span className="artist-avatar"><Music2 size={25} /></span>
                      <span><strong>{artist.name}</strong><small>{artist.count} songs · {formatNumber(artist.plays)} plays</small></span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="music-grid listing-grid">
                  {pageSongs.map((song, index) => renderSongCard(song, index))}
                </div>
              )}

              {!loading && page !== 'Artists' && pageSongs.length === 0 && (
                <div className="empty-state"><Music2 size={38} /><h3>No songs found</h3><p>Try another search or check back after songs are uploaded.</p></div>
              )}
              {!loading && page === 'Artists' && popularArtists.length === 0 && (
                <div className="empty-state"><Users size={38} /><h3>No artists found</h3><p>Artists will appear here after songs are uploaded.</p></div>
              )}
            </section>
          )}

          {loading && <div className="loading-state"><span className="loader" />Loading music...</div>}
        </div>

        <footer className="site-footer">
          <div className="footer-brand"><Headphones size={19} />PunjabMusic.in</div>
          <p>Feel The Music. Discover your sound.</p>
          <nav className="footer-links" aria-label="Footer links">
            {Object.keys(legalPages).map((name) => (
              <button key={name} onClick={() => navigateToPage(name)}>{name}</button>
            ))}
          </nav>
          <span>© {new Date().getFullYear()} PunjabMusic.in. All rights reserved.</span>
        </footer>
      </main>

      {currentSong && (
        <div className="music-player">
          <div className="player-song">
            {currentSong.cover_url ? (
              <img src={currentSong.cover_url} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
            ) : (
              <div className="player-cover-fallback"><Music2 size={21} /></div>
            )}
            <div className="player-song-text">
              <strong>{currentSong.title}</strong>
              <span>{currentSong.artist || 'Unknown Artist'}</span>
            </div>
            <button className={`player-heart ${favourites.includes(currentSong.id) ? 'liked' : ''}`} onClick={() => toggleFavourite(currentSong)} aria-label="Like song">
              <Heart size={18} fill={favourites.includes(currentSong.id) ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="player-center">
            <div className="player-buttons">
              <button onClick={playPrevious} aria-label="Previous"><SkipBack size={19} fill="currentColor" /></button>
              <button className="player-main-button" onClick={() => setPlaying((old) => !old)} aria-label="Play or pause">
                {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
              </button>
              <button onClick={playNext} aria-label="Next"><SkipForward size={19} fill="currentColor" /></button>
            </div>
            <div className="progress-row">
              <span>{formatTime(currentTime)}</span>
              <input type="range" min="0" max={duration || 0} value={Math.min(currentTime, duration || 0)} onChange={(event) => {
                const value = Number(event.target.value);
                if (audioRef.current) audioRef.current.currentTime = value;
                setCurrentTime(value);
              }} aria-label="Song progress" />
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="player-volume">
            <button onClick={() => setMuted((old) => !old)} aria-label="Mute or unmute">
              {muted || volume === 0 ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
            <input type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume} onChange={(event) => {
              setVolume(Number(event.target.value));
              setMuted(false);
            }} aria-label="Volume" />
          </div>
        </div>
      )}

      <audio
        ref={audioRef}
        onPlay={() => { if (currentSong) recordPlay(currentSong.id); }}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={playNext}
        onError={() => setPlaying(false)}
      />
    </div>
  );
}
