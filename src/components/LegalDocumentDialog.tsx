import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { ScrollArea } from "./ui/scroll-area";
import type { LegalDocument } from "../lib/legal-content";

interface LegalDocumentDialogProps {
  document: LegalDocument;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Shows the privacy policy or terms in the app, from the same text as the public pages. */
export function LegalDocumentDialog({ document, open, onOpenChange }: LegalDocumentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>{document.title}</DialogTitle>
          <DialogDescription>Last updated: {document.updated}</DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-[60vh] pr-4">
          <div className="space-y-6 text-sm">
            {document.sections.map(({ heading, blocks }) => (
              <section key={heading} className="space-y-2">
                <h3 className="font-semibold">{heading}</h3>
                {blocks.map((block, index) =>
                  typeof block === "string" ? (
                    <p key={index} className="text-muted-foreground leading-relaxed">{block}</p>
                  ) : (
                    <ul key={index} className="list-disc pl-5 text-muted-foreground space-y-1">
                      {block.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  )
                )}
              </section>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
