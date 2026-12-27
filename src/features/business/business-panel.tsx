"use client";
import { ShieldCheck } from "lucide-react";
import { businessFields } from "@/content/company";
import { useConversation } from "@/features/chat/chat-provider";
import { BusinessEditor } from "./business-editor";
import { GoogleConnection } from "@/features/google/google-connection";
export { GoogleInformation } from "@/features/google/google-connection";
export function BusinessPanel({ expanded = false }: { expanded?: boolean }) {
  const { context } = useConversation();
  const keys = [
    "businessName",
    "category",
    "offer",
    "audience",
    "goals",
  ] as const;
  return (
    <div
      className={
        expanded ? "business-content" : "business-content side-content"
      }
    >
      <div className="panel-heading">
        <span className="eyebrow">YOUR BUSINESS, IN FOCUS</span>
        <h2>
          A little context.
          <br />A better perspective.
        </h2>
        <p>
          {context.confirmed
            ? "Your details are confirmed. You can edit them any time."
            : "Details from your conversation appear here for you to review and confirm."}
        </p>
      </div>
      <dl className="business-fields">
        {businessFields.map((field, index) => (
          <div key={field}>
            <dt>{field}</dt>
            <dd>{context[keys[index]] || "Not provided yet"}</dd>
          </div>
        ))}
      </dl>
      <BusinessEditor />
      {context.confirmed && (
        <p className="confirmation-label" role="status">
          Business details confirmed
        </p>
      )}
      <GoogleConnection />
      <p className="privacy-line">
        <ShieldCheck size={15} /> You decide what to share.
      </p>
    </div>
  );
}
