export type FormSurface = "modal" | "drawer" | "page";

/** Bentuk form menurut spec: sampai 5 field pop-up, 6–12 panel samping, lebih atau ada baris item halaman penuh. */
export function formSurface(fieldCount: number, hasLineItems: boolean): FormSurface {
  if (hasLineItems || fieldCount > 12) return "page";
  return fieldCount <= 5 ? "modal" : "drawer";
}

export interface ListState {
  search: string;
  sort: string | null;
  dir: "asc" | "desc";
  page: number;
  filters: Record<string, string>;
}

const FILTER_PREFIX = "f.";

/** Baca cari, urutan, halaman, dan filter dari alamat. Nilai rusak jatuh ke bawaan. */
export function readListState(q: URLSearchParams): ListState {
  const page = Number.parseInt(q.get("page") ?? "", 10);
  const filters: Record<string, string> = {};
  for (const [key, value] of q) {
    if (key.startsWith(FILTER_PREFIX) && key.length > FILTER_PREFIX.length && value) {
      filters[key.slice(FILTER_PREFIX.length)] = value;
    }
  }
  return {
    search: q.get("q") ?? "",
    sort: q.get("sort") || null,
    dir: q.get("dir") === "desc" ? "desc" : "asc",
    page: Number.isFinite(page) && page >= 1 ? page : 1,
    filters,
  };
}

/** Query string (tanpa "?") untuk keadaan daftar; nilai bawaan tidak ditulis. */
export function writeListState(state: ListState): string {
  const q = new URLSearchParams();
  if (state.search) q.set("q", state.search);
  if (state.sort) {
    q.set("sort", state.sort);
    if (state.dir === "desc") q.set("dir", "desc");
  }
  if (state.page > 1) q.set("page", String(state.page));
  for (const [key, value] of Object.entries(state.filters)) {
    if (value) q.set(FILTER_PREFIX + key, value);
  }
  return q.toString();
}
