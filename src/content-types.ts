export type NavigationType = 'page' | 'listing';

export interface SiteMeta {
  title: string;
  description: string;
}

export interface NavigationItem {
  title: string;
  path: string;
  description: string;
  order?: number;
  type: NavigationType;
}

export interface Page {
  type: 'page';
  slug: string;
  path: string;
  title: string;
  description: string;
  order?: number;
  html: string;
}

export interface Article {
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

export interface Section {
  type: 'page' | 'listing';
  slug: string;
  path: string;
  title: string;
  description: string;
  order?: number;
  html: string;
  articles: Article[];
}

export interface SiteContent {
  site: SiteMeta;
  navigation: NavigationItem[];
  pages: Page[];
  sections: Section[];
}
