import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const episodesDir = path.join(projectRoot, 'src', 'episodes');
const registryPath = path.join(episodesDir, 'registry.ts');

function toCompositionId(episodeId) {
  if (episodeId === 'demo-agent') return 'DemoEpisode';
  if (episodeId === 'slides-rescue') return 'SlidesRescueEpisode';
  const pascal = episodeId
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  return pascal.endsWith('Episode') ? pascal : `${pascal || 'Custom'}Episode`;
}

function toIdentifier(episodeId, index) {
  const clean = episodeId
    .replace(/[^a-zA-Z0-9]+(.)?/g, (_, ch) => (ch ? ch.toUpperCase() : ''))
    .replace(/^[^a-zA-Z_]+/, '');
  return `${clean || `ep${index}`}TimelineJson`;
}

fs.mkdirSync(episodesDir, { recursive: true });

const files = fs
  .readdirSync(episodesDir)
  .filter((f) => f.endsWith('-timeline.json'))
  .sort();

const entries = files.map((file, idx) => {
  const episodeId = file.replace(/-timeline\.json$/, '');
  return {
    file,
    episodeId,
    compositionId: toCompositionId(episodeId),
    varName: toIdentifier(episodeId, idx),
  };
});

const imports = [
  "import { CompiledEpisodeTimeline } from '../types/episode';",
  ...entries.map((e) => `import ${e.varName} from './${e.file}';`),
].join('\n');

const items = entries
  .map(
    (e) => `  {
    episodeId: '${e.episodeId}',
    compositionId: '${e.compositionId}',
    timeline: ${e.varName} as CompiledEpisodeTimeline,
  },`
  )
  .join('\n');

const content = `// 此檔案由 scripts/sync_registry.mjs 與 scripts/build_audio.py 自動維護，請勿手動硬編碼
${imports}

export interface RegisteredEpisode {
  episodeId: string;
  compositionId: string;
  timeline: CompiledEpisodeTimeline;
}

export const EPISODE_REGISTRY: RegisteredEpisode[] = [
${items}
];
`;

fs.writeFileSync(registryPath, content, 'utf8');
console.log(`[sync_registry] 已同步 ${entries.length} 部單集至 src/episodes/registry.ts`);
