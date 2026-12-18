import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL as string;
const supabasePublishableKey = process.env
  .EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string;

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Token di URL (web maupun deep link native) ditukar MANUAL
    // di root layout. detectSessionInUrl dimatikan supaya token
    // yang sama tidak dikonsumsi dua kali (supabase-js + manual)
    // dan link kedaluwarsa (error= di URL) bisa dilaporkan.
    detectSessionInUrl: false,
  },
});

// Supabase auto refresh hanya jalan saat app aktif di foreground
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
