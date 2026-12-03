// Loading state of a product card: a Mist block for the photo and three Mist bars (design-system.md).
export function CardSkeletons({ count = 8 }: { count?: number }) {
  return (
    <div className="cards grid" aria-busy="true" aria-label="Memuat">
      {Array.from({ length: count }, (_, i) => (
        <div className="card" key={i} aria-hidden="true">
          <div className="photo" />
          <div className="skel" style={{ width: '30%' }} />
          <div className="skel" style={{ width: '70%' }} />
          <div className="skel" style={{ width: '45%' }} />
        </div>
      ))}
    </div>
  );
}
