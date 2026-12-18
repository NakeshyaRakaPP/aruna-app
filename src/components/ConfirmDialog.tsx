import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, TouchableOpacity, View } from 'react-native';
import {
  DialogQueue,
  type DialogRequest,
} from '@/lib/dialogQueue';
import { useTheme } from '@/lib/theme';
import { FONT } from './FigmaKit';

// Dialog konfirmasi in-app, pengganti Alert.alert.
// Alert.alert multi-tombol adalah no-op di react-native-web (tombol
// Logout/Delete tidak memunculkan apa pun di browser), jadi semua
// konfirmasi dan info memakai modal ini: tampil sama di web dan native,
// dengan palet dan font Figma Aruna.
//
// Pakai: const ok = await confirmAction({ title, message, confirmText, destructive });
//        await showInfo(title, message);
// ConfirmHost dipasang sekali di root layout.

const dialogQueue = new DialogQueue();

export function confirmAction(options: {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}): Promise<boolean> {
  return dialogQueue.request({
    title: options.title,
    message: options.message,
    confirmText: options.confirmText ?? 'Confirm',
    cancelText: options.cancelText ?? 'Cancel',
    destructive: options.destructive ?? false,
  });
}

export function showInfo(title: string, message: string): Promise<void> {
  return dialogQueue
    .request({
      title,
      message,
      confirmText: 'OK',
      cancelText: null,
      destructive: false,
    })
    .then(() => undefined);
}

export function ConfirmHost() {
  const { dark } = useTheme();
  const [current, setCurrent] = useState<DialogRequest | null>(null);
  // Antrian + dialog aktif disimpan di ref dan setState hanya
  // menerima nilai jadi: updater setState harus murni (React
  // boleh menjalankannya dua kali di StrictMode), jadi push ke
  // antrian tidak boleh terjadi di dalam updater.
  const currentRef = React.useRef<DialogRequest | null>(null);
  const pending = React.useRef<DialogRequest[]>([]);
  // Request yang sudah ditutup: tap ganda / backdrop + tombol dalam
  // frame yang sama tidak boleh me-resolve dua kali atau menutup
  // dialog berikutnya yang baru naik dari antrean.
  const closed = React.useRef(new WeakSet<DialogRequest>());

  useEffect(() => {
    dialogQueue.setListener((req) => {
      if (currentRef.current) {
        pending.current.push(req);
        return;
      }
      currentRef.current = req;
      setCurrent(req);
    });
    return () => {
      // Host lepas: queue menjawab cancel untuk dialog yang
      // terbuka/antre; ref lokal juga dibersihkan supaya effect
      // yang jalan lagi (StrictMode/remount) tidak antre di
      // belakang dialog hantu yang sudah dijawab.
      dialogQueue.setListener(null);
      currentRef.current = null;
      pending.current = [];
      setCurrent(null);
    };
  }, []);

  const close = (ok: boolean) => {
    const req = currentRef.current;
    if (!req || closed.current.has(req)) return;
    closed.current.add(req);
    const next = pending.current.shift() ?? null;
    currentRef.current = next;
    setCurrent(next);
    req.resolve(ok);
  };

  if (!current) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => close(false)}
    >
      <Pressable
        onPress={() => close(false)}
        style={{
          flex: 1,
          backgroundColor: 'rgba(3, 8, 28, 0.66)',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 28,
        }}
      >
        <Pressable
          onPress={() => {}}
          style={{
            width: '100%',
            maxWidth: 340,
            borderRadius: 28,
            backgroundColor: dark ? '#12275C' : '#FFFFFF',
            borderWidth: 1,
            borderColor: dark ? 'rgba(255,255,255,0.22)' : 'rgba(20,33,61,0.12)',
            paddingHorizontal: 24,
            paddingTop: 26,
            paddingBottom: 22,
            shadowColor: '#000',
            shadowOpacity: 0.45,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
            elevation: 12,
          }}
        >
          <Text
            style={{
              fontFamily: FONT.adlam,
              fontSize: 21,
              color: dark ? '#FFFFFF' : '#14213D',
              textAlign: 'center',
            }}
          >
            {current.title}
          </Text>
          <Text
            style={{
              fontFamily: FONT.acme,
              fontSize: 15,
              lineHeight: 21,
              color: dark ? '#C9D8F5' : '#4A5A73',
              textAlign: 'center',
              marginTop: 10,
            }}
          >
            {current.message}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              gap: 12,
              marginTop: 24,
            }}
          >
            {current.cancelText ? (
              <TouchableOpacity
                onPress={() => close(false)}
                activeOpacity={0.85}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: 24,
                  borderWidth: 1.5,
                  borderColor: dark ? 'rgba(255,255,255,0.45)' : 'rgba(20,33,61,0.35)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.acme,
                    fontSize: 16,
                    color: dark ? '#FFFFFF' : '#14213D',
                  }}
                >
                  {current.cancelText}
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => close(true)}
              activeOpacity={0.85}
              style={{
                flex: 1,
                height: 48,
                borderRadius: 24,
                backgroundColor: current.destructive ? '#E5484D' : '#00B8C9',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.acme,
                  fontSize: 16,
                  color: '#FFFFFF',
                }}
              >
                {current.confirmText}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
