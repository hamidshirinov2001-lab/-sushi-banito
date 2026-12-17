import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sushi Banito',
    short_name: 'Banito',
    description: 'Sushi çatdırılması Bakı',
    start_url: '/',
    display: 'standalone',
    background_color: '#141516',
    theme_color: '#141516',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
