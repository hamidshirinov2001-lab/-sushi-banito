/** Notes the restaurant still has to settle ("… təsdiqlənməlidir", "… əlavə edilməlidir") are for staff, not for customers. */
export const NOTE = /\s*\([^)]*(təsdiqlənməlidir|əlavə edilməlidir)[^)]*\)/i;
export const isUnsettled = (s: string) => NOTE.test(s);
