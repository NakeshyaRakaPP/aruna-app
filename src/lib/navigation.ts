import type { useRouter } from 'expo-router';

type Router = ReturnType<typeof useRouter>;

// Back yang aman: kalau stack kosong (deep link / refresh web /
// layar pertama), kembali ke layar tujuan yang masuk akal, bukan
// diam atau keluar app.
export function goBackOr(router: Router, fallback: string) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback as never);
  }
}

// Ke Login dengan stack bersih: layar tabs/settings yang masih
// ada di bawah tidak boleh bisa di-back sesudah logout (guard
// root akan memantulkannya, tapi stack-nya tetap kotor).
export function resetToLogin(router: Router) {
  // JANGAN dismissAll: di web stack root tidak punya handler
  // POP_TO_TOP, jadi dismissAll memunculkan banner merah
  // "The action 'POP_TO_TOP' was not handled by any navigator".
  // replace saja cukup: route aktif diganti Login dan guard root
  // memantulkan percobaan back ke layar terproteksi.
  router.replace('/login');
}
