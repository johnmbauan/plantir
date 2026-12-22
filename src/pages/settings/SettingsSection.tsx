import type { ReactNode } from "react";
import { useId } from "react";
import "./SettingsPage.css";

interface Props {
  title: string;
  description?: string;
  /** Shown under the description, such as whether the section's last change was saved. */
  status?: ReactNode;
  children: ReactNode;
}

/** Lays out one part of Settings: its name and purpose on the left, its controls on the right. */
export default function SettingsSection({ title, description, status, children }: Props) {
  const titleId = useId();
  return (
    <section className="settings-section" aria-labelledby={titleId}>
      <div className="settings-section__intro">
        <h2 id={titleId} className="settings-section__title">{title}</h2>
        {description && <p className="settings-section__description">{description}</p>}
        {status}
      </div>
      <div className="settings-section__body">{children}</div>
    </section>
  );
}
