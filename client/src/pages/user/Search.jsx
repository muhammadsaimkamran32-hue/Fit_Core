import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { getMeta } from '../../services/workoutService';
import { search } from '../../services/searchService';
import SearchBar from '../../components/search/SearchBar';
import SearchFilters from '../../components/search/SearchFilters';
import ResultTabs from '../../components/search/ResultTabs';
import WorkoutResults from '../../components/search/WorkoutResults';
import NutritionResults from '../../components/search/NutritionResults';
import UserResults from '../../components/search/UserResults';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Pagination from '../../components/ui/Pagination';
import Skeleton from '../../components/ui/Skeleton';

const DEFAULT_FILTERS = { category: '', meal: '', range: '30', sort: 'recent' };

export default function Search() {
  usePageMeta('Search', 'Find workouts, nutrition entries and other users.');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [type, setType] = useState('all');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const meta = useFetch(getMeta, []);
  const { data, loading, error, reload } = useFetch(() => (q ? search({ q, type, page, ...filters }) : Promise.resolve(null)), [q, type, page, filters]);

  const go = (v) => { setType('all'); setPage(1); setParams(v ? { q: v } : {}); };
  const pickType = (t) => { setType(t); setPage(1); };
  const applyFilters = (f) => { setFilters(f); setPage(1); };
  const c = data?.counts;
  const pg = data && type !== 'all' ? data[type].pagination : null;

  return (
    <>
      <SearchBar value={q} onSubmit={go} />
      {q && c && <div className="row between wrap"><ResultTabs counts={c} value={type} onChange={pickType} /><span className="muted">{c.total} result{c.total === 1 ? '' : 's'} for "{q}"</span></div>}
      <div className="split split-left">
        <SearchFilters categories={meta.data?.categories || []} value={filters} onApply={applyFilters} />
        <Card>
          {!q ? <EmptyState icon={SearchX} title="Start searching" text="Type a workout name, a food or a username above." />
            : error && !data ? <ErrorState message={error} onRetry={reload} />
            : loading && !data ? <div className="stack"><Skeleton height={50} /><Skeleton height={50} /><Skeleton height={50} /></div>
            : c.total === 0 ? <EmptyState icon={SearchX} title="No results" text={`Nothing matched "${q}". Try another word or loosen the filters.`} />
            : (
              <div className="stack" style={{ gap: 18 }}>
                {(type === 'all' || type === 'workouts') && <WorkoutResults data={data.workouts} q={q} showAll={type === 'all'} onViewAll={() => pickType('workouts')} />}
                {(type === 'all' || type === 'nutrition') && <NutritionResults data={data.nutrition} q={q} showAll={type === 'all'} onViewAll={() => pickType('nutrition')} />}
                {(type === 'all' || type === 'users') && <UserResults data={data.users} q={q} showAll={type === 'all'} onViewAll={() => pickType('users')} />}
                {pg && pg.pages > 1 && <div className="table-foot"><span>Page {pg.page} of {pg.pages}</span><Pagination page={pg.page} pages={pg.pages} onChange={setPage} /></div>}
              </div>
            )}
        </Card>
      </div>
    </>
  );
}