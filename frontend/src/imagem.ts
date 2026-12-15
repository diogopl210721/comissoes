/** Next.js importa imagens como objeto ({ src }); devolve sempre o endereço. */
export const urlImagem = (x: unknown): string => (typeof x === 'string' ? x : (x as { src?: string })?.src ?? '');
