// Antrian dialog konfirmasi/info (tanpa React/RN supaya bisa
// diuji). Dialog identik yang masih menunggu/terbuka tidak
// diantrekan dua kali: tap ganda tombol Delete/Logout
// menghasilkan SATU dialog dan kedua pemanggil menerima jawaban
// yang sama, bukan dialog destruktif kedua yang muncul sesudah
// navigasi. Sesudah dialog ditutup, permintaan identik
// berikutnya adalah dialog baru seperti biasa.

export type DialogRequest = {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string | null; // null = info satu tombol
  destructive: boolean;
  resolve: (ok: boolean) => void;
};

export type DialogOptions = Omit<DialogRequest, 'resolve'>;

export function dialogKey(options: DialogOptions): string {
  return [
    options.title,
    options.message,
    options.confirmText,
    options.cancelText ?? '',
    options.destructive ? '1' : '0',
  ].join('\u0000');
}

export class DialogQueue {
  private listener: ((req: DialogRequest) => void) | null = null;
  private queued: DialogRequest[] = [];
  private inFlight = new Map<string, Promise<boolean>>();
  // Semua request yang belum dijawab, termasuk yang sudah
  // diserahkan ke host: host yang unmount tidak boleh
  // meninggalkan promise menggantung yang meracuni dedupe
  // permintaan identik berikutnya selamanya.
  private open = new Set<DialogRequest>();

  setListener(listener: ((req: DialogRequest) => void) | null): void {
    this.listener = listener;
    if (listener) {
      const pending = this.queued.splice(0);
      pending.forEach(listener);
    } else {
      // Host lepas (unmount): dialog yang sedang terbuka/antre
      // dijawab cancel (false) — pilihan aman untuk konfirmasi
      // destruktif — dan dedupe dibersihkan, jadi host yang
      // mount lagi bisa menampilkan permintaan identik baru.
      const abandoned = [...this.open];
      this.open.clear();
      this.queued = [];
      this.inFlight.clear();
      abandoned.forEach((req) => req.resolve(false));
    }
  }

  request(options: DialogOptions): Promise<boolean> {
    const key = dialogKey(options);
    const existing = this.inFlight.get(key);
    if (existing) return existing;
    const promise = new Promise<boolean>((resolve) => {
      const req: DialogRequest = {
        ...options,
        resolve: (ok) => {
          this.inFlight.delete(key);
          this.open.delete(req);
          resolve(ok);
        },
      };
      this.open.add(req);
      if (this.listener) this.listener(req);
      else this.queued.push(req);
    });
    this.inFlight.set(key, promise);
    return promise;
  }
}
