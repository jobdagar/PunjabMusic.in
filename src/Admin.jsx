
import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import {
  Music2, Upload, LogOut, Trash2, ListMusic,
  LayoutDashboard, LoaderCircle
} from 'lucide-react';

export default function Admin() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [songs, setSongs] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  const [form, setForm] = useState({
    title: '',
    artist: '',
    category: 'Punjabi'
  });

  const [audio, setAudio] = useState(null);
  const [cover, setCover] = useState(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadSongs();
  }, [session]);

  async function login(e) {
    e.preventDefault();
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
  }

  async function loadSongs() {
    const { data, error } = await supabase
      .from('songs')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) setMessage(error.message);
    else setSongs(data || []);
  }

  async function uploadSong(e) {
    e.preventDefault();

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
          title: form.title,
          artist: form.artist,
          category: form.category,
          audio_url: audioUrl,
          cover_url: coverUrl
        }]);

      if (dbError) throw dbError;

      setForm({ title: '', artist: '', category: 'Punjabi' });
      setAudio(null);
      setCover(null);
      e.target.reset();

      setMessage('Song uploaded successfully!');
      await loadSongs();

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

  async function deleteSong(song) {
    if (!window.confirm(`Delete "${song.title}"?`)) return;

    const paths = [song.audio_url, song.cover_url]
      .filter(Boolean)
      .map(url => url.split('/music/').pop())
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
    await loadSongs();
  }

  if (loading) {
    return <div className="admin-loading">Loading...</div>;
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
            onChange={e => setEmail(e.target.value)}
            placeholder="Admin email"
          />

          <label>Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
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
        <button onClick={logout}><LogOut size={17} /> Logout</button>
      </header>

      <div className="admin-content">
        <div className="admin-title">
          <LayoutDashboard size={26} />
          <div>
            <h1>Admin Dashboard</h1>
            <p>Manage your music platform</p>
          </div>
        </div>

        <div className="admin-stats">
          <div>
            <Music2 />
            <strong>{songs.length}</strong>
            <span>Total Songs</span>
          </div>
          <div>
            <ListMusic />
            <strong>{new Set(songs.map(s => s.category)).size}</strong>
            <span>Categories</span>
          </div>
        </div>

        <section className="upload-card">
          <h2><Upload /> Upload New Song</h2>

          <form onSubmit={uploadSong}>
            <label>Song Name</label>
            <input
              required
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Enter song name"
            />

            <label>Singer / Artist</label>
            <input
              required
              value={form.artist}
              onChange={e => setForm({ ...form, artist: e.target.value })}
              placeholder="Enter singer name"
            />

            <label>Category</label>
            <select
              value={form.category}
              onChange={e => setForm({ ...form, category: e.target.value })}
            >
              {['Punjabi', 'Haryanvi', 'Rajasthani', 'DJ', 'Bollywood']
                .map(cat => <option key={cat}>{cat}</option>)}
            </select>

            <label>MP3 Audio File</label>
            <input
              required
              type="file"
              accept=".mp3,audio/mpeg"
              onChange={e => setAudio(e.target.files[0])}
            />

            <label>Cover Image (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={e => setCover(e.target.files[0])}
            />

            <button type="submit" disabled={uploading}>
              {uploading
                ? <><LoaderCircle className="spin" /> Uploading...</>
                : <><Upload size={18} /> Upload Song</>}
            </button>
          </form>

          {message && <p className="admin-message">{message}</p>}
        </section>

        <section className="song-list">
          <h2><ListMusic /> Uploaded Songs ({songs.length})</h2>

          {songs.map(song => (
            <div className="admin-song" key={song.id}>
              <div>
                <strong>{song.title}</strong>
                <p>{song.artist} • {song.category}</p>
              </div>
              <button onClick={() => deleteSong(song)} aria-label="Delete song">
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
