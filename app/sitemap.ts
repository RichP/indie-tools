import type { MetadataRoute } from 'next';
import toolsData from '@/components/toolsData';

const base = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = ['', '/about', '/blog', '/leaderboard'];
  const toolRoutes = toolsData.map(t => t.href);
  const routes = [...new Set([...staticRoutes, ...toolRoutes])];
  const now = new Date().toISOString();
  return routes.map(path => ({
    url: base + path,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: path === '' ? 1 : 0.6,
  }));
}
