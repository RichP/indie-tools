import dynamic from 'next/dynamic';
import toolsData from '@/components/toolsData';
const tools = toolsData;
const ToolExplorer = dynamic(()=> import('@/components/ToolExplorer'), { ssr:true });

export default function HomePage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Indie Game Dev Tools Hub',
    description: 'Free browser-based indie game development utilities with a retro gamified XP system.',
    url: siteUrl,
    potentialAction: [{ '@type': 'SearchAction', target: `${siteUrl}/search?q={query}`, 'query-input': 'required name=query' }],
    about: tools.map(t => ({ '@type': 'CreativeWork', name: t.name, description: t.description, url: siteUrl + t.href, keywords: t.tags.join(', ') })),
  };
  return (
    <div className="flex flex-col gap-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <section className="text-center flex flex-col gap-4">
  <h1 className="retro-heading text-retro-accent text-sm md:text-base leading-relaxed text-glow">Level Up Your Game Dev Journey — Free Tools for Indie Creators</h1>
        <p className="text-xs md:text-sm text-gray-400 max-w-2xl mx-auto">A retro-flavored toolkit to speed up your creative workflow. Earn XP by using tools and watch your level rise!</p>
      </section>
  <ToolExplorer />
      <section className="hud-panel p-6 flex flex-col gap-4">
  <h2 className="retro-heading text-retro-accent text-xs tracking-wide text-glow">Latest From The Blog</h2>
        <div className="grid gap-4 md:grid-cols-3 text-xs">
          {[1,2,3].map(i=> (
            <div key={i} className="bg-gray-800/60 border border-gray-700 p-3 flex flex-col gap-2 hover:border-retro-accent transition-colors">
              <div className="font-pixel text-[10px] text-retro-accent2">Placeholder Article {i}</div>
              <p className="text-gray-400 leading-snug">Teaser copy for future dev logs, design math tips & productivity boosts.</p>
              <span className="text-[10px] text-retro-accent/80 font-pixel">Read Soon →</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
