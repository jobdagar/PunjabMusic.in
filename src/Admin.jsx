
import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import {
  Music2, Upload, LogOut, Trash2, ListMusic,
  LayoutDashboard, LoaderCircle, Heart, Play,
  Trophy, RefreshCw, Link as LinkIcon, Headphones
} from 'lucide-react';

const number = (value) =>
  new Intl.NumberFormat('en-IN').format(Number(value || 0));

const categories = [
  'Punjabi', 'Haryanvi', 'Rajasthani', 'DJ', 'Bollywood'
];

// Only remove files that belong to our own Supabase music bucket.
function getMusicStoragePath(url) {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    const marker = '/storage/v1/object/public/music/';
    const index = parsed.pathname.indexOf(marker);

    if (
      !parsed.hostname.endsWith('.supabase.co') ||
      index === -1
    ) return null;

    return decodeURIComponent(
      parsed.pathname.slice(index + marker.length)
    );
  } catch {
    return null;
  }
}

function isValidMp3Url(value) {
  try {
    const url = new URL(value.trim());

    return (
      url.protocol === 'https:' &&
      url.pathname.toLowerCase().endsWith('.mp3')
    );
  } catch {
    return false;
  }
}

export default function Admin() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [songs, setSongs] = useState([]);
  const [likeCounts, setLikeCounts] = useState({});
  const [uploading, setUploading] = useState(false);
  const [urlAdding, setUrlAdding] = useState(false);
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [form, setForm] = useState({
    title: '',
    artist: '',
    category: 'Punjabi'
  });

  const [urlForm, setUrlForm] = useState({
    title: '',
    artist: '',
    category: 'Punjabi',
    audioUrl: ''
  });

  const [audio, setAudio] = useState(null);
  const [cover, setCover] = useState(null);
  const [urlCover, setUrlCover] = useState(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (!supabase) {
      setMessage('Supabase configuration missing.');
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);
      setSession(data?.session || null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => setSession(nextSession)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadDashboard();
  }, [session]);

  async function login(event) {
    event.preventDefault();
    if (!supabase) return;

    setMessage('Logging in...');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) setMessage(error.message);
    else setMessage('Login successful!');
  }

  async function logout() {
    await supabase.auth.signOut();
    setSongs([]);
    setLikeCounts({});
  }

  async function loadDashboard() {
    if (!supabase) return;

    setRefreshing(true);

    const [{ data, error }, likesResult] = await Promise.all([
      supabase.from('songs')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.rpc('get_song_like_counts')
    ]);

    if (error) {
      setMessage(error.message);
    } else {
      setSongs(data || []);
    }

    if (likesResult.error) {
      setMessage(likesResult.error.message);
    } else {
      const counts = {};
      (likesResult.data || []).forEach((item) => {
        counts[item.song_id] = Number(item.like_count || 0);
      });
      setLikeCounts(counts);
    }

    setRefreshing(false);
  }

  // Upload MP3 file from computer
  async function uploadSong(event) {
    event.preventDefault();

    if (!audio) {
      setMessage('Please select an MP3 file.');
      return;
    }

    if (!audio.type.includes('audio') &&
        !audio.name.toLowerCase().endsWith('.mp3')) {
      setMessage('Please select a valid audio file.');
      return;
    }

    if (audio.size > 20 * 1024 * 1024) {
      setMessage('Audio file must be below 20 MB.');
      return;
    }

    if (cover && !cover.type.startsWith('image/')) {
      setMessage('Please select a valid cover image.');
      return;
    }

    setUploading(true);
    setMessage('Uploading song...');

    let audioPath = null;
    let coverPath = null;

    try {
      const id = crypto.randomUUID();
      audioPath = `${id}-${audio.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;

      const { error: audioError } = await supabase.storage
        .from('music')
        .upload(audioPath, audio, { contentType: 'audio/mpeg' });

      if (audioError) throw audioError;

      const audioUrl = supabase.storage
        .from('music')
        .getPublicUrl(audioPath).data.publicUrl;

      let coverUrl = null;

      if (cover) {
        coverPath = `${id}-cover-${cover.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;

        const { error: coverError } = await supabase.storage
          .from('music')
          .upload(coverPath, cover);

        if (coverError) throw coverError;

        coverUrl = supabase.storage
          .from('music')
          .getPublicUrl(coverPath).data.publicUrl;
      }

      const { error: dbError } = await supabase
        .from('songs')
        .insert([{
          title: form.title.trim(),
          artist: form.artist.trim(),
          category: form.category,
          audio_url: audioUrl,
          cover_url: coverUrl
        }]);

      if (dbError) throw dbError;

      setForm({ title: '', artist: '', category: 'Punjabi' });
      setAudio(null);
      setCover(null);
      event.target.reset();

      setMessage('Song uploaded successfully!');
      await loadDashboard();

    } catch (error) {
      if (audioPath) {
        await supabase.storage.from('music').remove([audioPath]);
      }
      if (coverPath) {
        await supabase.storage.from('music').remove([coverPath]);
      }

      setMessage(error.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  // Add song using a direct MP3 URL
  async function addSongByUrl(event) {
    event.preventDefault();

    const audioUrl = urlForm.audioUrl.trim();

    if (!isValidMp3Url(audioUrl)) {
      setMessage('Please enter a valid HTTPS direct MP3 URL.');
      return;
    }

    if (urlCover && !urlCover.type.startsWith('image/')) {
      setMessage('Please select a valid cover image.');
      return;
    }

    setUrlAdding(true);
    setMessage('Adding song from URL...');

    let coverPath = null;

    try {
      let coverUrl = null;

      if (urlCover) {
        const id = crypto.randomUUID();
        coverPath = `${id}-cover-${urlCover.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;

        const { error: coverError } = await supabase.storage
          .from('music')
          .upload(coverPath, urlCover);

        if (coverError) throw coverError;

        coverUrl = supabase.storage
          .from('music')
          .getPublicUrl(coverPath).data.publicUrl;
      }

      const { error } = await supabase
        .from('songs')
        .insert([{
          title: urlForm.title.trim(),
          artist: urlForm.artist.trim(),
          category: urlForm.category,
          audio_url: audioUrl,
          cover_url: coverUrl
        }]);

      if (error) throw error;

      setUrlForm({
        title: '',
        artist: '',
        category: 'Punjabi',
        audioUrl: ''
      });

      setUrlCover(null);
      event.target.reset();

      setMessage('Song added successfully using MP3 URL!');
      await loadDashboard();

    } catch (error) {
      if (coverPath) {
        await supabase.storage.from('music').remove([coverPath]);
      }

      setMessage(error.message || 'Could not add song.');
    } finally {
      setUrlAdding(false);
    }
  }

  async function deleteSong(song) {
    if (!window.confirm(`Delete "${song.title}"?`)) return;

    const paths = [song.audio_url, song.cover_url]
      .map(getMusicStoragePath)
      .filter(Boolean);

    const { error } = await supabase
      .from('songs')
      .delete()
      .eq('id', song.id);

    if (error) {
      setMessage(error.message);
      return;
    }

    if (paths.length) {
      await supabase.storage.from('music').remove(paths);
    }

    setMessage('Song deleted.');
    await loadDashboard();
  }

  const totalPlays = songs.reduce(
    (total, song) => total + Number(song.play_count || 0), 0
  );

  const totalLikes = Object.values(likeCounts).reduce(
    (total, count) => total + Number(count || 0), 0
  );

  const topSongs = [...songs]
    .sort((a, b) => Number(b.play_count || 0) - Number(a.play_count || 0))
    .slice(0, 10);

  if (loading) {
    return <div className="admin-loading">Loading Admin...</div>;
  }

  if (!session) {
    return (
      <div className="admin-login">
        <form onSubmit={login} className="login-card">
          <div className="admin-logo"><Music2 size={30} /></div>
          <h1>Punjab<span>music</span></h1>
          <p>ADMIN CONTROL PANEL</p>

          <label>Email Address</label>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Admin email"
          />

          <label>Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
          />

          <button type="submit">Secure Login</button>
          {message && <p className="admin-message">{message}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <header className="admin-header">
        <h2><Music2 /> Punjab<span>music</span></h2>
        <div className="admin-header-actions">
          <button onClick={loadDashboard} disabled={refreshing}>
            <RefreshCw size={16} /> Refresh
          </button>
          <button onClick={logout}>
            <LogOut size={17} /> Logout
          </button>
        </div>
      </header>

      <div className="admin-content">
        <div className="admin-title">
          <LayoutDashboard size={26} />
          <div>
            <h1>Admin Dashboard</h1>
            <p>Manage your music platform and analytics</p>
          </div>
        </div>

        <div className="admin-stats analytics-stats">
          <div>
            <Music2 />
            <strong>{number(songs.length)}</strong>
            <span>Total Songs</span>
          </div>
          <div>
            <Play />
            <strong>{number(totalPlays)}</strong>
            <span>Global Plays</span>
          </div>
          <div>
            <Heart />
            <strong>{number(totalLikes)}</strong>
            <span>Global Likes</span>
          </div>
          <div>
            <ListMusic />
            <strong>{new Set(songs.map((song) => song.category)).size}</strong>
            <span>Categories</span>
          </div>
        </div>

        <section className="admin-analytics">
          <div className="admin-section-heading">
            <h2><Trophy /> Top 10 Most Played Songs</h2>
            <span>All-time plays</span>
          </div>

          {topSongs.length ? (
            <div className="analytics-table-wrap">
              <table className="analytics-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Song</th>
                    <th>Artist</th>
                    <th>Plays</th>
                    <th>Likes</th>
                  </tr>
                </thead>
                <tbody>
                  {topSongs.map((song, index) => (
                    <tr key={song.id}>
                      <td>{index + 1}</td>
                      <td>{song.title}</td>
                      <td>{song.artist || 'Unknown'}</td>
                      <td>{number(song.play_count)}</td>
                      <td>{number(likeCounts[song.id])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No songs available yet.</p>
          )}
        </section>

        {/* Upload MP3 file */}
        <section className="upload-card">
          <h2><Upload /> Upload New Song</h2>

          <form onSubmit={uploadSong}>
            <label>Song Name</label>
            <input
              required
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder="Enter song name"
            />

            <label>Singer / Artist</label>
            <input
              required
              value={form.artist}
              onChange={(event) => setForm({ ...form, artist: event.target.value })}
              placeholder="Enter singer name"
            />

            <label>Category</label>
            <select
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
            >
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>

            <label>MP3 Audio File</label>
            <input
              required
              type="file"
              accept=".mp3,audio/mpeg"
              onChange={(event) => setAudio(event.target.files[0])}
            />

            <label>Cover Image (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => setCover(event.target.files[0])}
            />

            <button type="submit" disabled={uploading}>
              {uploading
                ? <><LoaderCircle className="spin" /> Uploading...</>
                : <><Upload size={18} /> Upload Song</>}
            </button>
          </form>
        </section>

        {/* Add song using URL */}
        <section className="upload-card">
          <h2><LinkIcon /> Add Song by MP3 URL</h2>
          <p>Enter a direct MP3 link to add a song without uploading its audio file.</p>

          <form onSubmit={addSongByUrl}>
            <label>Song Name</label>
            <input
              required
              value={urlForm.title}
              onChange={(event) =>
                setUrlForm({ ...urlForm, title: event.target.value })
              }
              placeholder="Enter song name"
            />

            <label>Singer / Artist</label>
            <input
              required
              value={urlForm.artist}
              onChange={(event) =>
                setUrlForm({ ...urlForm, artist: event.target.value })
              }
              placeholder="Enter singer name"
            />

            <label>Category</label>
            <select
              value={urlForm.category}
              onChange={(event) =>
                setUrlForm({ ...urlForm, category: event.target.value })
              }
            >
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>

            <label>Direct MP3 URL</label>
            <input
              type="url"
              required
              value={urlForm.audioUrl}
              onChange={(event) =>
                setUrlForm({ ...urlForm, audioUrl: event.target.value })
              }
              placeholder="https://example.com/song.mp3"
            />

            {urlForm.audioUrl && isValidMp3Url(urlForm.audioUrl) && (
              <div style={{ margin: '12px 0' }}>
                <p><Headphones size={15} /> Audio Preview</p>
                <audio
                  controls
                  preload="none"
                  src={urlForm.audioUrl.trim()}
                  style={{ width: '100%' }}
                >
                  Your browser does not support audio playback.
                </audio>
              </div>
            )}

            <label>Cover Image (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => setUrlCover(event.target.files[0])}
            />

            <button type="submit" disabled={urlAdding}>
              {urlAdding
                ? <><LoaderCircle className="spin" /> Adding Song...</>
                : <><LinkIcon size={18} /> Add Song by URL</>}
            </button>
          </form>

          <p className="admin-message">
            Only use MP3 links you have permission to stream on your website.
            The link must be publicly playable.
          </p>
        </section>

        {/* Song list */}
        <section className="song-list">
          <h2><ListMusic /> Uploaded Songs ({songs.length})</h2>

          {songs.map((song) => (
            <div className="admin-song" key={song.id}>
              <div className="admin-song-info">
                <strong>{song.title}</strong>
                <p>{song.artist} • {song.category}</p>
                <small>
                  <Play size={12} /> {number(song.play_count)} plays
                  <Heart size={12} /> {number(likeCounts[song.id])} likes
                </small>
              </div>

              <button
                onClick={() => deleteSong(song)}
                aria-label="Delete song"
              >
                <Trash2 />
              </button>
            </div>
          ))}

          {songs.length === 0 && <p>No songs uploaded yet.</p>}
        </section>
      </div>
    </div>
  );
}
