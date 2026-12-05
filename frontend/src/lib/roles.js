export const homeFor=role=>({admin:'/admin',staff:'/moderation'}[role]||'/');
