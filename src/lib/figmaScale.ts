// Baseline tinggi desain berikutnya untuk useFigmaScale:
// - lebar berubah (rotasi/split/jendela ditarik) -> ukur ulang,
// - window membesar -> baseline ikut membesar,
// - window menyusut TANPA keyboard (resize height-only, mis.
//   jendela browser dipendekkan) -> baseline ikut menyusut,
//   kalau tidak layout tetap setinggi jendela lama dan elemen
//   bawah jatuh di luar layar,
// - window menyusut karena keyboard -> baseline dipertahankan,
//   background/layout tidak gepeng.
export function nextBaselineHeight(
  current: number,
  windowHeight: number,
  widthChanged: boolean,
  keyboardOpen: boolean
): number {
  if (current === 0 || widthChanged) return windowHeight;
  if (windowHeight > current) return windowHeight;
  if (windowHeight < current && !keyboardOpen) return windowHeight;
  return current;
}
