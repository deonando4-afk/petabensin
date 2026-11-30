import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowRight,
  BadgeCheck,
  Bike,
  Check,
  ChevronDown,
  Clock3,
  Fuel,
  LocateFixed,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  X,
} from "lucide-react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
const BALUN_IJUK = [-2.0563186, 106.0934117];
const markerIcon = L.divIcon({
  className: "fuel-marker",
  html: '<span class="marker-pin"><span>⛽</span></span>',
  iconSize: [42, 48],
  iconAnchor: [21, 43],
});
const userIcon = L.divIcon({
  className: "user-marker",
  html: '<span class="user-dot"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

async function api(path, { token, ...options } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Permintaan gagal. Coba lagi.");
  return data;
}

function MapFocus({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.flyTo(point, 15, { duration: 0.7 });
  }, [map, point]);
  return null;
}

function Toast({ message, type = "info", onClose }) {
  if (!message) return null;
  return (
    <div className={`toast toast-${type}`} role="status">
      <span>{message}</span>
      <button className="icon-button toast-close" aria-label="Tutup notifikasi" onClick={onClose}><X size={16} /></button>
    </div>
  );
}

function AuthDialog({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState("driver");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api(`/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        body: JSON.stringify(mode === "login" ? { email: form.email, password: form.password } : { ...form, role }),
      });
      onAuthenticated(result);
      onClose();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="icon-button dialog-close" onClick={onClose} aria-label="Tutup"><X size={19} /></button>
        <div className="brand-mark small"><Fuel size={19} /></div>
        <p className="eyebrow">Selamat datang di perjalanan</p>
        <h2 id="auth-title">{mode === "login" ? "Masuk ke akunmu" : "Buat akun baru"}</h2>
        <p className="muted">Bantu pengendara lain menemukan bensin dengan informasi yang lebih akurat.</p>
        <form className="stack-form" onSubmit={submit}>
          {mode === "register" && <>
            <label>Nama<input required maxLength="120" value={form.name} onChange={update("name")} placeholder="Nama kamu" /></label>
            <label>Jenis akun<select value={role} onChange={(event) => setRole(event.target.value)}><option value="driver">Pengendara</option><option value="merchant">Pemilik toko</option></select></label>
            <label>Nomor telepon <span className="optional">(opsional)</span><input maxLength="30" value={form.phone} onChange={update("phone")} placeholder="08xx xxxx xxxx" /></label>
          </>}
          <label>Email<input required type="email" autoComplete="email" value={form.email} onChange={update("email")} placeholder="nama@email.com" /></label>
          <label>Kata sandi<input required type="password" minLength="8" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={update("password")} placeholder="Minimal 8 karakter" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary full-width" type="submit" disabled={busy}>{busy ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar"}<ArrowRight size={17} /></button>
        </form>
        <p className="switch-auth">{mode === "login" ? "Belum punya akun?" : "Sudah punya akun?"} <button className="text-button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>{mode === "login" ? "Daftar" : "Masuk"}</button></p>
      </section>
    </div>
  );
}

function MerchantDialog({ token, onClose, onCreated, notify }) {
  const [managed, setManaged] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", address: "", district: "Merawang", latitude: BALUN_IJUK[0], longitude: BALUN_IJUK[1], openTime: "06:00", closeTime: "22:00" });
  const [shopForm, setShopForm] = useState(null);
  const [fuel, setFuel] = useState({ fuelType: "Pertalite", price: "", inStock: true });

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api("/merchant/managed", { token });
      setManaged(result.items);
      if (!selectedId && result.items.length) setSelectedId(String(result.items[0].id));
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify, selectedId, token]);

  useEffect(() => { refresh(); }, [refresh]);
  const selected = managed.find((merchant) => String(merchant.id) === selectedId);
  useEffect(() => {
    if (!selected) return;
    setShopForm({
      name: selected.name,
      address: selected.address,
      district: selected.kecamatan,
      latitude: selected.latitude,
      longitude: selected.longitude,
      openTime: String(selected.open_time).slice(0, 5),
      closeTime: String(selected.close_time).slice(0, 5),
    });
  }, [selected]);
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const updateShop = (key) => (event) => setShopForm((current) => ({ ...current, [key]: event.target.value }));

  async function createShop(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/merchants", { token, method: "POST", body: JSON.stringify({ ...form, latitude: Number(form.latitude), longitude: Number(form.longitude) }) });
      notify("Toko berhasil didaftarkan dan menunggu verifikasi.", "success");
      await refresh();
      onCreated();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function saveFuel(event) {
    event.preventDefault();
    if (!selectedId) return;
    setBusy(true);
    try {
      await api(`/merchant/merchants/${selectedId}/fuel-listings`, { token, method: "POST", body: JSON.stringify({ ...fuel, price: Number(fuel.price) }) });
      notify("Info harga dan stok BBM diperbarui.", "success");
      onCreated();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function saveShop(event) {
    event.preventDefault();
    if (!selected || !shopForm) return;
    setBusy(true);
    try {
      await api(`/merchant/merchants/${selected.id}`, {
        token,
        method: "PUT",
        body: JSON.stringify({
          ...shopForm,
          latitude: Number(shopForm.latitude),
          longitude: Number(shopForm.longitude),
        }),
      });
      notify("Informasi toko berhasil diperbarui.", "success");
      await refresh();
      onCreated();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog merchant-dialog" role="dialog" aria-modal="true" aria-labelledby="merchant-title">
        <button className="icon-button dialog-close" onClick={onClose} aria-label="Tutup"><X size={19} /></button>
        <p className="eyebrow">Ruang pemilik</p>
        <h2 id="merchant-title">Kelola toko</h2>
        <p className="muted">Perbarui stok dan harga agar pengendara mendapat informasi terbaru.</p>
        {loading ? <div className="loading-inline">Memuat toko...</div> : managed.length > 0 ? <>
          <label className="form-label">Toko yang dikelola<select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{managed.map((merchant) => <option key={merchant.id} value={merchant.id}>{merchant.name}</option>)}</select></label>
          {selected && <div className="merchant-status"><ShieldCheck size={17} /> Status: {selected.verified_status === "verified" ? "Terverifikasi" : "Menunggu verifikasi"}</div>}
          {selected && shopForm && <form className="stack-form compact-form" onSubmit={saveShop}>
            <h3>Informasi lokasi</h3>
            <label>Nama toko<input required maxLength="160" value={shopForm.name} onChange={updateShop("name")} /></label>
            <label>Alamat lengkap<input required maxLength="255" value={shopForm.address} onChange={updateShop("address")} /></label>
            <label>Kecamatan<input required maxLength="100" value={shopForm.district} onChange={updateShop("district")} /></label>
            <div className="two-fields"><label>Latitude<input required type="number" step="any" value={shopForm.latitude} onChange={updateShop("latitude")} /></label><label>Longitude<input required type="number" step="any" value={shopForm.longitude} onChange={updateShop("longitude")} /></label></div>
            <div className="two-fields"><label>Buka<input required type="time" value={shopForm.openTime} onChange={updateShop("openTime")} /></label><label>Tutup<input required type="time" value={shopForm.closeTime} onChange={updateShop("closeTime")} /></label></div>
            <button className="button button-outline full-width" disabled={busy}>{busy ? "Menyimpan..." : "Simpan detail toko"}<Check size={15} /></button>
          </form>}
          <form className="stack-form compact-form" onSubmit={saveFuel}>
            <h3>Tambah atau perbarui BBM</h3>
            <label>Jenis BBM<select value={fuel.fuelType} onChange={(event) => setFuel((current) => ({ ...current, fuelType: event.target.value }))}><option>Pertalite</option><option>Pertamax</option><option>Solar</option></select></label>
            <label>Harga per liter<input required type="number" min="0" step="500" value={fuel.price} onChange={(event) => setFuel((current) => ({ ...current, price: event.target.value }))} placeholder="Contoh: 12000" /></label>
            <label className="check-row"><input type="checkbox" checked={fuel.inStock} onChange={(event) => setFuel((current) => ({ ...current, inStock: event.target.checked }))} /> Stok tersedia</label>
            <button className="button button-primary full-width" disabled={busy || !fuel.price}>{busy ? "Menyimpan..." : "Simpan informasi BBM"}<Check size={16} /></button>
          </form>
        </> : <form className="stack-form compact-form" onSubmit={createShop}>
          <h3>Daftarkan lokasi baru</h3>
          <label>Nama toko<input required maxLength="160" value={form.name} onChange={update("name")} placeholder="Nama Pertamini / toko" /></label>
          <label>Alamat lengkap<input required maxLength="255" value={form.address} onChange={update("address")} placeholder="Alamat di Balun Ijuk" /></label>
          <label>Kecamatan<input required maxLength="100" value={form.district} onChange={update("district")} /></label>
          <div className="two-fields"><label>Latitude<input required type="number" step="any" value={form.latitude} onChange={update("latitude")} /></label><label>Longitude<input required type="number" step="any" value={form.longitude} onChange={update("longitude")} /></label></div>
          <div className="two-fields"><label>Buka<input required type="time" value={form.openTime} onChange={update("openTime")} /></label><label>Tutup<input required type="time" value={form.closeTime} onChange={update("closeTime")} /></label></div>
          <button className="button button-primary full-width" disabled={busy}>{busy ? "Menyimpan..." : "Daftarkan toko"}<ArrowRight size={16} /></button>
        </form>}
      </section>
    </div>
  );
}

function AdminDialog({ token, onClose, notify }) {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeClaim, setActiveClaim] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api("/admin/claims", { token });
      setClaims(result.items);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify, token]);

  useEffect(() => { refresh(); }, [refresh]);

  async function reviewClaim(claim, status) {
    if (status === "approved" && !window.confirm(`Setujui klaim ${claim.claimant_name} dan pindahkan pengelolaan "${claim.merchant_name}" ke akun tersebut?`)) return;
    setActiveClaim(claim.id);
    try {
      const result = await api(`/admin/claims/${claim.id}`, { token, method: "PATCH", body: JSON.stringify({ status }) });
      notify(result.message, "success");
      await refresh();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setActiveClaim(null);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog admin-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-title">
        <button className="icon-button dialog-close" onClick={onClose} aria-label="Tutup"><X size={19} /></button>
        <p className="eyebrow">Ruang admin</p>
        <h2 id="admin-title">Tinjau klaim toko</h2>
        <p className="muted">Pastikan identitas pemilik sebelum mengalihkan pengelolaan lokasi.</p>
        {loading ? <div className="loading-inline">Memuat klaim...</div> : claims.length ? <div className="claim-list">{claims.map((claim) => <article className="claim-card" key={claim.id}>
          <div className="claim-heading"><strong>{claim.merchant_name}</strong><span>{claim.claimant_name}</span></div>
          <p>{claim.merchant_address}</p>
          <div className="claim-contact">{claim.claimant_email}{claim.phone ? ` · ${claim.phone}` : ""}</div>
          {claim.business_note && <p className="claim-note">“{claim.business_note}”</p>}
          <div className="claim-actions"><button className="button button-outline" disabled={activeClaim === claim.id} onClick={() => reviewClaim(claim, "rejected")}>Tolak</button><button className="button button-primary" disabled={activeClaim === claim.id} onClick={() => reviewClaim(claim, "approved")}>{activeClaim === claim.id ? "Memproses..." : "Setujui klaim"}<Check size={14} /></button></div>
        </article>)}</div> : <div className="admin-empty"><span className="empty-illustration"><ShieldCheck size={25} /></span><strong>Belum ada klaim yang menunggu</strong><p>Klaim baru dari pemilik toko akan muncul di sini.</p></div>}
      </section>
    </div>
  );
}

function MerchantCard({ merchant, active, onClick, onDirections }) {
  const available = merchant.fuelListings.filter((item) => item.inStock).length;
  const lowestPrice = merchant.fuelListings.length
    ? Math.min(...merchant.fuelListings.map((item) => Number(item.price)))
    : null;
  return (
    <button className={`merchant-card ${active ? "merchant-card-active" : ""}`} onClick={onClick}>
      <div className="merchant-card-top">
        <div className="merchant-avatar"><Store size={18} /></div>
        <div className="merchant-title"><div className="merchant-name-line"><h3>{merchant.name}</h3>{merchant.verifiedStatus === "verified" && <BadgeCheck size={15} className="verified-icon" aria-label="Terverifikasi" />}</div><p>{merchant.district || "Balun Ijuk"}</p></div>
        <span className="distance-chip">{merchant.distanceKm == null ? "—" : `${merchant.distanceKm.toFixed(1)} km`}</span>
      </div>
      <p className="merchant-address"><MapPin size={14} />{merchant.address}</p>
      <div className="merchant-meta">
        <span className={available ? "stock-positive" : "stock-unknown"}><span className="stock-dot" />{available ? `${available} BBM tersedia` : merchant.fuelListings.length ? "Stok habis" : "Info BBM belum ada"}</span>
        <span><Star size={13} className="star-icon" />{merchant.reviewCount ? merchant.averageRating.toFixed(1) : "Baru"} <span className="review-count">({merchant.reviewCount})</span></span>
      </div>
      <div className="merchant-card-bottom">
        <span className="price-label">{lowestPrice !== null ? `Mulai Rp${lowestPrice.toLocaleString("id-ID")}` : "Harga belum tersedia"}</span>
        <span className="open-hours"><Clock3 size={13} />{String(merchant.openTime || "").slice(0, 5)}–{String(merchant.closeTime || "").slice(0, 5)}</span>
      </div>
      {onDirections && <span className="card-directions" onClick={(event) => { event.stopPropagation(); onDirections(); }}>Rute <Navigation size={13} /></span>}
    </button>
  );
}

function DetailDialog({ merchant, reviews, loading, token, user, onClose, onAuth, notify, refresh }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reportType, setReportType] = useState("Stok Habis");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState("review");
  const [claiming, setClaiming] = useState(false);

  async function submitReview(event) {
    event.preventDefault();
    if (!user) return onAuth();
    setBusy(true);
    try {
      await api(`/merchants/${merchant.id}/reviews`, { token, method: "POST", body: JSON.stringify({ rating, comment }) });
      notify("Ulasan berhasil dikirim. Terima kasih!", "success");
      setComment("");
      refresh();
    } catch (error) { notify(error.message, "error"); } finally { setBusy(false); }
  }
  async function submitReport(event) {
    event.preventDefault();
    if (!user) return onAuth();
    setBusy(true);
    try {
      await api(`/merchants/${merchant.id}/reports`, { token, method: "POST", body: JSON.stringify({ reportType, notes }) });
      notify("Laporan terkirim. Terima kasih sudah berbagi info.", "success");
      setNotes("");
    } catch (error) { notify(error.message, "error"); } finally { setBusy(false); }
  }
  async function claim() {
    if (!user) return onAuth();
    setClaiming(true);
    try {
      await api(`/merchants/${merchant.id}/claim`, { token, method: "POST", body: JSON.stringify({}) });
      notify("Klaim lokasi dikirim untuk diperiksa.", "success");
    } catch (error) { notify(error.message, "error"); } finally { setClaiming(false); }
  }

  return (
    <div className="modal-backdrop detail-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog detail-dialog" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <button className="icon-button dialog-close" onClick={onClose} aria-label="Tutup"><X size={19} /></button>
        <div className="detail-heading">
          <div className="merchant-avatar large"><Store size={21} /></div>
          <div><p className="eyebrow">Info lokasi</p><h2 id="detail-title">{merchant.name}</h2><p className="muted">{merchant.address}</p></div>
        </div>
        <div className="detail-highlights">
          <span><Clock3 size={16} />{String(merchant.openTime || "").slice(0, 5)}–{String(merchant.closeTime || "").slice(0, 5)}</span>
          <span><Star size={15} className="star-icon" />{merchant.reviewCount ? `${merchant.averageRating.toFixed(1)} · ${merchant.reviewCount} ulasan` : "Belum ada ulasan"}</span>
          <span><ShieldCheck size={15} />{merchant.verifiedStatus === "verified" ? "Terverifikasi" : "Belum diverifikasi"}</span>
        </div>
        <div className="fuel-list">
          <h3><Fuel size={17} /> Jenis bensin & stok</h3>
          {merchant.fuelListings.length ? merchant.fuelListings.map((item) => <div className="fuel-row" key={item.id}><span>{item.fuelType}</span><strong>Rp{Number(item.price).toLocaleString("id-ID")}<small>/L</small></strong><span className={item.inStock ? "availability available" : "availability unavailable"}>{item.inStock ? "Tersedia" : "Habis"}</span></div>) : <p className="empty-note">Belum ada informasi BBM. Bantu pengendara lain dengan melaporkan kondisi terbaru.</p>}
          <a className="directions-link" href={`https://www.openstreetmap.org/directions?to=${merchant.latitude}%2C${merchant.longitude}`} target="_blank" rel="noreferrer"><Navigation size={15} /> Buka petunjuk arah</a>
        </div>
        {user?.role === "merchant" && !merchant.isClaimed && <button className="button button-outline full-width claim-button" onClick={claim} disabled={claiming}>{claiming ? "Mengirim klaim..." : "Klaim lokasi usaha ini"}<Store size={16} /></button>}
        <div className="detail-reviews">
          <div className="section-title-row"><h3><MessageCircle size={17} /> Ulasan pengendara</h3><span>{reviews.length}</span></div>
          {loading ? <p className="muted">Memuat ulasan...</p> : reviews.length ? reviews.map((review) => <article className="review-item" key={review.id}><div className="review-top"><strong>{review.reviewerName}</strong><span><Star size={13} className="star-icon" />{review.rating}</span></div><p>{review.comment || "Pengendara memberi rating."}</p><time>{new Date(review.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</time></article>) : <p className="empty-note">Belum ada ulasan. Jadilah pengendara pertama yang berbagi pengalaman.</p>}
        </div>
        <div className="contribute-tabs"><button className={panel === "review" ? "tab-active" : ""} onClick={() => setPanel("review")}>Tulis ulasan</button><button className={panel === "report" ? "tab-active" : ""} onClick={() => setPanel("report")}>Laporkan info</button></div>
        {panel === "review" ? <form className="stack-form contribute-form" onSubmit={submitReview}>
          <label>Rating kamu</label><div className="rating-picker" role="group" aria-label="Pilih rating">{[1, 2, 3, 4, 5].map((value) => <button type="button" className={value <= rating ? "rating-active" : ""} key={value} onClick={() => setRating(value)} aria-label={`${value} bintang`}><Star size={22} fill={value <= rating ? "currentColor" : "none"} /></button>)}</div>
          <label className="sr-only" htmlFor="review-comment">Ceritakan pengalaman</label><textarea id="review-comment" maxLength="2000" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Ceritakan pengalamanmu di sini..." />
          <button className="button button-primary full-width" disabled={busy}>{user ? (busy ? "Mengirim..." : "Kirim ulasan") : "Masuk untuk memberi ulasan"}<ArrowRight size={16} /></button>
        </form> : <form className="stack-form contribute-form" onSubmit={submitReport}>
          <label>Jenis laporan<select value={reportType} onChange={(event) => setReportType(event.target.value)}><option>Stok Habis</option><option>Harga Beda</option><option>Tutup</option><option>Lokasi Salah</option></select></label>
          <label className="sr-only" htmlFor="report-notes">Catatan laporan</label><textarea id="report-notes" maxLength="255" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Catatan tambahan (opsional)" />
          <button className="button button-primary full-width" disabled={busy}>{user ? (busy ? "Mengirim..." : "Kirim laporan") : "Masuk untuk melaporkan"}<ArrowRight size={16} /></button>
        </form>}
      </section>
    </div>
  );
}

export default function App() {
  const [merchants, setMerchants] = useState([]);
  const [selected, setSelected] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [query, setQuery] = useState("Balun Ijuk");
  const [searchText, setSearchText] = useState("Balun Ijuk");
  const [fuelType, setFuelType] = useState("");
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState("area");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [priceDraft, setPriceDraft] = useState({ minimum: "", maximum: "" });
  const [verifiedDraft, setVerifiedDraft] = useState(false);
  const [position, setPosition] = useState(null);
  const [center, setCenter] = useState(BALUN_IJUK);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [merchantOpen, setMerchantOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [toast, setToast] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const notify = useCallback((message, type = "info") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  const fetchMerchants = useCallback(async () => {
    setLoading(true);
    setProblem("");
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (fuelType) params.set("fuelType", fuelType);
    if (inStock) params.set("inStock", "true");
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (verifiedOnly) params.set("verified", "true");
    if (position) {
      params.set("lat", String(position[0]));
      params.set("lng", String(position[1]));
    }
    if (sort === "nearest" && position) params.set("sort", "nearest");
    else if (sort === "rating" || sort === "price") params.set("sort", sort);
    try {
      const result = await api(`/merchants?${params}`);
      setMerchants(result.items);
      if (selected) {
        const fresh = result.items.find((merchant) => merchant.id === selected.id);
        if (fresh) setSelected(fresh);
      }
    } catch (error) {
      setProblem(error.message);
    } finally {
      setLoading(false);
    }
  }, [fuelType, inStock, maxPrice, minPrice, position, query, selected?.id, sort, verifiedOnly]);

  useEffect(() => { fetchMerchants(); }, [query, fuelType, inStock, position, sort]);

  const fetchDetail = useCallback(async (merchant) => {
    setSelected(merchant);
    setCenter([merchant.latitude, merchant.longitude]);
    setDetailLoading(true);
    try {
      const result = await api(`/merchants/${merchant.id}`);
      setSelected((current) => current?.id === merchant.id ? result.item : current);
      setReviews(result.reviews);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setDetailLoading(false);
    }
  }, [notify]);

  const findNearest = () => {
    if (!navigator.geolocation) {
      notify("Browser ini tidak mendukung fitur lokasi.", "error");
      return;
    }
    notify("Meminta izin lokasi dari perangkat...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nextPosition = [coords.latitude, coords.longitude];
        setPosition(nextPosition);
        setCenter(nextPosition);
        setSort("nearest");
        notify("Lokasi ditemukan. Mengurutkan Pertamini terdekat.", "success");
      },
      (error) => {
        const messages = {
          1: "Izin lokasi ditolak. Aktifkan izin lokasi untuk mencari yang terdekat.",
          2: "Lokasi belum tersedia. Coba lagi di area dengan sinyal GPS.",
          3: "Pencarian lokasi terlalu lama. Silakan coba kembali.",
        };
        notify(messages[error.code] || "Lokasi tidak dapat diakses.", "error");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setQuery(searchText);
  };
  const applyAdvancedFilters = (event) => {
    event.preventDefault();
    const minimum = priceDraft.minimum.trim();
    const maximum = priceDraft.maximum.trim();
    if ((minimum && (!Number.isFinite(Number(minimum)) || Number(minimum) < 0)) ||
        (maximum && (!Number.isFinite(Number(maximum)) || Number(maximum) < 0)) ||
        (minimum && maximum && Number(minimum) > Number(maximum))) {
      notify("Rentang harga tidak valid.", "error");
      return;
    }
    setMinPrice(minimum);
    setMaxPrice(maximum);
    setVerifiedOnly(verifiedDraft);
    setFiltersOpen(false);
  };
  const routeTo = (merchant) => window.open(`https://www.openstreetmap.org/directions?to=${merchant.latitude}%2C${merchant.longitude}`, "_blank", "noopener,noreferrer");
  const nearest = useMemo(
    () => merchants.reduce((closest, merchant) =>
      merchant.distanceKm !== null && (!closest || merchant.distanceKm < closest.distanceKm) ? merchant : closest,
    null),
    [merchants],
  );
  const resetFilters = () => {
    setFuelType("");
    setInStock(false);
    setSort(position ? "nearest" : "area");
    setMinPrice("");
    setMaxPrice("");
    setPriceDraft({ minimum: "", maximum: "" });
    setVerifiedOnly(false);
    setVerifiedDraft(false);
    setSearchText("");
    setQuery("");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#" aria-label="PertaminiFinder Beranda"><span className="brand-mark"><Fuel size={20} /></span><span>Pertamini<span className="wordmark-accent">Finder</span><small>BALUN IJUK · BANGKA</small></span></a>
        <nav className="desktop-nav"><a className="nav-active" href="#cari">Cari bensin</a><a href="#cara-kerja">Cara kerja</a></nav>
        <div className="top-actions">
          {session?.user?.isAdmin && <button className="button button-outline admin-button" onClick={() => setAdminOpen(true)}><ShieldCheck size={16} />Tinjau klaim</button>}
          {session?.user?.role === "merchant" && <button className="button button-outline merchant-manage" onClick={() => setMerchantOpen(true)}><Store size={16} />Kelola toko</button>}
          {session ? <button className="user-pill" onClick={() => { setSession(null); notify("Kamu sudah keluar dari akun.", "success"); }} title="Keluar"><span className="user-avatar">{session.user.name?.[0]?.toUpperCase() || "P"}</span><span>{session.user.name}</span><ChevronDown size={14} /></button> : <button className="button button-outline login-button" onClick={() => setAuthOpen(true)}>Masuk <ArrowRight size={15} /></button>}
          <button className="mobile-menu icon-button" aria-label="Buka menu"><Menu size={21} /></button>
        </div>
      </header>

      <main>
        <section className="hero-section" id="cari">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" />TEMAN JALAN DI BANGKA</span>
            <h1>Perjalanan lancar,<br /><span>nggak takut kehabisan.</span></h1>
            <p>Temukan Pertamini terdekat di Balun Ijuk. Cek stok, harga, dan jam buka sebelum lanjut jalan.</p>
            <div className="hero-actions"><button className="button button-primary nearest-button" onClick={findNearest}><LocateFixed size={18} />Cari yang paling dekat <ArrowRight size={16} /></button><span className="privacy-note"><ShieldCheck size={14} />Lokasimu hanya dipakai untuk pencarian</span></div>
          </div>
          <div className="road-art" aria-hidden="true">
            <div className="sun-disc" /><div className="hill hill-back" /><div className="hill hill-front" />
            <div className="road-ribbon"><span /><span /><span /></div>
            <div className="art-sign"><Fuel size={20} /><span>PERTAMINI<br /><small>→ 500 m</small></span></div>
            <div className="art-bike"><Bike size={43} /><span className="bike-shadow" /></div>
            <span className="art-sparkle sparkle-one">✦</span><span className="art-sparkle sparkle-two">✦</span>
          </div>
        </section>

        <section className="finder-section" aria-label="Daftar lokasi Pertamini">
          <div className="finder-heading">
            <div><p className="eyebrow">PETA & DAFTAR LOKASI</p><h2>Isi bensin, lanjut lagi.</h2><p className="muted">Temukan penjual sekitar dan cek info terbaru dari pengendara.</p></div>
            <button className={`button button-location ${position ? "location-set" : ""}`} onClick={findNearest}><LocateFixed size={16} />{position ? "Lokasimu aktif" : "Gunakan lokasi saya"}</button>
          </div>
          <div className="search-toolbar">
            <form className="search-box" onSubmit={submitSearch}><Search size={18} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} aria-label="Cari toko atau area" placeholder="Cari nama toko atau area..." /><button type="submit">Cari</button></form>
            <div className="toolbar-filters">
              <label className="select-wrap"><Fuel size={15} /><select aria-label="Filter jenis bensin" value={fuelType} onChange={(event) => setFuelType(event.target.value)}><option value="">Semua bensin</option><option>Pertalite</option><option>Pertamax</option><option>Solar</option></select><ChevronDown size={14} /></label>
              <button className={`filter-chip ${inStock ? "filter-chip-active" : ""}`} onClick={() => setInStock(!inStock)}><span className="stock-dot" />Stok tersedia</button>
              <label className="select-wrap sort-select"><ArrowDownUp size={15} /><select aria-label="Urutkan lokasi" value={sort} onChange={(event) => event.target.value === "nearest" && !position ? findNearest() : setSort(event.target.value)}><option value="area">Area Balun Ijuk</option><option value="nearest">Terdekat</option><option value="rating">Rating tertinggi</option><option value="price">Harga terendah</option></select><ChevronDown size={14} /></label>
              <button className="icon-button mobile-filter" onClick={() => setFiltersOpen(!filtersOpen)} aria-label="Tampilkan filter"><SlidersHorizontal size={18} /></button>
            </div>
          </div>
          <div className="results-caption"><span>{loading ? "Mencari lokasi..." : `${merchants.length} lokasi ditemukan`}{query ? ` di sekitar “${query}”` : ""}</span><div className="results-actions"><button className="reset-button" onClick={() => { setPriceDraft({ minimum: minPrice, maximum: maxPrice }); setVerifiedDraft(verifiedOnly); setFiltersOpen(!filtersOpen); }}><SlidersHorizontal size={13} />{filtersOpen ? "Tutup filter" : "Filter harga & verifikasi"}</button><button className="reset-button" onClick={resetFilters}>Atur ulang</button></div></div>
          {filtersOpen && <form className="advanced-filter-panel" onSubmit={applyAdvancedFilters}>
            <label>Harga minimum<input type="number" min="0" step="500" value={priceDraft.minimum} onChange={(event) => setPriceDraft((current) => ({ ...current, minimum: event.target.value }))} placeholder="Rp minimum" /></label>
            <label>Harga maksimum<input type="number" min="0" step="500" value={priceDraft.maximum} onChange={(event) => setPriceDraft((current) => ({ ...current, maximum: event.target.value }))} placeholder="Rp maksimum" /></label>
            <label className="check-row advanced-check"><input type="checkbox" checked={verifiedDraft} onChange={(event) => setVerifiedDraft(event.target.checked)} /> Toko terverifikasi saja</label>
            <button type="submit" className="button button-primary">Terapkan filter <Check size={14} /></button>
          </form>}

          <div className="finder-grid">
            <aside className="list-panel">
              {problem ? <div className="error-state"><div className="empty-illustration"><Fuel size={27} /></div><h3>Belum bisa memuat lokasi</h3><p>{problem}</p><button className="button button-outline" onClick={fetchMerchants}>Coba lagi</button></div> : loading && !merchants.length ? <div className="loading-state"><div className="loading-road" /><p>Mencari Pertamini sekitar...</p></div> : merchants.length ? <div className="merchant-list">
                {position && nearest && <div className="nearest-callout"><span className="callout-icon"><Navigation size={16} /></span><div><strong>Paling dekat buatmu</strong><span>{nearest.name} · {nearest.distanceKm?.toFixed(1)} km</span></div><button className="icon-button" onClick={() => fetchDetail(nearest)} aria-label="Lihat lokasi terdekat"><ArrowRight size={17} /></button></div>}
                {merchants.map((merchant) => <MerchantCard key={merchant.id} merchant={merchant} active={selected?.id === merchant.id} onClick={() => fetchDetail(merchant)} onDirections={() => routeTo(merchant)} />)}
              </div> : <div className="empty-state"><div className="empty-illustration"><Fuel size={27} /></div><h3>Belum ada Pertamini di area ini</h3><p>Coba ubah pencarian atau hapus filter untuk melihat lebih banyak lokasi.</p><button className="button button-outline" onClick={resetFilters}>Lihat semua lokasi</button></div>}
              <div className="add-location-card"><span className="add-location-icon"><Plus size={18} /></span><div><strong>Tahu Pertamini lain?</strong><p>Bantu pengendara lain dengan menambahkan lokasi.</p></div>{session?.user?.role === "merchant" ? <button className="icon-button" onClick={() => setMerchantOpen(true)} aria-label="Tambah lokasi"><ArrowRight size={17} /></button> : <button className="icon-button" onClick={() => setAuthOpen(true)} aria-label="Masuk untuk menambah lokasi"><ArrowRight size={17} /></button>}</div>
            </aside>
            <div className="map-wrap" aria-label="Peta lokasi Pertamini di Balun Ijuk">
              <div className="map-label"><span className="map-live-dot" />Peta sekitar <strong>{query || "Bangka"}</strong></div>
              <MapContainer center={center} zoom={14} scrollWheelZoom className="map-canvas">
                <MapFocus point={center} />
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {merchants.map((merchant) => <Marker key={merchant.id} position={[merchant.latitude, merchant.longitude]} icon={markerIcon} eventHandlers={{ click: () => fetchDetail(merchant) }} />)}
                {position && <Marker position={position} icon={userIcon} />}
              </MapContainer>
              <div className="map-legend"><span><span className="legend-pin">⛽</span> Pertamini</span><span><span className="legend-dot" /> Lokasimu</span></div>
              <button className="map-locate" onClick={findNearest} aria-label="Pusatkan peta ke lokasi saya"><LocateFixed size={17} /></button>
              <div className="map-attribution">Peta oleh OpenStreetMap</div>
            </div>
          </div>
        </section>

        <section className="trust-strip" id="cara-kerja">
          <div className="trust-item"><span className="trust-icon mint"><MapPin size={19} /></span><div><strong>Lokasi sekitar</strong><span>Dari pengendara lokal</span></div></div>
          <div className="trust-item"><span className="trust-icon peach"><Fuel size={19} /></span><div><strong>Info stok & harga</strong><span>Diperbarui oleh pemilik</span></div></div>
          <div className="trust-item"><span className="trust-icon sky"><Star size={19} /></span><div><strong>Ulasan nyata</strong><span>Berbagi pengalaman jalan</span></div></div>
          <div className="trust-message"><span className="road-mini"><span /></span><span>Jalan pelan-pelan,<br /><strong>sampai tujuan.</strong></span></div>
        </section>
      </main>
      <footer className="footer"><a className="wordmark footer-mark" href="#"><span className="brand-mark small"><Fuel size={16} /></span><span>Pertamini<span className="wordmark-accent">Finder</span></span></a><span>Dirancang untuk perjalanan yang lebih tenang di Bangka.</span><span className="footer-credit">Peta © OpenStreetMap contributors</span></footer>

      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onAuthenticated={(value) => { setSession(value); notify(`Halo, ${value.user.name}!`, "success"); }} />}
      {merchantOpen && <MerchantDialog token={session?.token} onClose={() => setMerchantOpen(false)} onCreated={fetchMerchants} notify={notify} />}
      {adminOpen && <AdminDialog token={session?.token} onClose={() => setAdminOpen(false)} notify={notify} />}
      {selected && <DetailDialog merchant={selected} reviews={reviews} loading={detailLoading} token={session?.token} user={session?.user} onClose={() => setSelected(null)} onAuth={() => setAuthOpen(true)} notify={notify} refresh={() => { fetchMerchants(); fetchDetail(selected); }} />}
    </div>
  );
}
