export default function Loading() {
  return (
    <main className="wrap" aria-busy="true" style={{ paddingTop: 'var(--space-xl)' }}>
      <div className="pdp">
        <div className="gallery">
          <div className="shots">
            <div className="shot" />
          </div>
        </div>
        <div className="info">
          <div className="skel" style={{ width: '20%' }} />
          <div className="skel" style={{ width: '60%', height: 32 }} />
          <div className="skel" style={{ width: '30%' }} />
        </div>
      </div>
    </main>
  );
}
