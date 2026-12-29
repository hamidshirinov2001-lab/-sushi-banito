/* Shared by the server-rendered layout and the client code in theme.ts. */
export const KEY = 'banito-theme';
/** pages designed dark (homepage, 3D box builder, admin panel): they do not follow the theme */
export const ALWAYS_DARK = '^/($|builder|admin)';

/** Runs in <head> before the first paint. Same rules as `preferred` in theme.ts. */
export const THEME_SCRIPT = `(function(){var t='light';try{var s=localStorage.getItem('${KEY}');t=s==='light'||s==='dark'?s:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){}if(new RegExp('${ALWAYS_DARK}').test(location.pathname))t='dark';document.documentElement.setAttribute('data-theme',t);if(!/^\\/admin/.test(location.pathname))document.documentElement.setAttribute('data-site','')})()`;
