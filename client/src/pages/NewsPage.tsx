import { useQuery } from '@tanstack/react-query';
import { getNews } from '../services/catalogApi';

export function NewsPage() {
  const query = useQuery({ queryKey: ['news'], queryFn: getNews, staleTime: 120_000 });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-ink dark:text-white">Cricket News</h1>
        <p className="text-[14px] text-muted">Previews, tournament analysis, and match reports.</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {(query.data ?? []).map((article) => (
          <article key={article.id} className="kb-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[12px]">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold text-ink dark:bg-slate-800 dark:text-slate-200">
                  {article.tag}
                </span>
                <span className="text-muted">{article.category}</span>
              </div>
              <h2 className="mt-3 text-[18px] font-bold leading-snug text-ink dark:text-white">
                {article.title}
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
                {article.summary}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[12px] text-muted dark:border-slate-800">
              <span>{new Date(article.publishedAt).toLocaleDateString()}</span>
              <span>{article.readTime}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
