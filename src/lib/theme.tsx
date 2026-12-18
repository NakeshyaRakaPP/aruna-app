import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { darkColors, lightColors, type ThemeColors } from '@/constants/colors';

interface ThemeContextValue {
  colors: ThemeColors;
  dark: boolean;
  setDark: (value: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: darkColors,
  dark: true,
  setDark: () => {},
});

const STORAGE_KEY = 'aruna-theme-dark';

// Web: AsyncStorage tersimpan di localStorage dengan kunci yang
// sama, jadi tema tersimpan bisa dibaca sinkron sebelum render
// pertama (tidak ada kedip gelap -> terang). Native tidak bisa
// sinkron: render ditahan sampai bacaan selesai (splash native
// menutupi jeda singkat ini), juga tanpa kedip.
function readStoredDarkSync(): boolean | null {
  if (Platform.OS !== 'web') return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === null ? null : value === '1';
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDarkState] = useState<boolean>(
    () => readStoredDarkSync() ?? true
  );
  const [ready, setReady] = useState<boolean>(
    () => Platform.OS === 'web'
  );

  // Toggle manual user menang atas bacaan storage yang telat:
  // di web UI sudah tampil sebelum getItem selesai, jadi hasil
  // bacaan lama tidak boleh menimpa pilihan yang baru dibuat.
  const userSetRef = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (active && !userSetRef.current && value !== null)
          setDarkState(value === '1');
      })
      .catch(() => {
        // Storage gagal dibaca: pakai tema bawaan, app tetap jalan.
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setDark = (value: boolean) => {
    userSetRef.current = true;
    setDarkState(value);
    AsyncStorage.setItem(STORAGE_KEY, value ? '1' : '0').catch(() => {
      // Gagal menyimpan hanya berarti tema tidak diingat sesi
      // berikutnya; tema sesi ini sudah berubah.
    });
  };

  if (!ready) return null;

  return (
    <ThemeContext.Provider
      value={{ colors: dark ? darkColors : lightColors, dark, setDark }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
