import { useEffect, useState } from 'react';
import { ArrowUpRight, Search, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resourceApi } from '../../api/resourceApi';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';

export default function BrowseResources() {
  const [type, setType] = useState('labs');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const getter = type === 'labs' ? resourceApi.getLabs : resourceApi.getEquipment;
    getter({ ...(query ? { search: query } : {}), ...(status ? { status } : {}), ...(category ? { category } : {}) })
      .then((items) => { if (active) { setResources(items); setCategories((old) => [...new Set([...old, ...items.map((item) => item.category).filter(Boolean)])].sort()); setError(''); } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Resources could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type, query, status, category]);

  return (
    <main className="page-shell">
      <section className="page-heading-row">
        <div><span className="eyebrow">Find your space</span><h1 className="page-title">Browse resources</h1><p className="page-subtitle">Explore labs and equipment available to your campus community.</p></div>
        <div className="hidden rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 sm:block"><strong className="block">Book with confidence</strong><span className="text-xs text-indigo-600">Live availability, one-hour slots</span></div>
      </section>

      <section className="panel p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="segmented-control" role="tablist" aria-label="Resource type">
            <button className={type === 'labs' ? 'segment-active' : 'segment'} onClick={() => setType('labs')}>Laboratories <span>{type === 'labs' ? resources.length : ''}</span></button>
            <button className={type === 'equipment' ? 'segment-active' : 'segment'} onClick={() => setType('equipment')}>Equipment <span>{type === 'equipment' ? resources.length : ''}</span></button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="search-field"><Search size={17} /><input aria-label="Search resources" placeholder="Search by name or location" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            <select className="select-field sm:w-44" aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="available">Available</option><option value="maintenance">Maintenance</option></select>
            <select className="select-field sm:w-44" aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categories.map((value) => <option key={value} value={value}>{value}</option>)}</select>
          </div>
        </div>
      </section>

      {error && <div className="alert-error mt-5">{error}</div>}
      {loading ? <div className="page-center"><span className="spinner" />Loading resources…</div> : resources.length === 0 ? (
        <div className="empty-state mt-6"><Search className="mx-auto mb-3 text-slate-400" /><h2 className="font-semibold text-slate-800">No matching resources</h2><p className="mt-1">Try changing your search or status filter.</p></div>
      ) : (
        <section className="resource-grid mt-6">
          {resources.map((resource) => (
            <Link key={resource._id} to={`/resources/${type === 'labs' ? 'lab' : 'equipment'}/${resource._id}`} className="resource-card block cursor-pointer text-inherit no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" onKeyDown={(event) => { if (event.key === ' ') { event.preventDefault(); event.currentTarget.click(); } }}>
              <div className="resource-card-art"><span className="resource-icon">{type === 'labs' ? 'LAB' : 'GEAR'}</span><BookingStatusBadge status={resource.status} /></div>
              <div className="p-5">
                <h2 className="text-lg font-semibold text-slate-900">{resource.name}</h2>
                {resource.category && <span className="mt-1 inline-block rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{resource.category}</span>}
                <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-relaxed text-slate-500">{resource.description || (type === 'labs' ? resource.location : resource.serialNo)}</p>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500">
                  {type === 'labs' ? <><span>{resource.location}</span><span className="inline-flex items-center gap-1"><Users size={14} />Capacity {resource.capacity}</span></> : <><span>SN {resource.serialNo}</span><span>{resource.labId?.name || 'Campus equipment'}</span></>}
                </div>
                {resource.status === 'maintenance' && resource.maintenanceNote && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{resource.maintenanceNote}</p>}
                <span className="resource-link mt-5">View availability <ArrowUpRight size={16} /></span>
              </div>
            </Link>
          ))}
        </section>
      )}
    </main>
  );
}
