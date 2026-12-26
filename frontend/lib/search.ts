// Lowercase and strip Vietnamese diacritics so "hoi thao" matches "Hội thảo".
export const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase();

export const matches = (text: string, query: string) => fold(text).includes(fold(query.trim()));
