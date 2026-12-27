"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { useState, useId, useEffect, useRef, useLayoutEffect } from "react";
import { X, Check } from "lucide-react";
import { useConversation } from "@/features/chat/chat-provider";
import type { BusinessContext } from "@/contracts/chat";
const fields = [
  ["businessName", "Business name", 160],
  ["category", "Business category", 160],
  ["offer", "Products or services", 1000],
  ["audience", "Target audience", 1000],
  ["goals", "Business goals", 1000],
] as const;
type Field = (typeof fields)[number][0];
export function BusinessEditor({
  showTrigger = true,
}: {
  showTrigger?: boolean;
}) {
  const chat = useConversation();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<BusinessContext>(chat.context);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<Partial<Record<Field, string>>>({});
  const context = useRef(chat.context);
  useLayoutEffect(() => {
    context.current = chat.context;
  }, [chat.context]);
  const returnFocus = useRef<HTMLElement | null>(null);
  const id = useId();
  function changeOpen(value: boolean) {
    if (saving) return;
    if (value) {
      setValues(context.current);
      setError("");
      setInvalid({});
      returnFocus.current = document.activeElement as HTMLElement;
    }
    setOpen(value);
  }
  useEffect(() => {
    if (showTrigger) return;
    const show = () => {
      setValues(context.current);
      setError("");
      setInvalid({});
      returnFocus.current = document.activeElement as HTMLElement;
      setOpen(true);
    };
    window.addEventListener("branvidia:review-business", show);
    return () => window.removeEventListener("branvidia:review-business", show);
  }, [showTrigger]);
  const disabled = chat.busy || chat.loading;
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      {showTrigger && (
        <>
          <Dialog.Trigger asChild>
            <button className="button outline full" disabled={disabled}>
              Review business details
            </button>
          </Dialog.Trigger>
          {disabled && (
            <p className="privacy-line">
              {chat.busy
                ? "Stop the current reply to review details."
                : "Loading your business details…"}
            </p>
          )}
        </>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="modal business-editor"
          onCloseAutoFocus={(event) => {
            if (!showTrigger) {
              event.preventDefault();
              returnFocus.current?.focus();
            }
          }}
        >
          <Dialog.Title className="modal-title">
            Your business, in your words.
          </Dialog.Title>
          <Dialog.Description className="modal-description">
            Review and correct these details before confirming. Google
            connection stays optional.
          </Dialog.Description>
          {chat.context.confirmed && (
            <p className="google-callout">
              Editing will un-confirm your details and may require choosing your
              profile again. Confirm the updated details to continue.
            </p>
          )}
          <form
            noValidate
            onSubmit={async (event) => {
              event.preventDefault();
              const errors: Partial<Record<Field, string>> = {};
              for (const [name, label] of fields)
                if (!values[name].trim())
                  errors[name] = `${label} is required.`;
              setInvalid(errors);
              const first = fields.find(([name]) => errors[name]);
              if (first) {
                document.getElementById(`${id}-${first[0]}`)?.focus();
                return;
              }
              setSaving(true);
              setError("");
              try {
                await chat.saveContext(values);
                setOpen(false);
              } catch (cause) {
                setError(
                  cause instanceof Error
                    ? cause.message
                    : "Could not save your details.",
                );
              } finally {
                setSaving(false);
              }
            }}
          >
            {fields.map(([name, label, max]) => (
              <div className="form-field" key={name}>
                <label htmlFor={`${id}-${name}`}>{label}</label>
                <input
                  id={`${id}-${name}`}
                  value={values[name]}
                  required
                  maxLength={max}
                  disabled={saving}
                  aria-invalid={!!invalid[name]}
                  aria-describedby={
                    invalid[name] ? `${id}-${name}-error` : undefined
                  }
                  onChange={(event) => {
                    setValues({ ...values, [name]: event.target.value });
                    setInvalid((previous) => ({
                      ...previous,
                      [name]: undefined,
                    }));
                  }}
                />
                {invalid[name] && (
                  <p id={`${id}-${name}-error`} className="form-error">
                    {invalid[name]}
                  </p>
                )}
              </div>
            ))}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="button primary full"
              disabled={saving || chat.busy}
            >
              <Check size={16} />
              {saving ? "Saving…" : "Confirm business details"}
            </button>
            {(saving || chat.busy) && (
              <p className="privacy-line">
                {saving
                  ? "Saving your confirmed details…"
                  : "Stop the current reply to confirm details."}
              </p>
            )}
          </form>
          <Dialog.Close asChild>
            <button
              className="icon-button modal-close"
              disabled={saving}
              aria-label="Close dialog"
            >
              <X size={20} />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
