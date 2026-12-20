import { useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer, ZoomControl } from 'react-leaflet';
import { divIcon } from 'leaflet';
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, ChevronDown, ChevronRight,
  CloudFog, Compass, LayoutDashboard, LifeBuoy, MapPin, Menu,
  Search, Settings2, Shield, Sprout, Wind, X,
} from 'lucide-react';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { CATEGORY_META, CATEGORY_ORDER } from './lib/categories';
import { SEVERITY_META, bySeverityDesc } from './lib/severity';
import { formatTime } from './lib/format';

const MODULE_ICON = { fog: CloudFog, air: Wind, agri: Sprout, emergency: LifeBuoy };
const MODULE_COLOR = { fog: '#38bdf8', air: '#2dd4bf', agri: '#34d399', emergency: '#f87171' };
const NOW = Date.now();
const ago = (minutes) => new Date(NOW - minutes * 60_000).toISOString();

// The repository has no API client or configured data endpoint. These examples
// make the existing UI useful in a standalone deployment and are labeled as demo data.
const SITES = [
  { id: 'fog-1', name: 'NH 44 · Banihal', detail: 'Visibility 120 m · Thick fog', category: 'fog', severity: 'warning', lat: 33.436, lng: 75.195, time: ago(8) },
  { id: 'fog-2', name: 'Srinagar airport road', detail: 'Visibility 38 m · Dense fog', category: 'fog', severity: 'critical', lat: 34.005, lng: 74.876, time: ago(16) },
  { id: 'air-1', name: 'Jammu city centre', detail: 'AQI 218 · Poor', category: 'air', severity: 'warning', lat: 32.726, lng: 74.857, time: ago(24) },
  { id: 'air-2', name: 'Udhampur monitoring station', detail: 'AQI 146 · Moderate', category: 'air', severity: 'advisory', lat: 32.916, lng: 75.141, time: ago(35) },
  { id: 'agri-1', name: 'Anantnag · South field zone', detail: 'High dew risk · 4 farms', category: 'agri', severity: 'advisory', lat: 33.731, lng: 75.148, time: ago(43) },
  { id: 'emergency-1', name: 'Kulgam · Ward 4', detail: 'Warm shelter request', category: 'emergency', severity: 'critical', lat: 33.645, lng: 75.017, time: ago(3) },
  { id: 'emergency-2', name: 'Ramban · NH 44', detail: 'Stranded travelers · 6 people', category: 'emergency', severity: 'warning', lat: 33.243, lng: 75.239, time: ago(19) },
];

const TREND = [
  { time: '00:00', fog: 22, air: 38, emergency: 8 }, { time: '03:00', fog: 29, air: 34, emergency: 11 },
  { time: '06:00', fog: 44, air: 46, emergency: 16 }, { time: '09:00', fog: 35, air: 55, emergency: 12 },
  { time: '12:00', fog: 24, air: 49, emergency: 9 }, { time: '15:00', fog: 31, air: 42, emergency: 13 },
  { time: '18:00', fog: 39, air: 47, emergency: 18 }, { time: '21:00', fog: 33, air: 40, emergency: 12 },
];

function markerIcon(site, selected) {
  const color = SEVERITY_META[site.severity]?.color ?? '#38bdf8';
  const glyph = site.category === 'emergency' ? '!' : site.category === 'air' ? 'A' : site.category === 'agri' ? 'G' : 'F';
  return divIcon({
    className: 'ws-pin-wrap',
    html: `<span class="ws-pin" data-severity="${site.severity}" data-selected="${selected}" style="--c:${color}"><b>${glyph}</b></span>`,
    iconSize: [28, 28], iconAnchor: [14, 14],
  });
}

function Sidebar({ activeKey, mobileOpen, onClose }) {
  return <>
    {mobileOpen && <button className="fixed inset-0 z-30 bg-black/60 lg:hidden" aria-label="Close navigation" onClick={onClose} />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-line bg-sidebar transition-transform lg:static lg:z-auto lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-[72px] items-center gap-3 border-b border-line px-5">
        <div className="grid size-9 place-items-center rounded-lg bg-primary/15 text-primary"><Shield size={20} /></div>
        <div><div className="text-sm font-semibold tracking-wide">WinterShield</div><div className="text-[10px] uppercase tracking-[.18em] text-fg-3">Hazard intelligence</div></div>
        <button onClick={onClose} className="ml-auto text-fg-3 lg:hidden" aria-label="Close menu"><X size={18} /></button>
      </div>
      <div className="px-3 pt-5">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.16em] text-fg-3">Workspace</div>
        <NavItem to="/" active={activeKey === 'overview'} icon={LayoutDashboard} label="Overview" onClick={onClose} />
        <div className="px-3 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[.16em] text-fg-3">Response modules</div>
        {CATEGORY_ORDER.map((key) => {
          const meta = CATEGORY_META[key]; const Icon = MODULE_ICON[key];
          return <NavItem key={key} to={meta.path} active={activeKey === key} icon={Icon} label={meta.module} color={MODULE_COLOR[key]} onClick={onClose} />;
        })}
      </div>
      <div className="mt-auto border-t border-line p-3">
        <div className="mb-3 rounded-lg border border-line bg-card p-3"><div className="flex items-center gap-2 text-xs font-medium"><span className="size-2 rounded-full bg-success" />Systems operational</div><p className="mt-1 pl-4 text-[11px] text-fg-3">Demo dashboard · local sample feed</p></div>
        <button className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-fg-2 hover:bg-elevated hover:text-fg"><Settings2 size={16} />Settings</button>
      </div>
    </aside>
  </>;
}

