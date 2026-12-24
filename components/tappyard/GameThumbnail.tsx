import Image from 'next/image';
import { Zap } from 'lucide-react';

interface GameThumbnailProps {
  id: string;
  title: string;
  className?: string;
  variant?: 'card' | 'avatar';
  priority?: boolean;
}

const THUMB_ID_ALIASES: Record<string, string> = {
  '2048': '2048-puzzle',
  'block-zen': 'color-zen',
  'cyber-dash': 'quick-tap',
  cupcake: 'cupcake-2048',
};

const KNOWN_GAME_THUMBS = new Set([
  'wildhatch',
  'jelly-bounce',
  'belt-sort',
  'neon-ricochet',
  'void-feast',
  'bendroom',
  'jam-out',
  'tension',
  'patang',
  'gyroglide',
  'project-mender',
  'slip-shatter',
  'clutch-master',
  'pop-cascade',
  'wheelie-bloom',
  '2048-puzzle',
  'cupcake-2048',
  'color-zen',
  'quick-tap',
]);

export default function GameThumbnail({
  id,
  title,
  className = 'w-full h-full',
  variant = 'card',
  priority = false,
}: GameThumbnailProps) {
  const canonicalId = THUMB_ID_ALIASES[id] ?? id;

  if (KNOWN_GAME_THUMBS.has(canonicalId)) {
    const isAvatar = variant === 'avatar';
    const src = `/games/${canonicalId}/${isAvatar ? 'avatar' : 'thumb'}.webp`;
    const width = isAvatar ? 112 : 640;
    const height = isAvatar ? 112 : 400;

    return (
      <div className={`relative overflow-hidden bg-[#0B0F19] ${className}`}>
        <Image
          unoptimized
          src={src}
          alt={`${title} game preview`}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : undefined}
          draggable={false}
          className="block w-full h-full object-cover select-none transition-transform duration-300 group-hover/card:scale-[1.04]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-violet-900 via-fuchsia-900 to-purple-950 ${className}`}
    >
      <div className="text-center p-4 z-[2]">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-white/10 flex items-center justify-center mb-2 shadow-inner border border-white/20 transition-transform duration-300 group-hover/card:scale-110">
          <Zap className="w-6 h-6 text-fuchsia-300" />
        </div>
        <div className="text-xs font-bold text-white/90 tracking-wider uppercase">{title}</div>
      </div>
    </div>
  );
}
