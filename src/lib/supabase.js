
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(
  supabaseUrl || 'https://YOUR_PROJECT.supabase.co',
  supabaseKey || 'YOUR_SUPABASE_ANON_KEY'
);
