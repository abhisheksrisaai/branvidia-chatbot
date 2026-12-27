"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useId, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Building2,
  Check,
  Link2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Unplug,
  X,
} from "lucide-react";
import type { GoogleProfile } from "@/contracts/google";
import { useConversation } from "@/features/chat/chat-provider";
import { useGoogleConnection } from "./google-provider";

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
  const issue = google.error || google.status?.issue?.message;
  return (
    <>
      {issue && (
        <div
          className="google-error"
          role="alert"
          aria-label="Google connection error"
        >
          <p>{issue}</p>
        </div>
      )}
      {google.notice && (
        <p className="google-notice" role="status">
          {google.notice}
        </p>
      )}
    </>
  );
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
        {demo ? "Fictional demo data" : "Live Google data"}
      </div>
      <h3>{heading}</h3>
      <h4>{profile.title}</h4>
      <p className="google-retrieved">
        {demo ? "No Google authorization · Example details" : retrievedAt}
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
        {demo
          ? "This profile is fictional and has not been retrieved from Google. "
          : "These are the details Google returned for the selected profile. "}
        Unavailable profile fields are shown without assumptions. Open Your report
        for analysis status and available review/photo recommendations.
      </p>
    </section>
  );
}

function ProfileChooser() {
  const google = useGoogleConnection();
  const demo = google.status?.connection === "demo";
  const chat = useConversation();
  const accountId = useId();
  const locationId = useId();
  const disabled = google.working || google.loading || chat.busy;
  return (
    <div className="google-profile-picker">
      <p>
        {demo
          ? "Choose a fictional demo account and profile to explore the flow. No Google account is connected."
          : "Choose a business account, then the Business Profile you want to review."}
      </p>
      {google.loading && (
        <p role="status">
          {demo
            ? "Loading demo profiles…"
            : "Loading your Google business accounts…"}
        </p>
      )}
      {google.accounts && google.accounts.length > 0 && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void google.selectProfile();
          }}
        >
          <div className="google-select-field">
            <label htmlFor={accountId}>
              {demo ? "Demo business account" : "Google business account"}
            </label>
            <select
              id={accountId}
              value={google.accountName}
              disabled={disabled}
              onChange={(event) =>
                void google.chooseAccount(event.target.value)
              }
            >
              <option value="">Choose an account</option>
              {google.accounts.map((account) => (
                <option value={account.name} key={account.name}>
                  {account.displayName}
                </option>
              ))}
            </select>
          </div>
          {!google.accountsComplete && (
            <p className="google-partial">
              Only part of your account list was returned. Refresh to check for
              more accounts.
            </p>
          )}
          {google.locationsLoading && (
            <p role="status">Loading your Business Profiles…</p>
          )}
          {google.locations && google.locations.length > 0 && (
            <div className="google-select-field">
              <label htmlFor={locationId}>
                {demo ? "Demo Business Profile" : "Business Profile"}
              </label>
              <select
                id={locationId}
                value={google.locationName}
                disabled={disabled || google.locationsLoading}
                onChange={(event) => google.setLocationName(event.target.value)}
              >
                <option value="">Choose a Business Profile</option>
                {google.locations.map((location) => (
                  <option value={location.name} key={location.name}>
                    {location.title}
                    {location.address ? ` — ${location.address}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
          {google.locations && google.locations.length === 0 && (
            <p className="google-empty">
              No Business Profiles were returned for this account. Choose
              another account, or check that you own or manage a profile.
            </p>
          )}
          {google.locations && !google.locationsComplete && (
            <p className="google-partial">
              Only part of your Business Profile list was returned. Refresh to
              check for more profiles.
            </p>
          )}
          <button
            className="button primary full"
            type="submit"
            disabled={
              disabled ||
              google.locationsLoading ||
              !google.locationName ||
              !chat.context.confirmed
            }
          >
            <Building2 size={15} aria-hidden="true" />
            {google.working
              ? "Loading profile…"
              : demo
                ? "Use this demo profile"
                : "Use this Business Profile"}
          </button>
        </form>
      )}
      {google.accounts && google.accounts.length === 0 && (
        <p className="google-empty">
          No Google business accounts were returned. Try another Google account,
          or keep chatting.
        </p>
      )}
      {!chat.context.confirmed && (
        <p className="google-data-note">
          Review and confirm your business details before choosing a profile.
        </p>
      )}
      <div className="google-secondary-actions">
        <button
          type="button"
          className="text-link"
          disabled={disabled}
          onClick={() => void google.reload()}
        >
          <RefreshCw size={13} aria-hidden="true" />
          {demo ? "Refresh demo profiles" : "Refresh Google profiles"}
        </button>
        <button
          type="button"
          className="text-link"
          disabled={disabled}
          onClick={() => void google.disconnect()}
        >
          <Unplug size={13} aria-hidden="true" />
          {demo ? "Exit demo" : "Disconnect Google"}
        </button>
      </div>
    </div>
  );
}

function DemoOption() {
  const google = useGoogleConnection();
  const chat = useConversation();
  return (
    <div className="google-demo-option">
      <button
        className="button outline full"
        disabled={
          google.loading ||
          google.working ||
          chat.busy ||
          !chat.context.confirmed
        }
        onClick={() => void google.useDemo()}
      >
        <Building2 size={15} aria-hidden="true" />
        Use demo profile
      </button>
      <p className="google-data-note">
        Explore realistic fictional records without connecting Google. Demo data
        does not describe your business.
      </p>
    </div>
  );
}

function GoogleDialog({
  trigger,
  liveOnly = false,
}: {
  trigger: ReactNode;
  liveOnly?: boolean;
}) {
  const google = useGoogleConnection();
  const chat = useConversation();
  const [open, setOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [showLiveConsent, setShowLiveConsent] = useState(false);
  const consentId = useId();
  const connected = google.status?.connection === "connected";
  const demo = google.status?.connection === "demo";
  const profileFlow = (connected || demo) && !liveOnly && !showLiveConsent;
  const reconnect = google.status?.connection === "reconnect_required";
  const eligible = chat.context.confirmed && !chat.busy && !chat.loading;
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) {
          setAgreed(false);
          setShowLiveConsent(false);
        }
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="modal google-consent-modal"
          onEscapeKeyDown={() => setAgreed(false)}
        >
          <Dialog.Title className="modal-title">
            Your Google connection
          </Dialog.Title>
          <Dialog.Description className="modal-description">
            You choose whether to connect. Your conversation stays available.
          </Dialog.Description>
          <div className="google-consent-body">
            <div className="google-permission-heading">
              <ShieldCheck size={27} aria-hidden="true" />
              <div>
                <h3>
                  {profileFlow
                    ? demo
                      ? "Explore a fictional profile"
                      : "Choose what to review"
                    : "Connect only when you’re ready"}
                </h3>
                <p>
                  {demo && profileFlow
                    ? "Fictional demo data · No Google authorization"
                    : "Optional access to a profile you own or manage."}
                </p>
              </div>
            </div>
            {profileFlow ? (
              <>
                <GoogleFeedback />
                {google.status?.selectedProfile && (
                  <ProfilePreview profile={google.status.selectedProfile} />
                )}
                <ProfileChooser />
                {demo && (
                  <button
                    className="button outline full"
                    disabled={google.working || google.loading}
                    onClick={() => setShowLiveConsent(true)}
                  >
                    Connect a real Google account
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                )}
              </>
            ) : (
              <>
                <p>
                  Continue on Google to choose an account and allow access to
                  your Business Profiles. After you return, you’ll choose the
                  profile whose business details you want to review.
                </p>
                <div className="google-permission-scope">
                  <h4>What Google will ask for</h4>
                  <p>
                    The <strong>business.manage</strong> permission can allow
                    management of Business Profiles. This assistant uses it only
                    to read your accounts and profile details. It won’t edit
                    your profile, publish posts or send review replies.
                  </p>
                </div>
                <p>
                  Connecting retrieves profile information. Review and photo
                  analysis runs separately when you choose Analyze in Your report. You can
                  disconnect and remove this conversation’s access at any time.
                </p>
                {!eligible && (
                  <p className="google-callout">
                    {chat.busy
                      ? "Wait for the current reply or stop it before connecting."
                      : "Review and confirm your business details before connecting Google."}
                  </p>
                )}
                {!google.loading && !google.status?.configured && (
                  <p className="google-callout">
                    Google connection needs setup. You can keep chatting. No
                    authorization has been requested.
                  </p>
                )}
                {reconnect && (
                  <p className="google-callout">
                    Your Google authorization needs to be renewed. Continue to
                    Google to reconnect.
                  </p>
                )}
                <GoogleFeedback />
                <label className="google-consent-checkbox" htmlFor={consentId}>
                  <input
                    id={consentId}
                    type="checkbox"
                    checked={agreed}
                    disabled={
                      !eligible ||
                      !google.status?.configured ||
                      google.working ||
                      google.loading
                    }
                    onChange={(event) => setAgreed(event.target.checked)}
                  />
                  <span>
                    I agree to connect my Google account for profile retrieval.
                  </span>
                </label>
                <button
                  className="button primary full"
                  disabled={
                    !agreed ||
                    !eligible ||
                    !google.status?.configured ||
                    google.working ||
                    google.loading
                  }
                  onClick={() => void google.connect()}
                >
                  <Link2 size={16} aria-hidden="true" />
                  {google.working ? "Opening Google…" : "Continue to Google"}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </button>
                {!demo && <DemoOption />}
                <Dialog.Close asChild>
                  <button
                    className="text-link google-modal-decline"
                    disabled={google.working || google.loading}
                    onClick={() => void google.decline()}
                  >
                    Keep chatting without Google
                  </button>
                </Dialog.Close>
              </>
            )}
            <p className="privacy-line">
              <LockKeyhole size={14} aria-hidden="true" />
              {demo && profileFlow
                ? "Demo data uses no Google account or authorization."
                : "Enter your Google password only on Google."}
            </p>
          </div>
          <Dialog.Close asChild>
            <button
              className="icon-button modal-close"
              aria-label="Close Google connection"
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
    <GoogleDialog
      trigger={
        <button className="button outline full">
          <Link2 size={16} aria-hidden="true" />
          About connecting Google
          <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      }
    />
  );
}

export function GoogleConnection({ inline = false }: { inline?: boolean }) {
  const google = useGoogleConnection();
  const chat = useConversation();
  const connected = google.status?.connection === "connected";
  const demo = google.status?.connection === "demo";
  const profileFlow = connected || demo;
  const reconnect = google.status?.connection === "reconnect_required";
  const profile = google.status?.selectedProfile;
  const declined = google.status?.consent === "declined" || chat.googleDeclined;
  const label = google.loading
    ? "Checking connection…"
    : reconnect
      ? "Reconnect needed"
      : demo
        ? "Fictional demo data"
        : profile
          ? "Profile selected"
          : connected
            ? "Google authorized"
            : "Not connected";
  if (inline) {
    return (
      <section
        className="google-inline"
        aria-label="Google connection in conversation"
      >
        <div>
          <p className="google-inline-title">
            {profile ? profile.title : "A closer look at your business"}
          </p>
          <p>
            {demo
              ? "Fictional demo data · No Google authorization"
              : profile
                ? "Your selected profile is ready to review."
                : declined
                  ? "You can keep chatting without Google."
                  : "Connect Google if you’d like to review your Business Profile."}
          </p>
        </div>
        <GoogleDialog
          trigger={
            <button className="button outline">
              {demo
                ? "Review demo profile"
                : connected
                  ? "Review Google connection"
                  : reconnect
                    ? "Reconnect Google"
                    : "Connect Google"}
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          }
        />
      </section>
    );
  }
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
          <h3>{demo ? "Demo Business Profile" : "Google Business Profile"}</h3>
          <span>{label}</span>
        </div>
        {connected ? (
          <ShieldCheck size={16} aria-hidden="true" />
        ) : (
          <LockKeyhole size={16} aria-hidden="true" />
        )}
      </div>
      <p>
        {demo
          ? "Fictional demo data · No Google authorization. This example profile does not describe your business."
          : connected
            ? "Google authorization and API access are separate. Choose a profile to retrieve its available details."
            : "Get a fuller picture of your presence, only with your permission."}
      </p>
      <GoogleFeedback />
      <GoogleInformation />
      {profileFlow ? (
        <>
          {profile && <ProfilePreview profile={profile} />}
          <ProfileChooser />
          {demo && (
            <GoogleDialog
              liveOnly
              trigger={
                <button
                  className="button outline full"
                  disabled={google.working || google.loading}
                >
                  Connect a real Google account
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              }
            />
          )}
        </>
      ) : (
        <>
          {!google.loading && !google.status?.configured && (
            <p className="google-setup-note">
              Google connection needs setup. You can keep chatting.
            </p>
          )}
          <DemoOption />
          {reconnect && (
            <GoogleDialog
              trigger={
                <button
                  className="button primary full"
                  disabled={chat.busy || !chat.context.confirmed}
                >
                  Reconnect Google
                </button>
              }
            />
          )}
          {chat.context.confirmed &&
            (declined ? (
              <p role="status">
                You can keep chatting without connecting Google.
              </p>
            ) : (
              <button
                className="text-link google-decline"
                disabled={google.working || google.loading}
                onClick={() => void google.decline()}
              >
                Continue without Google
              </button>
            ))}
          {google.error && (
            <button
              className="text-link"
              disabled={google.loading || google.working}
              onClick={() => void google.reload()}
            >
              Retry Google connection status
            </button>
          )}
        </>
      )}
    </section>
  );
}
