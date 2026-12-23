/**
 * Holds the translate function that helpers outside components take. It fits i18next's `t`, and a
 * small stand-in in tests.
 */
export type Translate = (key: string, options?: Record<string, unknown>) => string;
