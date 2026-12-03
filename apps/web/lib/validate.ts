// The design's field rules, with its error copy.
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const normalPhone = (v: string) => v.replace(/[\s-]/g, '').replace(/^\+?62/, '0');
export const isPhone = (v: string) => /^08\d{8,11}$/.test(normalPhone(v));
export const isZip = (v: string) => /^\d{5}$/.test(v.trim());
export const passwordRules = (v: string) => ({ len: v.length >= 8, mix: /[a-z]/i.test(v) && /\d/.test(v) });

export const emailError = (v: string) => (!v.trim() ? 'Isi email dulu.' : !isEmail(v.trim()) ? 'Format email belum benar.' : '');
export const phoneError = (v: string) => (!v.trim() ? 'Isi nomor HP dulu.' : !isPhone(v) ? 'Nomor HP diawali 08, 10–13 angka.' : '');