function NavItem({ to, active, icon: Icon, label, color, onClick }) {
  return <Link to={to} onClick={onClick} className={`mb-1 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${active ? 'bg-selected text-fg' : 'text-fg-2 hover:bg-elevated hover:text-fg'}`}>
    <Icon size={17} style={color ? { color } : undefined} /><span className="flex-1">{label}</span>{active && <span className="size-1.5 rounded-full bg-primary" />}
  </Link>;
}

function StatCard({ label, value, note, trend, icon: Icon, color }) {
  const Up = trend >= 0 ? ArrowUpRight : ArrowDownRight;
  return <article className="rounded-lg border border-line bg-card p-4 sm:p-5">
    <div className="flex items-start justify-between"><span className="text-xs text-fg-2">{label}</span><span className="grid size-8 place-items-center rounded-md" style={{ background: `${color}18`, color }}><Icon size={17} /></span></div>
    <div className="mt-3 flex items-baseline gap-2"><strong className="text-2xl font-semibold tracking-tight">{value}</strong><span className={`inline-flex items-center text-[11px] ${trend < 0 ? 'text-success' : 'text-warning'}`}><Up size={13} />{Math.abs(trend)}%</span></div>
    <p className="mt-1 text-[11px] text-fg-3">{note}</p>
  </article>;
}

function HazardMap({ sites, selected, setSelected }) {
  return <MapContainer center={[33.6, 75.15]} zoom={7} zoomControl={false} className="ws-map h-full min-h-[330px] w-full">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <ZoomControl position="bottomright" />
    {sites.map((site) => <Marker key={site.id} position={[site.lat, site.lng]} icon={markerIcon(site, selected === site.id)} eventHandlers={{ click: () => setSelected(site.id) }}>
      <Popup><div className="p-3"><div className="font-semibold">{site.name}</div><div className="mt-1 text-xs">{site.detail}</div><div className="mt-2 text-[10px] text-slate-400">Updated {formatTime(site.time)}</div></div></Popup>
    </Marker>)}
  </MapContainer>;
}

function AlertRow({ item, onSelect }) {
  const meta = CATEGORY_META[item.category]; const Icon = MODULE_ICON[item.category]; const severity = SEVERITY_META[item.severity]; const SeverityIcon = severity.icon;
  return <button onClick={() => onSelect(item.id)} className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-elevated/60">
    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md" style={{ color: MODULE_COLOR[item.category], background: `${MODULE_COLOR[item.category]}18` }}><Icon size={16} /></span>
    <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-xs font-medium">{item.name}</span><span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] ring-1 ring-inset ${severity.badge}`}><SeverityIcon size={10} />{severity.label}</span></span><span className="mt-1 block truncate text-[11px] text-fg-2">{item.detail}</span><span className="mt-1 block text-[10px] text-fg-3">{meta.module} · {formatTime(item.time)}</span></span><ChevronRight size={15} className="mt-2 shrink-0 text-fg-3" />
  </button>;
}

