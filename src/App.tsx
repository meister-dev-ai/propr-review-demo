import { useSyncExternalStore } from 'react';
import type { Article, Page, Section } from './content-types';
import content from './generated/content';

type Route =
  | { kind: 'page'; page: Page }
  | { kind: 'section'; section: Section }
  | { kind: 'article'; section: Section; article: Article }
  | { kind: 'not-found' };

interface MarkdownContentProps {
  html: string;
}

interface SiteHeaderProps {
  currentPath: string;
}

interface PageViewProps {
  page: Page;
}

interface SectionViewProps {
  section: Section;
}

interface ArticleViewProps {
  section: Section;
  article: Article;
}

interface LatestPostsProps {
  articles: Array<{ section: Section; article: Article }>;
}

function normalizeHash(hash: string): string {
  const trimmed = hash.replace(/^#/, '').trim();

  if (!trimmed) {
    return '/';
  }

  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return normalized.length > 1 ? normalized.replace(/\/$/, '') : normalized;
}

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener('hashchange', onStoreChange);
  return () => window.removeEventListener('hashchange', onStoreChange);
}

function getSnapshot(): string {
  return normalizeHash(window.location.hash);
}

function getServerSnapshot(): string {
  return '/';
}

function formatDate(date: string | null): string | null {
  if (!date) {
    return null;
  }

  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(new Date(date));
}

function formatReadingTime(minutes: number): string {
  return `${minutes} min read`;
}

function findPage(pathName: string): Page | null {
  return content.pages.find((page) => page.path === pathName) ?? null;
}

function findSection(pathName: string): Section | null {
  return content.sections.find((section) => section.path === pathName) ?? null;
}

function findArticle(pathName: string): { section: Section; article: Article } | null {
  for (const section of content.sections) {
    const article = section.articles.find((entry) => entry.path === pathName);
    if (article) {
      return { section, article };
    }
  }

  return null;
}

function getLatestArticles(limit: number): Array<{ section: Section; article: Article }> {
  return content.sections
    .flatMap((section) => section.articles.map((article) => ({ section, article })))
    .sort((left, right) => {
      if (left.article.date && right.article.date && left.article.date !== right.article.date) {
        return right.article.date.localeCompare(left.article.date);
      }

      if (left.article.date && !right.article.date) {
        return -1;
      }

      if (!left.article.date && right.article.date) {
        return 1;
      }

      return left.article.title.localeCompare(right.article.title);
    })
    .slice(0, limit);
}

function resolveRoute(pathName: string): Route {
  const page = findPage(pathName);
  if (page) {
    return { kind: 'page', page };
  }

  const section = findSection(pathName);
  if (section) {
    return { kind: 'section', section };
  }

  const articleMatch = findArticle(pathName);
  if (articleMatch) {
    return { kind: 'article', ...articleMatch };
  }

  return { kind: 'not-found' };
}

function MarkdownContent({ html }: MarkdownContentProps): JSX.Element {
  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}

function SiteHeader({ currentPath }: SiteHeaderProps): JSX.Element {
  return (
    <header className="site-header">
      <div>
        <a className="site-title" href="#/">
          {content.site.title}
        </a>
        <p className="site-tagline">{content.site.description}</p>
      </div>
      <nav aria-label="Main navigation" className="site-nav">
        {content.navigation.map((item) => (
          <a
            key={item.path}
            className={item.path === currentPath ? 'nav-link nav-link-active' : 'nav-link'}
            href={`#${item.path}`}
          >
            {item.title}
          </a>
        ))}
      </nav>
    </header>
  );
}

function PageView({ page }: PageViewProps): JSX.Element {
  const latestArticles = page.path === '/' ? getLatestArticles(2) : [];

  return (
    <section className="stack-gap">
      <article className="panel stack-gap">
        <header className="panel-header">
          <h1>{page.title}</h1>
          {page.description ? <p>{page.description}</p> : null}
        </header>
        <MarkdownContent html={page.html} />
      </article>
      {latestArticles.length > 0 ? <LatestPosts articles={latestArticles} /> : null}
    </section>
  );
}

function SectionView({ section }: SectionViewProps): JSX.Element {
  return (
    <section className="panel stack-gap">
      <header className="panel-header">
        <h1>{section.title}</h1>
        {section.description ? <p>{section.description}</p> : null}
      </header>
      <MarkdownContent html={section.html} />
      {section.articles.length > 0 ? (
        <div className="article-list" aria-label={`${section.title} articles`}>
          {section.articles.map((article) => (
            <article className="article-card" key={article.path}>
              <div className="article-card-meta">
                {article.date ? <span>{formatDate(article.date)}</span> : <span>{section.title}</span>}
                <span>{formatReadingTime(article.readingTimeMinutes)}</span>
              </div>
              <h2>
                <a href={`#${article.path}`}>{article.title}</a>
              </h2>
              {article.summary ? <p>{article.summary}</p> : null}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ArticleView({ section, article }: ArticleViewProps): JSX.Element {
  return (
    <article className="panel stack-gap">
      <a className="back-link" href={`#${section.path}`}>
        Back to {section.title}
      </a>
      <header className="panel-header">
        <h1>{article.title}</h1>
        <div className="article-card-meta">
          {article.date ? <span>{formatDate(article.date)}</span> : null}
          <span>{formatReadingTime(article.readingTimeMinutes)}</span>
          {article.description ? <span>{article.description}</span> : null}
        </div>
      </header>
      <MarkdownContent html={article.html} />
    </article>
  );
}

function LatestPosts({ articles }: LatestPostsProps): JSX.Element {
  return (
    <section className="panel stack-gap">
      <header className="panel-header">
        <h2>Latest from the blog</h2>
        <p>Recent posts pulled from the content index so the home page feels less static.</p>
      </header>
      <div className="article-list" aria-label="Latest blog posts">
        {articles.map(({ section, article }) => (
          <article className="article-card" key={article.path}>
            <div className="article-card-meta">
              {article.date ? <span>{formatDate(article.date)}</span> : <span>{section.title}</span>}
              <span>{formatReadingTime(article.readingTimeMinutes)}</span>
            </div>
            <h3>
              <a href={`#${article.path}`}>{article.title}</a>
            </h3>
            {article.summary ? <p>{article.summary}</p> : null}
          </article>
        ))}
      </div>
    </section>
  );
}

function NotFoundView(): JSX.Element {
  return (
    <section className="panel">
      <header className="panel-header">
        <h1>Page not found</h1>
        <p>The requested route does not match any page or article generated from `content/`.</p>
      </header>
      <a className="back-link" href="#/">
        Return home
      </a>
    </section>
  );
}

export default function App(): JSX.Element {
  const currentPath = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const route = resolveRoute(currentPath);

  return (
    <div className="app-shell">
      <SiteHeader currentPath={currentPath} />
      <main>
        {route.kind === 'page' ? <PageView page={route.page} /> : null}
        {route.kind === 'section' ? <SectionView section={route.section} /> : null}
        {route.kind === 'article' ? <ArticleView section={route.section} article={route.article} /> : null}
        {route.kind === 'not-found' ? <NotFoundView /> : null}
      </main>
    </div>
  );
}
