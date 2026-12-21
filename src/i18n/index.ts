import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { readGuestLocale } from "./guestLocale";
import en from "./locales/en.json";
import it from "./locales/it.json";

// Tells browsers and screen readers which language the page is in, now and after each change.
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    it: { translation: it },
  },
  lng: readGuestLocale(),
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
