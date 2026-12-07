import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm';

const supabase = createClient(
  'https://opwyracdsvqhytyofdjz.supabase.co',
  'sb_publishable_YTQouXvKvlYPvxFQReANpQ_v6RqNTh0'
);

export async function login(email, password) {
  return await supabase.auth.signInWithPassword({
    email,
    password
  });
}

export async function logout() {
  return await supabase.auth.signOut();
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  return data.session;
}
