"use client";

import { TEAM } from "@/config/team";
import { Emoji } from "./icons";
import { useLanguage } from "./LanguageProvider";

/** The builders, each with the ways to reach them. */
export function TeamLinks({ linkClass, nameClass }: { linkClass: string; nameClass: string }) {
  const { t } = useLanguage();
  return (
    <ul className="space-y-3">
      {TEAM.map(({ name, email, linkedIn }) => (
        <li key={name}>
          <p translate="no" className={nameClass}>
            {name}
          </p>
          <div className="flex flex-wrap gap-x-5">
            {email && (
              <a href={`mailto:${email}`} className={linkClass}>
                <Emoji>✉️</Emoji>
                {t("emailLabel")}
                <span translate="no" className="sr-only">: {name}</span>
              </a>
            )}
            <a href={linkedIn} target="_blank" rel="noopener noreferrer" className={linkClass}>
              <span aria-hidden="true" className="rounded-sm bg-white px-1 text-xs leading-4 font-black text-leaf">
                in
              </span>
              LinkedIn
              <span translate="no" className="sr-only">: {name}</span>
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}