function Overview({ filter }) {
  const [selected, setSelected] = useState(null);
  const sites = useMemo(() => SITES.filter((s) => !filter || s.category === filter).sort(bySeverityDesc), [filter]);
  const critical = sites.filter((s) => s.severity === 'critical').length;
  const warning = sites.filter((s) => s.severity === 'warning').length;
  const moduleCount = filter ? 1 : CATEGORY_ORDER.length;
  const title = filter ? CATEGORY_META[filter].module : 'Regional overview';
  return <>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><div className="mb-1 text-[11px] text-fg-3">Operations / {title}</div><h1 className="text-xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-xs text-fg-2">Winter hazard conditions across Jammu &amp; Kashmir</p></div><div className="flex items-center gap-2 rounded-md border border-line bg-card px-3 py-2 text-xs text-fg-2"><Activity size={14} className="text-success" />Sample feed <ChevronDown size={13} /></div></div>
    <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatCard label="Active incidents" value={sites.length} note="Across monitored locations" trend={12} icon={Activity} color="#38bdf8" />
      <StatCard label="Critical alerts" value={critical} note="Require immediate attention" trend={-8} icon={Bell} color="#f87171" />
      <StatCard label="Warnings" value={warning} note="Under active monitoring" trend={5} icon={Compass} color="#fbbf24" />
      <StatCard label="Modules online" value={`${moduleCount}/4`} note="Fog · Air · Agriculture · SOS" trend={0} icon={Shield} color="#34d399" />
    </div>
    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1.7fr)_minmax(310px,0.85fr)]">
      <section className="overflow-hidden rounded-lg border border-line bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3"><div><h2 className="text-sm font-medium">Regional hazard map</h2><p className="mt-0.5 text-[10px] text-fg-3">Select a marker for location details</p></div><div className="flex flex-wrap gap-3">{CATEGORY_ORDER.map((k) => { const I = MODULE_ICON[k]; return <span key={k} className="inline-flex items-center gap-1.5 text-[10px] text-fg-2"><I size={12} style={{ color: MODULE_COLOR[k] }} />{CATEGORY_META[k].module}</span>; })}</div></div>
        <div className="h-[370px]"><HazardMap sites={sites} selected={selected} setSelected={setSelected} /></div>
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-[10px] text-fg-3"><span className="inline-flex items-center gap-1.5"><MapPin size={12} />{sites.length} sample locations</span><span>Map tiles from OpenStreetMap</span></div>
      </section>
      <section className="rounded-lg border border-line bg-card">
        <div className="flex items-center justify-between border-b border-line px-4 py-3"><div><h2 className="text-sm font-medium">Priority alerts</h2><p className="mt-0.5 text-[10px] text-fg-3">Sorted by severity</p></div><span className="rounded bg-critical/10 px-2 py-1 text-[10px] text-critical">{critical} critical</span></div>
        <div className="max-h-[402px] overflow-auto">{sites.length ? sites.map((item) => <AlertRow key={item.id} item={item} onSelect={setSelected} />) : <p className="p-5 text-xs text-fg-3">No active sample alerts for this module.</p>}</div>
        <div className="border-t border-line px-4 py-2 text-[10px] text-fg-3">Example conditions for interface preview</div>
      </section>
      <section className="rounded-lg border border-line bg-card 2xl:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3"><div><h2 className="text-sm font-medium">Hazard activity</h2><p className="mt-0.5 text-[10px] text-fg-3">Illustrative reports over the past 24 hours</p></div><div className="flex gap-3 text-[10px] text-fg-2"><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-primary" />Fog</span><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-teal" />Air quality</span><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-critical" />Emergency</span></div></div>
        <div className="h-[220px] px-2 py-3"><ResponsiveContainer width="100%" height="100%"><AreaChart data={TREND} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="fogFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#38bdf8" stopOpacity={0.24} /><stop offset="95%" stopColor="#38bdf8" stopOpacity={0} /></linearGradient><linearGradient id="airFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.2} /><stop offset="95%" stopColor="#2dd4bf" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#273449" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: '#202d40', border: '1px solid #273449', borderRadius: 6, color: '#f8fafc', fontSize: 11 }} /><Area type="monotone" dataKey="fog" name="Fog reports" stroke="#38bdf8" fill="url(#fogFill)" strokeWidth={2} /><Area type="monotone" dataKey="air" name="Air quality" stroke="#2dd4bf" fill="url(#airFill)" strokeWidth={2} /><Area type="monotone" dataKey="emergency" name="Emergency requests" stroke="#f87171" fill="transparent" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>
      </section>
    </div>
    <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-fg-3"><span>WinterShield operations dashboard</span><span>Sample interface data · configure a service endpoint to show live conditions</span></footer>
  </>;
}

export default function App() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeKey = CATEGORY_ORDER.find((key) => location.pathname === CATEGORY_META[key].path) ?? 'overview';
  return <div className="min-h-dvh bg-canvas text-fg lg:flex">
    <Sidebar activeKey={activeKey} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    <main className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-line bg-canvas/95 px-4 backdrop-blur sm:px-6 lg:px-8">
        <div className="flex items-center gap-3"><button className="grid size-9 place-items-center rounded-md border border-line text-fg-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={18} /></button><div className="hidden items-center gap-2 rounded-md border border-line bg-card px-3 py-2 text-xs text-fg-3 sm:flex"><Search size={14} />Search locations and alerts <kbd className="ml-4 rounded border border-line px-1.5 py-0.5 text-[9px]">⌘ K</kbd></div><span className="text-xs text-fg-3 sm:hidden">Operations dashboard</span></div>
        <div className="flex items-center gap-3"><span className="hidden items-center gap-2 text-[11px] text-fg-2 md:flex"><span className="size-1.5 rounded-full bg-success" />All systems operational</span><button aria-label="Notifications" className="relative grid size-9 place-items-center rounded-md border border-line text-fg-2 hover:bg-card"><Bell size={16} /><i className="absolute right-2 top-2 size-1.5 rounded-full bg-critical" /></button><div className="grid size-8 place-items-center rounded-full bg-selected text-xs font-semibold text-primary">WS</div></div>
      </header>
      <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8"><Routes><Route path="/" element={<Overview />} />{CATEGORY_ORDER.map((key) => <Route key={key} path={CATEGORY_META[key].path} element={<Overview filter={key} />} />)}<Route path="*" element={<Navigate to="/" replace />} /></Routes></div>
    </main>
  </div>;
}
