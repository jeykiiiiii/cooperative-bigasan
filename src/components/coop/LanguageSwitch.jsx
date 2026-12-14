import { useT, LANGUAGES } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function LanguageSwitch({ className }) {
  const { lang, setLang } = useT();
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-white p-0.5",
        className
      )}
      role="group"
      aria-label="Language"
    >
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code)}
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
            lang === l.code
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
          aria-pressed={lang === l.code}
        >
          {l.code === "en" ? "EN" : "FIL"}
        </button>
      ))}
    </div>
  );
}