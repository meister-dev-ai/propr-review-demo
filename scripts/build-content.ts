import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';

type EntryType = 'page' | 'listing';

interface ContentFrontmatter {
  title?: string;
  description?: string;
  summary?: string;
  date?: string | Date;
  order?: number;
}

interface ParsedMarkdown {
  title?: string;
  description?: string;
  summary?: string;
  date: string | null;
  order?: number;
  html: string;
}

interface NavigationItem {
  title: string;
  path: string;
  description: string;
  order?: number;
  type: EntryType;
}

interface Page {
  type: 'page';
  slug: string;
  path: string;
  title: string;
  description: string;
  order?: number;
  html: string;
}

interface Article {
  slug: string;
  path: string;
  title: string;
  description: string;
  summary: string;
  date: string | null;
  readingTimeMinutes: number;
  order?: number;
  html: string;
}

interface Section {
  type: 'page' | 'listing';
  slug: string;
  path: string;
  title: string;
  description: string;
  order?: number;
  html: string;
  articles: Article[];
}

interface SiteContent {
  site: {
    title: string;
    description: string;
  };
  navigation: NavigationItem[];
  pages: Page[];
  sections: Section[];
}

const projectRoot = process.cwd();
const contentDir = path.join(projectRoot, 'content');
const outputFile = path.join(projectRoot, 'src', 'generated', 'content.ts');
const currentFilePath = fileURLToPath(import.meta.url);

marked.setOptions({
  gfm: true
});

function slugFromFileName(fileName: string): string {
  return path.basename(fileName, path.extname(fileName));
}

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function normalizeOrder(value: number | undefined): number {
  return typeof value === 'number' ? value : Number.MAX_SAFE_INTEGER;
}

function normalizeDate(value: string | Date | undefined): string | null {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return typeof value === 'string' ? value : null;
}

function estimateReadingTimeMinutes(markdownSource: string): number {
  const wordCount = markdownSource
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return Math.round(wordCount / 200);
}

function articleSort(a: Article, b: Article): number {
  if (a.date && b.date && a.date !== b.date) {
    return b.date.localeCompare(a.date);
  }

  if (a.date && !b.date) {
    return -1;
  }

  if (!a.date && b.date) {
    return 1;
  }

  const orderDiff = normalizeOrder(a.order) - normalizeOrder(b.order);
  if (orderDiff !== 0) {
    return orderDiff;
  }

  return a.title.localeCompare(b.title);
}

function navigationSort<T extends { order?: number; title: string }>(a: T, b: T): number {
  const orderDiff = normalizeOrder(a.order) - normalizeOrder(b.order);
  if (orderDiff !== 0) {
    return orderDiff;
  }

  return a.title.localeCompare(b.title);
}

async function readMarkdownFile(filePath: string): Promise<ParsedMarkdown> {
  const source = await fs.readFile(filePath, 'utf8');
  const { data, content } = matter(source);
  const frontmatter = data as ContentFrontmatter;

  return {
    title: frontmatter.title,
    description: frontmatter.description,
    summary: frontmatter.summary,
    date: normalizeDate(frontmatter.date),
    order: frontmatter.order,
    html: await marked.parse(content)
  };
}

async function buildRootPage(fileName: string): Promise<Page> {
  const slug = slugFromFileName(fileName);
  const filePath = path.join(contentDir, fileName);
  const markdown = await readMarkdownFile(filePath);
  const pathName = slug === 'index' ? '/' : `/${slug}`;

  return {
    type: 'page',
    slug,
    path: pathName,
    title: markdown.title ?? (slug === 'index' ? 'Home' : titleFromSlug(slug)),
    description: markdown.description ?? '',
    order: markdown.order,
    html: markdown.html
  };
}

async function buildSection(directoryName: string): Promise<Section> {
  const directoryPath = path.join(contentDir, directoryName);
  const sectionIndexPath = path.join(directoryPath, '_index.md');
  const sectionMarkdown = await readMarkdownFile(sectionIndexPath);
  const sectionEntries = await fs.readdir(directoryPath, { withFileTypes: true });

  const articles = await Promise.all(
    sectionEntries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== '_index.md')
      .map(async (entry): Promise<Article> => {
        const slug = slugFromFileName(entry.name);
        const articleMarkdown = await readMarkdownFile(path.join(directoryPath, entry.name));

        return {
          slug,
          path: `/${directoryName}/${slug}`,
          title: articleMarkdown.title ?? titleFromSlug(slug),
          description: articleMarkdown.description ?? '',
          summary: articleMarkdown.summary ?? articleMarkdown.description ?? '',
          date: articleMarkdown.date,
          readingTimeMinutes: estimateReadingTimeMinutes(articleMarkdown.html),
          order: articleMarkdown.order,
          html: articleMarkdown.html
        };
      })
  );

  articles.sort(articleSort);

  return {
    type: articles.length > 0 ? 'listing' : 'page',
    slug: directoryName,
    path: `/${directoryName}`,
    title: sectionMarkdown.title ?? titleFromSlug(directoryName),
    description: sectionMarkdown.description ?? '',
    order: sectionMarkdown.order,
    html: sectionMarkdown.html,
    articles
  };
}

function serializeModule(data: SiteContent): string {
  return [
    "import type { SiteContent } from '../content-types';",
    '',
    `const content: SiteContent = ${JSON.stringify(data, null, 2)};`,
    '',
    'export default content;',
    ''
  ].join('\n');
}

export async function buildContent(): Promise<SiteContent> {
  const rootEntries = await fs.readdir(contentDir, { withFileTypes: true });
  const pages: Page[] = [];
  const sections: Section[] = [];

  for (const entry of rootEntries) {
    if (entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('_')) {
      pages.push(await buildRootPage(entry.name));
    }

    if (entry.isDirectory()) {
      sections.push(await buildSection(entry.name));
    }
  }

  const navigation = [...pages, ...sections]
    .map<NavigationItem>((entry) => ({
      title: entry.title,
      path: entry.path,
      description: entry.description,
      order: entry.order,
      type: entry.type === 'listing' ? 'listing' : 'page'
    }))
    .sort(navigationSort);

  const data: SiteContent = {
    site: {
      title: 'Propr Review Demo Blog',
      description: 'A small convention-based blog for pull request review demonstrations.'
    },
    navigation,
    pages: pages.sort(navigationSort),
    sections: sections.sort(navigationSort)
  };

  await fs.mkdir(path.dirname(outputFile), { recursive: true });
  await fs.writeFile(outputFile, serializeModule(data), 'utf8');

  return data;
}

const isDirectRun = process.argv[1] !== undefined && path.resolve(process.argv[1]) === currentFilePath;

if (isDirectRun) {
  buildContent().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
