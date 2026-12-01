import { CardSkeletons } from '../../../components/skeleton';

export default function Loading() {
  return (
    <main className="wrap" style={{ paddingTop: 'var(--space-3xl)' }}>
      <div className="skel" style={{ width: '60%', height: 40, marginBottom: 'var(--space-2xl)' }} />
      <CardSkeletons count={4} />
    </main>
  );
}
