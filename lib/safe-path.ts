/**
 * Keep redirects inside this site. Only a path such as "/messages?to=1" is
 * accepted; anything that could leave the site falls back to the home page.
 */
export function safeNextPath(value: string | null | undefined, fallback = '/'): string {
    if (!value || !value.startsWith('/')) return fallback;
    // "//host" and "/\host" can be read as another site.
    if (value.startsWith('//') || value.includes('\\')) return fallback;
    // Browsers drop tabs and line breaks, which could hide a second slash.
    if ([...value].some((character) => character.charCodeAt(0) < 32)) return fallback;
    return value;
}
