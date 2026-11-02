export function SkeletonCard() {
  return (
    <article className="resource-card resource-skeleton" role="status" aria-label="Loading resource">
      <div>
        <div className="skeleton-line skeleton-meta" />
        <div className="resource-book">
          <div className="skeleton-line skeleton-short" />
          <div className="skeleton-line skeleton-title" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-medium" />
        </div>
      </div>
      <div className="skeleton-line skeleton-action" />
    </article>
  );
}
