/** Pagination par liens (fonctionne sans JavaScript) — ui-pagination. */
export function Pager({ page, pageCount, href }: { page: number; pageCount: number; href: (p: number) => string }) {
  if (pageCount <= 1) return null;
  const pages = new Set([1, pageCount, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pageCount));
  const list = [...pages].sort((a, b) => a - b);
  return (
    <ui-pagination key={page} className="pager" aria-label="Pages de l'historique" page-count={pageCount} page={page}>
      <ui-pagination-list>
        <ui-pagination-item>
          <ui-pagination-previous>
            <a href={page > 1 ? href(page - 1) : undefined} aria-label="Page précédente" aria-disabled={page <= 1 || undefined}>‹</a>
          </ui-pagination-previous>
        </ui-pagination-item>
        {list.map((p, i) => (
          <PageItem key={p} p={p} gap={i > 0 && p - list[i - 1] > 1} current={p === page} href={href(p)} />
        ))}
        <ui-pagination-item>
          <ui-pagination-next>
            <a href={page < pageCount ? href(page + 1) : undefined} aria-label="Page suivante" aria-disabled={page >= pageCount || undefined}>›</a>
          </ui-pagination-next>
        </ui-pagination-item>
      </ui-pagination-list>
    </ui-pagination>
  );
}

function PageItem({ p, gap, current, href }: { p: number; gap: boolean; current: boolean; href: string }) {
  return (
    <>
      {gap && (
        <ui-pagination-item>
          <ui-pagination-ellipsis />
        </ui-pagination-item>
      )}
      <ui-pagination-item>
        <ui-pagination-link page={p}>
          <a href={href} aria-current={current ? "page" : undefined}>{p}</a>
        </ui-pagination-link>
      </ui-pagination-item>
    </>
  );
}
