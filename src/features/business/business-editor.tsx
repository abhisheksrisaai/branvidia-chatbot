"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { useState, useId } from "react";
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
export function BusinessEditor() {
  const chat = useConversation();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<BusinessContext>(chat.context);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const id = useId();
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (saving) return;
        if (value) {
          setValues(chat.context);
          setError("");
        }
        setOpen(value);
      }}
    >
      <Dialog.Trigger asChild>
        <button
          className="button outline full"
          disabled={chat.busy || chat.loading}
        >
          Review business details
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className="modal business-editor">
          <Dialog.Title className="modal-title">
            Your business, in your words.
          </Dialog.Title>
          <Dialog.Description className="modal-description">
            Review and correct these details before confirming. This does not
            connect Google or authorize an analysis.
          </Dialog.Description>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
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
                  onChange={(event) =>
                    setValues({ ...values, [name]: event.target.value })
                  }
                />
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
