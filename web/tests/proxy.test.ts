import { proxy } from '@/proxy';

const repondre = (chemin: string) => proxy(new Request(`http://site.invalid${chemin}`));

it.each(['/', '/bureaux-a-paris/article', '/caf%C3%A9', '/100%25', '/bureaux?q=%E0%A4%A', `/${'a'.repeat(10_000)}`])('laisse passer %.40s', (chemin) => {
  expect(repondre(chemin)).toBeUndefined();
});

it.each(['/%E0%A4%A', '/%', '/bureaux/%zz', '/%FF'])('répond 404 à %s', (chemin) => {
  expect(repondre(chemin)?.status).toBe(404);
});
