import { SearchX } from 'lucide-react';
import { StatusScreen } from '../components/StatusScreen';
import { PageShell } from './PageShell';

export default function NotFoundPage() {
  return (
    <PageShell>
      <StatusScreen icon={<SearchX className="size-8" />} title="Page not found">
        That page doesn’t exist. Head back home to start a new match.
      </StatusScreen>
    </PageShell>
  );
}
