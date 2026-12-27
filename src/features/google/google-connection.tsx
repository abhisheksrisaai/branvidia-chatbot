"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Building2,
  RefreshCw,
  Unplug,
  X,
} from "lucide-react";
import type { GoogleProfile } from "@/contracts/google";
import { useConversation } from "@/features/chat/chat-provider";
import { useGoogleConnection } from "./google-provider";
import { googleCustomerError } from "./customer-errors";
import styles from "./connection.module.css";
function safeLink(value: string | null): string | undefined {
  if (!value) return;
  try {
    const url = new URL(value);
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    // Unusable profile links remain plain profile data, never navigation targets.
  }
}

function GoogleFeedback() {
  const google = useGoogleConnection();
  const detail = google.error || google.status?.issue?.message;
  return detail ? (
    <div
      className="google-error"
      role="alert"
      aria-label="Google connection error"
    >
      <p>{googleCustomerError(google.status?.issue?.code, detail)}</p>
      <details>
        <summary>Technical details</summary>
        <p>{detail}</p>
      </details>
    </div>
  ) : null;
}
function ProfilePreview({ profile }: { profile: GoogleProfile }) {
  const demo = profile.source === "demo";
  const heading = demo ? "Demo profile details" : "Profile details from Google";
  const unavailable = demo
    ? "Not included in this demo"
    : "Not returned by Google";
  const website = safeLink(profile.website);
  const maps = safeLink(profile.mapsUrl);
  const time = new Date(profile.retrievedAt);
  const retrievedAt = Number.isNaN(time.getTime())
    ? "Retrieval time unavailable"
    : `Retrieved ${time.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`;
  return (
    <section className="google-profile" aria-label={heading}>
      <div className="google-profile-source">
        <Check size={13} aria-hidden="true" />{" "}
        {demo ? "Demo data" : "Live Google data"}
      </div>
      <h3>{heading}</h3>
      <h4>{profile.title}</h4>
      <p className="google-retrieved">
        {demo ? "Fictional sample · No sign-in" : retrievedAt}
      </p>
      <dl className="google-profile-fields">
        <div>
          <dt>Primary category</dt>
          <dd>{profile.category || unavailable}</dd>
        </div>
        <div>
          <dt>Address or service location</dt>
          <dd>{profile.address || unavailable}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{profile.phone || unavailable}</dd>
        </div>
        <div>
          <dt>Website</dt>
          <dd>
            {website ? (
              <a href={website} target="_blank" rel="noreferrer">
                {profile.website}
                <ArrowUpRight size={12} aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              unavailable
            )}
          </dd>
        </div>
        <div>
          <dt>Description</dt>
          <dd>{profile.description || unavailable}</dd>
        </div>
        <div>
          <dt>Regular hours</dt>
          <dd>
            {profile.hours.length ? (
              <ul>
                {profile.hours.map((hours, index) => (
                  <li key={`${hours}-${index}`}>{hours}</li>
                ))}
              </ul>
            ) : (
              unavailable
            )}
          </dd>
        </div>
      </dl>
      {maps && !demo && (
        <a
          className="text-link google-maps-link"
          href={maps}
          target="_blank"
          rel="noreferrer"
        >
          View on Google Maps <ArrowUpRight size={13} aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      <p className="google-data-note">
        Open Your report for analysis status and recommendations.
      </p>
    </section>
  );
}

function ProfileChooser() {
  const google = useGoogleConnection();
  const chat = useConversation();
  const demo = google.status?.connection === "demo";
  const disabled = google.working || google.loading || chat.busy;
  const reason = !chat.context.confirmed
    ? "Confirm your business details first."
    : chat.busy
      ? "Stop the current reply to choose a profile."
      : google.loading || google.working || google.locationsLoading
        ? "Loading your profiles…"
        : !google.locationName
          ? "Choose a profile to continue."
          : "";
  return (
    <div className="google-profile-picker">
      {google.accounts && google.accounts.length > 1 && (
        <fieldset className={styles.group} disabled={disabled}>
          <legend>Choose a business account</legend>
          {google.accounts.map((account) => (
            <label className={styles.card} key={account.name}>
              <input
                type="radio"
                name="business-account"
                checked={google.accountName === account.name}
                onChange={() => void google.chooseAccount(account.name)}
              />
              <span>
                <strong>{account.displayName}</strong>
                <span className={styles.badge}>{demo ? "Demo" : "Live"}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {google.loading && <p role="status">Loading your profiles…</p>}
      {google.accounts?.length === 1 && (
        <p className="google-data-note">
          Business account: {google.accounts[0].displayName}
        </p>
      )}
      {google.accounts && !google.accountsComplete && (
        <p className="google-partial">
          Only part of your account list was returned. Refresh to check for more
          accounts.
        </p>
      )}
      {google.locationsLoading && (
        <p role="status">Loading your Business Profiles…</p>
      )}
      {!!google.locations?.length && (
        <fieldset
          className={styles.group}
          disabled={disabled || google.locationsLoading}
        >
          <legend>Choose a Business Profile</legend>
          {google.locations.map((location) => (
            <label className={styles.card} key={location.name}>
              <input
                type="radio"
                name="business-profile"
                checked={google.locationName === location.name}
                onChange={() => google.setLocationName(location.name)}
              />
              <Building2
                className={styles.avatar}
                size={28}
                aria-hidden="true"
              />
              <span>
                <strong>{location.title}</strong>
                <span className={styles.badge}>{demo ? "Demo" : "Live"}</span>
                <span>
                  {location.category ||
                    (google.status?.selectedProfile?.name === location.name
                      ? google.status.selectedProfile.category
                      : null) ||
                    "Category unavailable"}
                </span>
                <span>{location.address || "Address not supplied"}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {google.locations?.length === 0 && (
        <p className="google-empty">
          No Business Profiles were returned for this account. Choose another
          account, or check that you own or manage a profile.
        </p>
      )}
      {google.locations && !google.locationsComplete && (
        <p className="google-partial">
          Only part of your Business Profile list was returned. Refresh to check
          for more profiles.
        </p>
      )}
      {google.accounts?.length === 0 && (
        <p className="google-empty">
          No business accounts were found. Try another Google account, explore
          the demo, or keep chatting.
        </p>
      )}
      {!!google.accounts?.length && (
        <>
          <button
            className="button primary full"
            disabled={
              disabled ||
              google.locationsLoading ||
              !google.locationName ||
              !chat.context.confirmed
            }
            onClick={() => void google.selectProfile()}
          >
            {google.working
              ? "Loading profile…"
              : demo
                ? "Use this demo profile"
                : "Use this Business Profile"}
          </button>
          {reason && <p className="google-data-note">{reason}</p>}
        </>
      )}
      <div className="google-secondary-actions">
        <button
          className="text-link"
          disabled={disabled}
          onClick={() => void google.reload()}
        >
          <RefreshCw size={13} />
          {demo ? "Refresh demo profiles" : "Refresh Google profiles"}
        </button>
        <button
          className="text-link"
          disabled={disabled}
          onClick={() => void google.disconnect()}
        >
          <Unplug size={13} />
          {demo ? "Exit demo" : "Disconnect Google"}
        </button>
      </div>
    </div>
  );
}
export function GoogleDialogHost() {
  const google = useGoogleConnection();
  const chat = useConversation();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<"live" | "demo" | null>(null);
  const [agreed, setAgreed] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const connected = ["connected", "demo"].includes(
    google.status?.connection || "",
  );
  useEffect(() => {
    const show = () => {
      previousFocus.current = document.activeElement as HTMLElement;
      setChoice(null);
      setAgreed(false);
      setOpen(true);
    };
    const selected = () => setOpen(false);
    window.addEventListener("branvidia:connect-google", show);
    window.addEventListener("branvidia:profile-selected", selected);
    return () => {
      window.removeEventListener("branvidia:connect-google", show);
      window.removeEventListener("branvidia:profile-selected", selected);
    };
  }, []);
  const busy = google.loading || google.working || chat.busy || chat.loading;
  const eligible = chat.context.confirmed && !busy;
  const reason = !chat.context.confirmed
    ? "Confirm your business details first."
    : chat.busy
      ? "Stop the current reply to connect."
      : busy
        ? "Checking your connection…"
        : !choice
          ? "Choose your real profile or demo data."
          : choice === "live" && !google.status?.configured
            ? "Google sign-in isn't configured here. Choose Demo data to explore."
            : choice === "live" && !agreed
              ? "Agree to the Google connection before continuing."
              : "";
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!google.working) setOpen(value);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="modal google-consent-modal"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            previousFocus.current?.focus();
          }}
        >
          <Dialog.Title className="modal-title">
            Your Google connection
          </Dialog.Title>
          <Dialog.Description className="modal-description">
            Choose what to explore. Google connection is optional; your
            conversation stays available.
          </Dialog.Description>
          <div className="google-consent-body">
            {connected && !choice ? (
              <>
                <GoogleFeedback />
                {google.status?.selectedProfile ? (
                  <>
                    <ProfilePreview profile={google.status.selectedProfile} />
                    <p>
                      Your profile is selected. Open Your report to view
                      progress, start analysis or read its findings.
                    </p>
                  </>
                ) : (
                  <ProfileChooser />
                )}
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() =>
                    setChoice(
                      google.status?.connection === "demo" ? "live" : "demo",
                    )
                  }
                >
                  Choose another source
                </button>
              </>
            ) : (
              <>
                <fieldset className={styles.group}>
                  <legend>Choose a profile source</legend>
                  <label className={styles.card}>
                    <input
                      type="radio"
                      name="profile-source"
                      value="live"
                      checked={choice === "live"}
                      onChange={() => {
                        setChoice("live");
                        setAgreed(false);
                      }}
                    />
                    <span>
                      <strong>Your real Google profile</strong>
                      <span>
                        Sign in with Google to review a profile you manage. This
                        app only reads information.
                      </span>
                    </span>
                  </label>
                  <label className={styles.card}>
                    <input
                      type="radio"
                      name="profile-source"
                      value="demo"
                      checked={choice === "demo"}
                      onChange={() => {
                        setChoice("demo");
                        setAgreed(false);
                      }}
                    />
                    <span>
                      <strong>Demo data</strong>
                      <span>
                        Explore a fictional sample without signing in. It does
                        not describe your business.
                      </span>
                    </span>
                  </label>
                </fieldset>
                {choice === "live" && (
                  <>
                    <p>
                      Google may ask for broad permission to manage Business
                      Profiles. This assistant uses that permission only to read
                      profile information, reviews and available photos. It does
                      not edit profiles, publish posts or send replies.
                    </p>
                    <label className="google-consent-checkbox">
                      <input
                        type="checkbox"
                        checked={agreed}
                        disabled={!eligible || !google.status?.configured}
                        onChange={(event) => setAgreed(event.target.checked)}
                      />
                      <span>
                        I agree to connect my Google account for profile
                        retrieval.
                      </span>
                    </label>
                  </>
                )}
                <GoogleFeedback />
                <button
                  className="button primary full"
                  disabled={
                    !eligible ||
                    !choice ||
                    (choice === "live" &&
                      (!agreed || !google.status?.configured))
                  }
                  onClick={async () => {
                    if (connected) {
                      await google.disconnect();
                      return;
                    }
                    if (choice === "live") await google.connect();
                    else if (choice === "demo") {
                      await google.useDemo();
                      setChoice(null);
                    }
                  }}
                >
                  {google.working
                    ? "Connecting…"
                    : connected
                      ? "Disconnect current source to continue"
                      : "Continue"}
                </button>
                {reason && <p className="google-data-note">{reason}</p>}
              </>
            )}
            <button
              className="text-link"
              disabled={google.working}
              onClick={() => {
                if (choice) {
                  setChoice(null);
                  setAgreed(false);
                } else setOpen(false);
              }}
            >
              Back
            </button>
          </div>
          <Dialog.Close asChild>
            <button
              className="icon-button modal-close"
              aria-label="Close Google connection"
              disabled={google.working}
            >
              <X size={20} />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function GoogleInformation() {
  return (
    <button
      className="button outline full"
      onClick={() =>
        window.dispatchEvent(new Event("branvidia:connect-google"))
      }
    >
      Connect Google
    </button>
  );
}
export function GoogleConnection({ inline = false }: { inline?: boolean }) {
  const google = useGoogleConnection();
  const demo = google.status?.connection === "demo";
  const profile = google.status?.selectedProfile;
  if (inline) return null;
  return (
    <section
      className="connection-card google-connection"
      aria-label="Google Business Profile connection"
    >
      <div className="connection-title">
        <span className="google-letter" aria-hidden="true">
          G
        </span>
        <div>
          <h3>Google Business Profile</h3>
          <span>
            {google.loading
              ? "Checking connection…"
              : demo
                ? "Demo data"
                : google.status?.connection === "connected"
                  ? "Google connected"
                  : google.status?.connection === "reconnect_required"
                    ? "Reconnect needed"
                    : "Optional connection"}
          </span>
        </div>
      </div>
      <GoogleFeedback />
      {profile ? (
        <ProfilePreview profile={profile} />
      ) : google.status?.connection === "connected" || demo ? (
        <p>Choose a profile using the next-action bar.</p>
      ) : (
        <p>Use the next-action bar to connect Google or explore demo data.</p>
      )}
    </section>
  );
}
