import { createContext, useContext, useEffect, useState } from "react";
import i18n from "@/i18n";
import { readGuestLocale, writeGuestLocale, type GuestLocale } from "@/i18n/guestLocale";
import { fetchSettings, updateLocale } from "@/services/userSettingsService";

type Locale = GuestLocale;

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => Promise<void>;
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);

/**
 * Applies the language saved in the account.
 *
 * It also remembers that language on this device, so the next visit starts in the right language
 * instead of showing another one while the settings load.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readGuestLocale);

  useEffect(() => {
    fetchSettings()
      .then((settings) => {
        if (!settings?.locale) return;
        const saved = settings.locale as Locale;
        setLocaleState(saved);
        writeGuestLocale(saved);
        void i18n.changeLanguage(saved);
      })
      .catch(() => {
        // Keep the language the app started with when the settings cannot be loaded.
      });
  }, []);

  async function setLocale(next: Locale) {
    setLocaleState(next);
    writeGuestLocale(next);
    await Promise.all([i18n.changeLanguage(next), updateLocale(next)]);
  }

  return (
    <LanguageContext.Provider value={{ locale, setLocale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}
