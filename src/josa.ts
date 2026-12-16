// 받침에 따라 조사를 고른다. josa('도마뱀', '은/는') → '도마뱀은'
export function josa(word: string, pair: '은/는' | '이/가' | '을/를' | '과/와' | '으로/로'): string {
  const last = word.charCodeAt(word.length - 1);
  const isHangul = last >= 0xac00 && last <= 0xd7a3;
  const jong = isHangul ? (last - 0xac00) % 28 : 0;
  const [withBatchim, without] = pair.split('/');
  if (pair === '으로/로') return word + (jong === 0 || jong === 8 ? without : withBatchim);
  return word + (jong > 0 ? withBatchim : without);
}
