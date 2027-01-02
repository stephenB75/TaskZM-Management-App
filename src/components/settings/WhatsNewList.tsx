import React from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../ui/accordion';
import { getWhatsNewReleases } from '../../lib/version';

const RELEASES = getWhatsNewReleases();

/** Release notes by version, with only the newest one open. */
export function WhatsNewList() {
  return (
    <Accordion type="multiple" defaultValue={[RELEASES[0].version]} className="w-full">
      {RELEASES.map((release) => (
        <AccordionItem key={release.version} value={release.version}>
          <AccordionTrigger className="py-3 hover:no-underline">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{release.name}</span>
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                Version {release.version} · {release.date}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <ul className="list-disc space-y-2 pl-4 text-sm leading-relaxed text-muted-foreground">
              {release.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
