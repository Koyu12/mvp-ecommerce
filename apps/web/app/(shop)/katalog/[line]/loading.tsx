import { CardSkeletons } from '../../../../components/skeleton';

export default function Loading() {
  return (
    <main className="wrap" style={{ paddingTop: 'var(--space-xl)' }}>
      <div className="skel" style={{ width: 180, height: 40, marginBottom: 'var(--space-xl)' }} />
      <CardSkeletons />
    </main>
  );
}
