"use client";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { ArrowUpRight, MessageCircle, X } from "lucide-react";
import { Conversation } from "./conversation";
export function ChatWidget() {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button className="widget-launcher">
          <MessageCircle size={20} />
          <span>Let’s talk about your business</span>
          <span className="launcher-plus" aria-hidden="true">
            +
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className="chat-widget">
          <div className="chat-widget-header">
            <div>
              <Dialog.Title>Branvidia assistant</Dialog.Title>
              <Dialog.Description>
                Business discovery · AI conversation
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button className="icon-button" aria-label="Close dialog">
                <X size={20} />
              </button>
            </Dialog.Close>
          </div>
          <Conversation compact />
          <Dialog.Close asChild>
            <Link href="/workspace" className="widget-expand">
              Expand conversation <ArrowUpRight size={15} />
            </Link>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
