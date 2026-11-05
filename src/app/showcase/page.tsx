"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

/* -------------------------------------------------------------------------- */
/*  Imagery                                                                   */
/* -------------------------------------------------------------------------- */

const photo = (id: string, width = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=82`;

const IMG = {
  banner: photo("1445205170230-053b83016050", 1800),
  mara: photo("1494790108377-be9c29b29330", 240),
  juno: photo("1534528741775-53994a69daeb", 200),
  mia: photo("1517841905240-472988babdf9", 200),
  lea: photo("1524504388940-b1c1722653e1", 200),
  noor: photo("1531123897727-8f129e1688ce", 200),
  elias: photo("1506794778202-cad84cf45f1d", 200),
  noa: photo("1487412720507-e7ab37603c6f", 200),
  atelier: photo("1441986300917-64674bd600d8", 200),
  p1: photo("1490481651871-ab68de25d43d"),
  p2: photo("1539109136881-3be0616acf4b"),
  p3: photo("1515886657613-9f3515b0c78f"),
  p4: photo("1485968579580-b6d095142e6e"),
  p5: photo("1469334031218-e382a71b716b"),
  p6: photo("1496747611176-843222e1e57c"),
  p7: photo("1483985988355-763728e1935b"),
  p8: photo("1509631179647-0177331693ae"),
  p9: photo("1529139574466-a303027c1d8b"),
  p10: photo("1487222477894-8943e31ef7b2"),
  p11: photo("1551028719-00167b16eac5"),
  p12: photo("1539533018447-63fcce2678e3"),
  detail: photo("1523381210434-271e8be1f52b"),
  fabric: photo("1558769132-cb1aea458c5e"),
  street: photo("1515372039744-b8f02a3ae446"),
  studio: photo("1503342217505-b0a15ec3261c"),
  editorial: photo("1525507119028-ed4c629a60a3"),
  mood: photo("1485231183945-fffde7cc051e"),
  bag: photo("1584917865442-de89df76afd3"),
  shoe: photo("1549298916-b41d501d3772"),
  coat: photo("1591047139829-d91aecb6caea"),
};

/* -------------------------------------------------------------------------- */
/*  Types and data                                                            */
/* -------------------------------------------------------------------------- */

type Person = {
  name: string;
  handle: string;
  avatar: string;
  note?: string;
};

const PEOPLE = {
  mara: { name: "Mara Ålund", handle: "@maraalund", avatar: IMG.mara, note: "Copenhagen" },
  juno: { name: "Juno Marlow", handle: "@junomarlow", avatar: IMG.juno, note: "Stylist" },
  mia: { name: "Mia Chen", handle: "@miachen", avatar: IMG.mia, note: "Editor" },
  lea: { name: "Léa Roux", handle: "@learoux", avatar: IMG.lea, note: "Paris" },
  noor: { name: "Noor Haddad", handle: "@noorhaddad", avatar: IMG.noor, note: "Designer" },
  elias: { name: "Elias Rye", handle: "@eliasrye", avatar: IMG.elias, note: "Writer" },
  noa: { name: "Noa Bloom", handle: "@noabloom", avatar: IMG.noa, note: "Paris" },
  atelier: { name: "Atelier Nord", handle: "@ateliernord", avatar: IMG.atelier, note: "Paris" },
} satisfies Record<string, Person>;

type Reposter = {
  person: Person;
  time: string;
  caption: string;
};

const REPOSTERS: Reposter[] = [
  {
    person: PEOPLE.juno,
    time: "12m",
    caption: "That back seam is doing all the talking. I need to see this one in motion.",
  },
  {
    person: PEOPLE.mia,
    time: "38m",
    caption: "Already saved three ways to style it. The proportions are unreal.",
  },
  {
    person: PEOPLE.lea,
    time: "1h",
    caption: "Exactly the kind of quiet piece that stays in a wardrobe for years.",
  },
  {
    person: PEOPLE.noor,
    time: "2h",
    caption: "",
  },
];

type CardItem = {
  key: string;
  title: string;
  image?: string;
  text?: string;
  caption?: string;
  source?: string;
  meta?: string;
  reposters?: number;
};

const PROFILE_POSTS: CardItem[] = [
  { key: "pp-1", title: "Look 014 — The long line", image: IMG.p1, reposters: 3 },
  { key: "pp-2", title: "Atelier, 08:12", image: IMG.p2 },
  { key: "pp-3", title: "Wool and light", image: IMG.p3, reposters: 2 },
  { key: "pp-4", title: "Backstage, Rue de Turenne", image: IMG.p4, reposters: 4 },
  { key: "pp-5", title: "A study in grey", image: IMG.p5 },
  { key: "pp-6", title: "The archive edit", image: IMG.p6, reposters: 1 },
  { key: "pp-7", title: "Sunday uniform", image: IMG.p7 },
  {
    key: "pp-8",
    title: "Notes on restraint",
    text: "Restraint is a form of confidence. The rest is noise.",
    reposters: 2,
  },
];

const PROFILE_SAVED: CardItem[] = [
  { key: "sv-1", title: "Copenhagen street style", image: IMG.street },
  { key: "sv-2", title: "The sculpted sleeve", image: IMG.studio },
  { key: "sv-3", title: "Pleats, in motion", image: IMG.p9 },
  { key: "sv-4", title: "A softer structure", image: IMG.editorial },
];

const PROFILE_TAGGED: CardItem[] = [
  { key: "tg-1", title: "Wearing Mara Ålund", image: IMG.p10 },
  { key: "tg-2", title: "The coat, in Paris", image: IMG.p11 },
  { key: "tg-3", title: "A Sunday in the studio", image: IMG.mood },
  { key: "tg-4", title: "Archive wool, reworked", image: IMG.p12 },
  { key: "tg-5", title: "Notes from the fitting", image: IMG.detail },
  { key: "tg-6", title: "After hours", image: IMG.fabric },
];

const INITIAL_REPOSTS: CardItem[] = [
  {
    key: "rp-1",
    title: "Atelier, 08:12",
    image: IMG.detail,
    caption: "The kind of quiet tailoring I keep returning to.",
    source: "@aesthetestudio",
    meta: "2 days ago",
  },
  {
    key: "rp-2",
    title: "Pleats in motion",
    image: IMG.p9,
    caption: "A silhouette that moves before you do.",
    source: "@noorhaddad",
    meta: "4 days ago",
  },
  {
    key: "rp-3",
    title: "A note from @eliasrye",
    text: "A wardrobe should feel like a sentence you never tire of reading.",
    caption: "Keeping this one close.",
    source: "@eliasrye",
    meta: "1 week ago",
  },
  {
    key: "rp-4",
    title: "The archive edit",
    image: IMG.p8,
    caption: "Found on a rainy afternoon in Copenhagen. Still thinking about it.",
    source: "@miachen",
    meta: "1 week ago",
  },
];

const MULTI_MEDIA = [IMG.p1, IMG.p2, IMG.p4, IMG.p6, IMG.p3, IMG.p8, IMG.street, IMG.studio];

const PRODUCT = {
  key: "atelier-bag",
  name: "The Sculpted Shoulder Bag",
  price: 420,
  image: IMG.bag,
  seller: PEOPLE.atelier,
  description:
    "Deadstock calf leather, hand-finished in Florence. An architectural arc, a soft interior, and a strap that sits exactly where it should.",
  colors: ["Cognac", "Ink", "Bone"],
  edition: "24 pieces",
};

/* -------------------------------------------------------------------------- */
/*  Icons                                                                     */
/* -------------------------------------------------------------------------- */

type IconName =
  | "search"
  | "bag"
  | "heart"
  | "heart-filled"
  | "comment"
  | "repost"
  | "share"
  | "bookmark"
  | "bookmark-filled"
  | "more"
  | "arrow-left"
  | "arrow-right"
  | "arrow-up-right"
  | "chevron-left"
  | "chevron-right"
  | "chevron-down"
  | "close"
  | "plus"
  | "minus"
  | "check"
  | "sparkles"
  | "image"
  | "grid"
  | "tag"
  | "pin"
  | "send"
  | "phone"
  | "video"
  | "info"
  | "mouse"
  | "undo"
  | "ruler"
  | "message"
  | "user"
  | "store"
  | "link"
  | "clock"
  | "play"
  | "inbox";

function Icon({
  name,
  size = 18,
  strokeWidth = 1.7,
  className = "",
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  if (name === "heart-filled") {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor" aria-hidden="true">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    );
  }
  if (name === "bookmark-filled") {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor" aria-hidden="true">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
      </svg>
    );
  }

  const paths: Record<Exclude<IconName, "heart-filled" | "bookmark-filled">, React.ReactNode> = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    bag: (
      <>
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </>
    ),
    heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />,
    comment: <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />,
    repost: (
      <>
        <path d="m17 1 4 4-4 4" />
        <path d="M3 11V9a4 4 0 0 1 4-4h14" />
        <path d="m7 23-4-4 4-4" />
        <path d="M21 13v2a4 4 0 0 1-4 4H3" />
      </>
    ),
    share: (
      <>
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <path d="m16 6-4-4-4 4" />
        <path d="M12 2v13" />
      </>
    ),
    bookmark: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />,
    more: <path d="M5 12h.01M12 12h.01M19 12h.01" />,
    "arrow-left": (
      <>
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" />
      </>
    ),
    "arrow-right": (
      <>
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
      </>
    ),
    "arrow-up-right": (
      <>
        <path d="M7 17 17 7" />
        <path d="M7 7h10v10" />
      </>
    ),
    "chevron-left": <path d="m15 18-6-6 6-6" />,
    "chevron-right": <path d="m9 18 6-6-6-6" />,
    "chevron-down": <path d="m6 9 6 6 6-6" />,
    close: <path d="M18 6 6 18M6 6l12 12" />,
    plus: <path d="M12 5v14M5 12h14" />,
    minus: <path d="M5 12h14" />,
    check: <path d="M20 6 9 17l-5-5" />,
    sparkles: (
      <>
        <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z" />
        <path d="M5 3v2M4 4h2M19 19v2M18 20h2" />
      </>
    ),
    image: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    tag: (
      <>
        <path d="M20.59 13.41 12 22l-9-9V4a1 1 0 0 1 1-1h9l7.59 7.59a2 2 0 0 1 0 2.82z" />
        <circle cx="7.5" cy="7.5" r="1" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4z" />
        <path d="M22 2 11 13" />
      </>
    ),
    phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.69 2.8a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.33 1.85.56 2.81.69A2 2 0 0 1 22 16.92z" />,
    video: (
      <>
        <rect x="2" y="6" width="14" height="12" rx="2" />
        <path d="m16 10 6-3v10l-6-3" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 16v-4M12 8h.01" />
      </>
    ),
    mouse: (
      <>
        <rect x="6" y="3" width="12" height="18" rx="6" />
        <path d="M12 7v4" />
      </>
    ),
    undo: (
      <>
        <path d="M3 7v6h6" />
        <path d="M3 13a9 9 0 1 0 3-7.7L3 13" />
      </>
    ),
    ruler: (
      <>
        <path d="m3 17 14-14 4 4L7 21z" />
        <path d="m7 13 2 2M10 10l2 2M13 7l2 2" />
      </>
    ),
    message: (
      <>
        <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <path d="M8 9h8M8 13h5" />
      </>
    ),
    user: (
      <>
        <path d="M20 21a8 8 0 0 0-16 0" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
    store: (
      <>
        <path d="M3 9 4.5 3h15L21 9" />
        <path d="M3 9h18v11H3z" />
        <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      </>
    ),
    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    play: <path d="m8 5 11 7-11 7z" />,
    inbox: (
      <>
        <path d="M4 4h16v16H4z" />
        <path d="M4 13h5l2 3h2l2-3h5" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Shared UI                                                                 */
/* -------------------------------------------------------------------------- */

const number = (value: number) => value.toLocaleString("en-US");
const money = (value: number) => `€${value.toLocaleString("en-US")}`;

async function copyText(text: string, notify: (message: string) => void, message: string) {
  try {
    await navigator.clipboard.writeText(text);
    notify(message);
  } catch {
    notify("Clipboard is unavailable in this preview.");
  }
}

function Avatar({
  person,
  size = 36,
  ring = false,
  className = "",
}: {
  person: Person;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`fa-avatar-wrap ${ring ? "has-ring" : ""} ${className}`}
      style={{ width: size, height: size }}
    >
      <img src={person.avatar} alt={person.name} />
    </span>
  );
}

function RepostPill({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button className="fa-repost-pill" onClick={onClick} aria-label="See who reposted this">
      <Icon name="repost" size={10} strokeWidth={2} />
      <span>{count > 1 ? `Juno + ${count - 1}` : "Juno"} reposted</span>
      <Icon name="arrow-up-right" size={10} strokeWidth={2} className="fa-repost-arrow" />
    </button>
  );
}

function RepostedBy({ count = 4, onOpen }: { count?: number; onOpen: () => void }) {
  return (
    <button className="fa-reposted-by" onClick={onOpen} aria-label="See who reposted this post">
      <span className="fa-avatar-stack" aria-hidden="true">
        {REPOSTERS.slice(0, count).map(({ person }) => (
          <img key={person.handle} src={person.avatar} alt="" />
        ))}
      </span>
      <span className="fa-reposted-copy">
        <strong>{REPOSTERS[0].person.name.split(" ")[0]}</strong>
        {count > 2 ? ` and ${count - 1} others` : " and 1 other"} reposted
      </span>
      <Icon name="arrow-up-right" size={12} className="fa-reposted-arrow" />
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Repost activity popup                                                     */
/* -------------------------------------------------------------------------- */

function RepostersModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fa-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="fa-dialog fa-repost-dialog" role="dialog" aria-modal="true" aria-labelledby="repost-title">
        <div className="fa-dialog-head">
          <div>
            <p className="fa-kicker">Repost activity</p>
            <h3 id="repost-title">Shared by friends</h3>
          </div>
          <button className="fa-round-btn" onClick={onClose} aria-label="Close reposts">
            <Icon name="close" size={17} />
          </button>
        </div>

        <div className="fa-repost-list">
          {REPOSTERS.map(({ person, time, caption }) => (
            <article className="fa-repost-person" key={person.handle}>
              <Avatar person={person} size={42} />
              <div className="fa-repost-person-body">
                <div className="fa-repost-person-line">
                  <strong>{person.name}</strong>
                  <span>{time}</span>
                </div>
                <p className="fa-handle">{person.handle}</p>
                {caption ? (
                  <blockquote className="fa-repost-quote">{caption}</blockquote>
                ) : (
                  <p className="fa-repost-empty">Reposted this.</p>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="fa-dialog-foot">
          <Icon name="repost" size={14} />
          <span>{REPOSTERS.length} friends reposted this to their edit</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Product quick actions                                                     */
/* -------------------------------------------------------------------------- */

function QuickActionsModal({
  onClose,
  onAddToBag,
  onMessage,
  notify,
}: {
  onClose: () => void;
  onAddToBag: (quantity: number) => void;
  onMessage: () => void;
  notify: (message: string) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [saved, setSaved] = useState(false);
  const [fitOpen, setFitOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fa-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="fa-dialog fa-quick-dialog" role="dialog" aria-modal="true" aria-labelledby="quick-title">
        <div className="fa-dialog-head">
          <div>
            <p className="fa-kicker">Atelier Nord</p>
            <h3 id="quick-title">Quick actions</h3>
          </div>
          <button className="fa-round-btn" onClick={onClose} aria-label="Close quick actions">
            <Icon name="close" size={17} />
          </button>
        </div>

        <div className="fa-quick-product">
          <img src={PRODUCT.image} alt={PRODUCT.name} />
          <div>
            <h4>{PRODUCT.name}</h4>
            <p>{PRODUCT.colors[0]} · {PRODUCT.edition}</p>
            <strong>{money(PRODUCT.price)}</strong>
          </div>
        </div>

        <div className="fa-quick-options">
          <button
            className={`fa-quick-option ${saved ? "is-on" : ""}`}
            onClick={() => {
              setSaved((value) => !value);
              notify(saved ? "Removed from your saved edit." : "Saved to your collection.");
            }}
          >
            <span className="fa-quick-icon"><Icon name={saved ? "bookmark-filled" : "bookmark"} size={16} /></span>
            <span>
              <strong>{saved ? "Saved to collection" : "Save for later"}</strong>
              <small>{saved ? "Find it in your saved edit" : "Keep it with your considered pieces"}</small>
            </span>
            {saved && <Icon name="check" size={15} />}
          </button>

          <button
            className="fa-quick-option"
            onClick={() => {
              onClose();
              onMessage();
            }}
          >
            <span className="fa-quick-icon"><Icon name="message" size={16} /></span>
            <span>
              <strong>Ask the atelier</strong>
              <small>Fabric, fit, or a made-to-measure request</small>
            </span>
            <Icon name="arrow-right" size={14} />
          </button>

          <button className={`fa-quick-option ${fitOpen ? "is-on" : ""}`} onClick={() => setFitOpen((value) => !value)}>
            <span className="fa-quick-icon"><Icon name="ruler" size={16} /></span>
            <span>
              <strong>Size and fit</strong>
              <small>Measurements and atelier notes</small>
            </span>
            <Icon name="chevron-down" size={14} className={fitOpen ? "fa-rot" : ""} />
          </button>

          {fitOpen && (
            <div className="fa-fit-notes">
              <p><span>Fit</span> True to size, with room for a light layer.</p>
              <p><span>Dimensions</span> 28 × 19 × 9 cm · 24 cm strap drop.</p>
              <p><span>Material</span> Deadstock calf leather, vegetable tanned.</p>
            </div>
          )}

          <button
            className="fa-quick-option"
            onClick={() => copyText("https://stylesphere.example/atelier-nord/bag", notify, "Product link copied.")}
          >
            <span className="fa-quick-icon"><Icon name="link" size={16} /></span>
            <span>
              <strong>Copy product link</strong>
              <small>Share it without leaving the feed</small>
            </span>
            <Icon name="arrow-up-right" size={14} />
          </button>
        </div>

        <div className="fa-quick-buy">
          <div className="fa-qty" aria-label="Quantity">
            <button onClick={() => setQuantity((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">
              <Icon name="minus" size={13} />
            </button>
            <span>{quantity}</span>
            <button onClick={() => setQuantity((value) => Math.min(5, value + 1))} aria-label="Increase quantity">
              <Icon name="plus" size={13} />
            </button>
          </div>
          <button
            className="fa-primary-btn fa-quick-add"
            onClick={() => {
              onAddToBag(quantity);
              onClose();
            }}
          >
            <Icon name="bag" size={16} />
            Add {quantity} to bag
            <span>{money(PRODUCT.price * quantity)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Section 1 — Profile                                                       */
/* -------------------------------------------------------------------------- */

type ProfileTab = "posts" | "reposts" | "saved" | "tagged";

function ThumbCard({
  item,
  variant = "post",
  reposted,
  onToggleRepost,
  onOpenReposters,
}: {
  item: CardItem;
  variant?: "post" | "repost";
  reposted: boolean;
  onToggleRepost: () => void;
  onOpenReposters: () => void;
}) {
  return (
    <article className={`fa-thumb ${variant === "repost" ? "is-repost" : ""}`}>
      <div className="fa-thumb-media">
        {item.image ? (
          <img src={item.image} alt={item.title} loading="lazy" />
        ) : (
          <div className="fa-thumb-note">
            <span className="fa-note-open">“</span>
            <blockquote>{item.text}</blockquote>
            <span className="fa-note-rule" />
          </div>
        )}

        <span className="fa-thumb-kind">
          {variant === "repost" ? "Reposted" : item.image ? "Post" : "Note"}
        </span>

        <div className="fa-thumb-actions">
          <button
            className={`fa-tile-action ${reposted ? "is-on" : ""}`}
            onClick={onToggleRepost}
            aria-label={reposted ? "Undo repost" : "Repost to your edit"}
            title={reposted ? "Undo repost" : "Repost to your edit"}
          >
            <Icon name={reposted ? "check" : "repost"} size={14} strokeWidth={2} />
          </button>
        </div>

        {variant === "repost" && item.caption && (
          <div className="fa-thumb-caption">
            <span>
              <Icon name="repost" size={9} strokeWidth={2.2} /> Repost caption
            </span>
            <p>{item.caption}</p>
          </div>
        )}
      </div>

      <div className="fa-thumb-foot">
        <span className="fa-thumb-title">{item.title}</span>
        {variant === "repost" ? (
          <span className="fa-thumb-source">{item.source ?? "Your edit"}</span>
        ) : item.reposters ? (
          <RepostPill count={item.reposters} onClick={onOpenReposters} />
        ) : (
          <span className="fa-thumb-source">{item.meta ?? "In the edit"}</span>
        )}
      </div>
    </article>
  );
}

function ProfileSection({
  reposts,
  repostedKeys,
  onToggleRepost,
  onOpenReposters,
  tab,
  onTabChange,
  notify,
}: {
  reposts: CardItem[];
  repostedKeys: string[];
  onToggleRepost: (item: CardItem) => void;
  onOpenReposters: () => void;
  tab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
  notify: (message: string) => void;
}) {
  const tabs: { key: ProfileTab; label: string; count: number }[] = [
    { key: "posts", label: "Posts", count: PROFILE_POSTS.length },
    { key: "reposts", label: "Reposted", count: reposts.length },
    { key: "saved", label: "Saved", count: PROFILE_SAVED.length },
    { key: "tagged", label: "Tagged", count: PROFILE_TAGGED.length },
  ];

  const items =
    tab === "posts" ? PROFILE_POSTS : tab === "reposts" ? reposts : tab === "saved" ? PROFILE_SAVED : PROFILE_TAGGED;

  return (
    <section id="profile" className="fa-section">
      <div className="fa-section-head">
        <span className="fa-index">01</span>
        <div>
          <p className="fa-kicker">User profile</p>
          <h2>A wardrobe, <em>curated.</em></h2>
        </div>
        <p className="fa-section-aside">
          Every tab lives as a thumbnail grid. Friend captions stay tucked inside the repost popup — tap any
          “reposted” count to read them.
        </p>
      </div>

      <div className="fa-profile">
        <div className="fa-cover">
          <img src={IMG.banner} alt="A rail of tailored clothing in the atelier" />
          <div className="fa-cover-shade" />
          <span className="fa-cover-issue">Field notes / 04</span>
          <div className="fa-cover-caption">
            <span>Quiet structure, in motion</span>
            <strong>Copenhagen · FW26</strong>
          </div>
        </div>

        <div className="fa-profile-inner">
          <div className="fa-profile-top">
            <div className="fa-profile-avatar">
              <Avatar person={PEOPLE.mara} size={112} ring />
              <span className="fa-avatar-badge" title="Active now">
                <Icon name="sparkles" size={14} />
              </span>
            </div>

            <div className="fa-profile-actions">
              <button
                className="fa-ghost-btn"
                onClick={() => copyText("https://stylesphere.example/maraalund", notify, "Profile link copied.")}
              >
                <Icon name="link" size={15} />
                Share profile
              </button>
              <button className="fa-dark-btn" onClick={() => notify("Profile editing opens in the full app.")}>
                Edit profile
              </button>
              <button className="fa-round-btn" onClick={() => notify("Profile settings opened.")} aria-label="Profile settings">
                <Icon name="more" size={18} />
              </button>
            </div>
          </div>

          <div className="fa-profile-identity">
            <div className="fa-profile-name">
              <h3>
                Mara Ålund
                <span className="fa-verified" title="Verified">
                  <Icon name="check" size={10} strokeWidth={2.6} />
                </span>
              </h3>
              <p className="fa-handle">@maraalund · Copenhagen, DK</p>
            </div>
            <p className="fa-bio">
              Slow fashion, sharp tailoring. Notes from the atelier — collected, not consumed.
            </p>
          </div>

          <div className="fa-profile-facts">
            <div><strong>148</strong><span>Posts</span></div>
            <div><strong>24.8k</strong><span>Followers</span></div>
            <div><strong>612</strong><span>Following</span></div>
            <span className="fa-discipline">Tailoring · Textiles · Archive</span>
          </div>

          <div className="fa-tabs" role="tablist" aria-label="Profile posts">
            {tabs.map((item) => (
              <button
                key={item.key}
                role="tab"
                aria-selected={tab === item.key}
                className={`fa-tab ${tab === item.key ? "is-active" : ""}`}
                onClick={() => onTabChange(item.key)}
              >
                {item.label}
                <span>{String(item.count).padStart(2, "0")}</span>
              </button>
            ))}
            <p className="fa-tab-hint">Hover a tile to repost</p>
          </div>

          {items.length === 0 ? (
            <div className="fa-empty">
              <Icon name="repost" size={24} />
              <p>Nothing reposted yet. Tap the repost icon on any tile to add it here.</p>
            </div>
          ) : (
            <div className="fa-thumb-grid">
              {items.map((item) => (
                <ThumbCard
                  key={`${tab}-${item.key}`}
                  item={item}
                  variant={tab === "reposts" ? "repost" : "post"}
                  reposted={repostedKeys.includes(item.key)}
                  onToggleRepost={() => onToggleRepost(item)}
                  onOpenReposters={onOpenReposters}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Section 2 — Feed                                                          */
/* -------------------------------------------------------------------------- */

const FEED_MEDIA_ITEM: CardItem = {
  key: "feed-media",
  title: "The hour between fittings",
  image: MULTI_MEDIA[0],
  caption: "Reposted from @noabloom.",
  source: "@noabloom",
  meta: "Just now",
};

const FEED_NOTE = "A wardrobe is not a collection of things. It is a set of decisions you can live with.";

const FEED_NOTE_ITEM: CardItem = {
  key: "feed-note",
  title: "A note from Elias Rye",
  text: FEED_NOTE,
  caption: "A line worth keeping.",
  source: "@eliasrye",
  meta: "Just now",
};

const FEED_PRODUCT_ITEM: CardItem = {
  key: "feed-product",
  title: "The Sculpted Shoulder Bag",
  image: PRODUCT.image,
  caption: "Saved from Atelier Nord.",
  source: "@ateliernord",
  meta: "Just now",
};

function MediaPost({
  reposted,
  onToggleRepost,
  onOpenReposters,
  notify,
}: {
  reposted: boolean;
  onToggleRepost: () => void;
  onOpenReposters: () => void;
  notify: (message: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const total = MULTI_MEDIA.length;
  const visibleDots = Math.min(total, 5);

  const goTo = (next: number) => {
    const bounded = Math.max(0, Math.min(total - 1, next));
    setIndex(bounded);
    const width = scroller.current?.clientWidth ?? 0;
    scroller.current?.scrollTo({ left: bounded * width, behavior: "smooth" });
  };

  return (
    <article className="fa-post">
      <header className="fa-post-head">
        <Avatar person={PEOPLE.noa} size={42} ring />
        <div className="fa-post-author">
          <strong>
            {PEOPLE.noa.name}
            <span className="fa-verified"><Icon name="check" size={9} strokeWidth={2.6} /></span>
          </strong>
          <p>{PEOPLE.noa.handle} · Palais Royal, Paris</p>
        </div>
        <button className="fa-round-btn fa-round-btn-sm" onClick={() => notify("Post options opened.")} aria-label="Post options">
          <Icon name="more" size={17} />
        </button>
      </header>

      <p className="fa-post-copy">
        The hour between fittings. Wearing the coat that started the whole collection.
        <span className="fa-post-time">11:42</span>
      </p>

      <div className="fa-media group" aria-roledescription="carousel" aria-label="Eight photos from the editorial">
        <div
          className="fa-media-scroll"
          ref={scroller}
          onScroll={(event) => {
            const el = event.currentTarget;
            setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
          }}
        >
          {MULTI_MEDIA.map((source, photoIndex) => (
            <div className="fa-media-slide" key={source}>
              <img src={source} alt={`Editorial look ${photoIndex + 1} of ${total}`} loading="lazy" draggable={false} />
            </div>
          ))}
        </div>

        <span className="fa-media-counter">{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</span>

        <button
          className="fa-media-nav is-prev"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
          aria-label="Previous photo"
        >
          <Icon name="chevron-left" size={18} strokeWidth={2} />
        </button>
        <button
          className="fa-media-nav is-next"
          onClick={() => goTo(index + 1)}
          disabled={index === total - 1}
          aria-label="Next photo"
        >
          <Icon name="chevron-right" size={18} strokeWidth={2} />
        </button>

        <div className="fa-media-dots" aria-label="Photo position">
          {Array.from({ length: visibleDots }).map((_, dotIndex) => (
            <button
              key={dotIndex}
              className={`fa-dot ${Math.min(index, visibleDots - 1) === dotIndex ? "is-active" : ""}`}
              onClick={() => goTo(dotIndex)}
              aria-label={`Go to photo ${dotIndex + 1}`}
            />
          ))}
        </div>

        {total > 5 && (
          <button
            className="fa-scroll-hint"
            onClick={() => goTo(index === total - 1 ? 0 : index + 1)}
            aria-label="Scroll through the remaining photos"
          >
            <Icon name="mouse" size={11} strokeWidth={2} />
            <span>{index === total - 1 ? "Back to start" : `Scroll · ${total - 5} more`}</span>
            <Icon name="arrow-right" size={10} strokeWidth={2.2} />
          </button>
        )}
      </div>

      <div className="fa-actions">
        <button
          className={`fa-action ${liked ? "is-liked" : ""}`}
          onClick={() => setLiked((value) => !value)}
          aria-pressed={liked}
          aria-label="Like post"
        >
          <Icon name={liked ? "heart-filled" : "heart"} size={20} />
          <span>{number(1284 + (liked ? 1 : 0))}</span>
        </button>
        <button className="fa-action" onClick={() => notify("Comments opened.")} aria-label="View comments">
          <Icon name="comment" size={20} />
          <span>38</span>
        </button>
        <button
          className={`fa-action ${reposted ? "is-reposted" : ""}`}
          onClick={onToggleRepost}
          aria-pressed={reposted}
          aria-label={reposted ? "Undo repost" : "Repost"}
        >
          <Icon name="repost" size={20} />
          <span>{number(214 + (reposted ? 1 : 0))}</span>
        </button>
        <button
          className="fa-action fa-action-share"
          onClick={() => copyText(window.location.href + "#feed", notify, "Post link copied.")}
          aria-label="Share post"
        >
          <Icon name="share" size={19} />
        </button>
        <button
          className={`fa-action fa-action-save ${saved ? "is-saved" : ""}`}
          onClick={() => setSaved((value) => !value)}
          aria-pressed={saved}
          aria-label="Save post"
        >
          <Icon name={saved ? "bookmark-filled" : "bookmark"} size={19} />
        </button>
      </div>

      <RepostedBy onOpen={onOpenReposters} />

      <button className="fa-comments-link" onClick={() => notify("Comments opened.")}>
        View all 38 comments
      </button>
    </article>
  );
}

function ProductPost({
  reposted,
  onToggleRepost,
  onOpenReposters,
  onOpenQuick,
  notify,
}: {
  reposted: boolean;
  onToggleRepost: () => void;
  onOpenReposters: () => void;
  onOpenQuick: () => void;
  notify: (message: string) => void;
}) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <article className="fa-post fa-product-post">
      <header className="fa-post-head">
        <Avatar person={PRODUCT.seller} size={42} />
        <div className="fa-post-author">
          <strong>
            {PRODUCT.seller.name}
            <span className="fa-verified"><Icon name="check" size={9} strokeWidth={2.6} /></span>
          </strong>
          <p>{PRODUCT.seller.handle} · Shop · Paris</p>
        </div>
        <span className="fa-store-chip">Shop</span>
        <button className="fa-round-btn fa-round-btn-sm" onClick={() => notify("Shop options opened.")} aria-label="Shop options">
          <Icon name="more" size={17} />
        </button>
      </header>

      <div className="fa-product-media">
        <img src={PRODUCT.image} alt={PRODUCT.name} loading="lazy" />
        <span className="fa-product-label">New edition</span>
        <span className="fa-product-edition">{PRODUCT.edition}</span>
      </div>

      <div className="fa-product-info">
        <div className="fa-product-titleline">
          <h3>{PRODUCT.name}</h3>
          <strong>{money(PRODUCT.price)}</strong>
        </div>
        <p>{PRODUCT.description}</p>
        <div className="fa-product-meta">
          <div className="fa-swatches" aria-label="Available colours">
            {PRODUCT.colors.map((color, colorIndex) => (
              <span
                key={color}
                className={colorIndex === 0 ? "is-active" : ""}
                style={{ background: color === "Cognac" ? "#8c5638" : color === "Ink" ? "#20201e" : "#d8cebd" }}
                title={color}
              />
            ))}
            <small>{PRODUCT.colors[0]}</small>
          </div>
          <span>Hand-finished</span>
        </div>
      </div>

      <div className="fa-actions fa-product-actions">
        <button
          className={`fa-action ${liked ? "is-liked" : ""}`}
          onClick={() => setLiked((value) => !value)}
          aria-pressed={liked}
          aria-label="Like product"
        >
          <Icon name={liked ? "heart-filled" : "heart"} size={20} />
          <span>{number(486 + (liked ? 1 : 0))}</span>
        </button>
        <button className="fa-action" onClick={() => notify("Product comments opened.")} aria-label="View product comments">
          <Icon name="comment" size={20} />
          <span>17</span>
        </button>
        <button
          className={`fa-action ${reposted ? "is-reposted" : ""}`}
          onClick={onToggleRepost}
          aria-pressed={reposted}
          aria-label={reposted ? "Undo repost" : "Repost product"}
        >
          <Icon name="repost" size={20} />
          <span>{number(92 + (reposted ? 1 : 0))}</span>
        </button>
        <button className="fa-quick-launch" onClick={onOpenQuick}>
          <Icon name="sparkles" size={15} />
          <span>Quick actions</span>
        </button>
        <button
          className="fa-action fa-action-share"
          onClick={() => copyText(window.location.href + "#feed", notify, "Product link copied.")}
          aria-label="Share product"
        >
          <Icon name="share" size={19} />
        </button>
        <button
          className={`fa-action fa-action-save ${saved ? "is-saved" : ""}`}
          onClick={() => setSaved((value) => !value)}
          aria-pressed={saved}
          aria-label="Save product"
        >
          <Icon name={saved ? "bookmark-filled" : "bookmark"} size={19} />
        </button>
      </div>

      <RepostedBy count={3} onOpen={onOpenReposters} />
    </article>
  );
}

function TextPost({
  reposted,
  onToggleRepost,
  onOpenReposters,
  onViewReposted,
  notify,
}: {
  reposted: boolean;
  onToggleRepost: () => void;
  onOpenReposters: () => void;
  onViewReposted: () => void;
  notify: (message: string) => void;
}) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <article className="fa-post fa-note-post">
      <header className="fa-post-head">
        <Avatar person={PEOPLE.elias} size={40} />
        <div className="fa-post-author">
          <strong>{PEOPLE.elias.name}</strong>
          <p>{PEOPLE.elias.handle} · Writer · 2h</p>
        </div>
        <button className="fa-round-btn fa-round-btn-sm" onClick={() => notify("Post options opened.")} aria-label="Post options">
          <Icon name="more" size={17} />
        </button>
      </header>

      <blockquote className="fa-note-body">
        “{FEED_NOTE}”
        <span className="fa-note-sign">— Elias Rye</span>
      </blockquote>

      <div className="fa-actions">
        <button
          className={`fa-action ${liked ? "is-liked" : ""}`}
          onClick={() => setLiked((value) => !value)}
          aria-pressed={liked}
          aria-label="Like note"
        >
          <Icon name={liked ? "heart-filled" : "heart"} size={20} />
          <span>{number(208 + (liked ? 1 : 0))}</span>
        </button>
        <button className="fa-action" onClick={() => notify("Replies opened.")} aria-label="View replies">
          <Icon name="comment" size={20} />
          <span>9</span>
        </button>
        <button
          className={`fa-action ${reposted ? "is-reposted" : ""}`}
          onClick={onToggleRepost}
          aria-pressed={reposted}
          aria-label={reposted ? "Undo repost" : "Repost note"}
        >
          <Icon name="repost" size={20} />
          <span>{31 + (reposted ? 1 : 0)}</span>
        </button>
        <button
          className="fa-action fa-action-share"
          onClick={() => copyText(window.location.href + "#feed", notify, "Note link copied.")}
          aria-label="Share note"
        >
          <Icon name="share" size={19} />
        </button>
        <button
          className={`fa-action fa-action-save ${saved ? "is-saved" : ""}`}
          onClick={() => setSaved((value) => !value)}
          aria-pressed={saved}
          aria-label="Save note"
        >
          <Icon name={saved ? "bookmark-filled" : "bookmark"} size={19} />
        </button>
      </div>

      <RepostedBy count={2} onOpen={onOpenReposters} />

      {reposted && (
        <div className="fa-repost-confirm">
          <span>
            <Icon name="check" size={13} strokeWidth={2.4} />
            Reposted to your profile
          </span>
          <button onClick={onViewReposted}>
            View in Reposted <Icon name="arrow-right" size={12} />
          </button>
        </div>
      )}
    </article>
  );
}

function FeedSection({
  repostedKeys,
  onToggleRepost,
  onOpenReposters,
  onAddToBag,
  onGoToChat,
  onViewReposted,
  notify,
}: {
  repostedKeys: string[];
  onToggleRepost: (item: CardItem) => void;
  onOpenReposters: () => void;
  onAddToBag: (quantity: number) => void;
  onGoToChat: () => void;
  onViewReposted: () => void;
  notify: (message: string) => void;
}) {
  const [quickOpen, setQuickOpen] = useState(false);
  const [following, setFollowing] = useState<string[]>([PEOPLE.mia.handle]);

  const toggleFollow = (person: Person) => {
    const active = following.includes(person.handle);
    setFollowing((current) => (active ? current.filter((handle) => handle !== person.handle) : [...current, person.handle]));
    notify(active ? `Unfollowed ${person.name}.` : `Following ${person.name}.`);
  };

  return (
    <section id="feed" className="fa-section">
      <div className="fa-section-head">
        <span className="fa-index">02</span>
        <div>
          <p className="fa-kicker">Post feed and engagement</p>
          <h2>The daily <em>edit.</em></h2>
        </div>
        <p className="fa-section-aside">
          Editorial media, considered products, and the people who pass them on. Repost notes stay one tap away.
        </p>
      </div>

      <div className="fa-feed-layout">
        <div className="fa-feed-col">
          <MediaPost
            reposted={repostedKeys.includes(FEED_MEDIA_ITEM.key)}
            onToggleRepost={() => onToggleRepost(FEED_MEDIA_ITEM)}
            onOpenReposters={onOpenReposters}
            notify={notify}
          />

          <TextPost
            reposted={repostedKeys.includes(FEED_NOTE_ITEM.key)}
            onToggleRepost={() => onToggleRepost(FEED_NOTE_ITEM)}
            onOpenReposters={onOpenReposters}
            onViewReposted={onViewReposted}
            notify={notify}
          />

          <ProductPost
            reposted={repostedKeys.includes(FEED_PRODUCT_ITEM.key)}
            onToggleRepost={() => onToggleRepost(FEED_PRODUCT_ITEM)}
            onOpenReposters={onOpenReposters}
            onOpenQuick={() => setQuickOpen(true)}
            notify={notify}
          />
        </div>

        <aside className="fa-aside">
          <div className="fa-aside-card fa-quote-card">
            <span className="fa-kicker">The house note</span>
            <blockquote>“Buy less, choose better, and wear it until it remembers you.”</blockquote>
            <p>Mara Ålund · Studio notes, 2026</p>
          </div>

          <div className="fa-aside-card">
            <div className="fa-aside-head">
              <span>Trending now</span>
              <small>Today</small>
            </div>
            {[
              ["#quietluxury", "12.8k"],
              ["#ateliervisits", "8.4k"],
              ["#rewearyourwardrobe", "6.2k"],
              ["#copenhagencool", "4.9k"],
            ].map(([tag, count], rowIndex) => (
              <button key={tag} className="fa-trend-row" onClick={() => notify(`${tag} added to your interests.`)}>
                <span>{String(rowIndex + 1).padStart(2, "0")}</span>
                <strong>{tag}</strong>
                <small>{count}</small>
                <Icon name="arrow-up-right" size={12} />
              </button>
            ))}
          </div>

          <div className="fa-aside-card">
            <div className="fa-aside-head">
              <span>Suggested for you</span>
              <small>3</small>
            </div>
            {[PEOPLE.mia, PEOPLE.lea, PEOPLE.noor].map((person) => {
              const active = following.includes(person.handle);
              return (
                <div className="fa-suggest-row" key={person.handle}>
                  <Avatar person={person} size={34} />
                  <div>
                    <strong>{person.name}</strong>
                    <small>{person.handle}</small>
                  </div>
                  <button className={active ? "is-following" : ""} onClick={() => toggleFollow(person)}>
                    {active ? "Following" : "Follow"}
                  </button>
                </div>
              );
            })}
          </div>

          <p className="fa-aside-foot">
            <Icon name="sparkles" size={13} />
            Tap any reposted-by row to read the notes friends left.
          </p>
        </aside>
      </div>

      {quickOpen && (
        <QuickActionsModal
          onClose={() => setQuickOpen(false)}
          onAddToBag={onAddToBag}
          onMessage={onGoToChat}
          notify={notify}
        />
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Section 3 — Chat                                                          */
/* -------------------------------------------------------------------------- */

type ChatMessage =
  | { id: string; from: "me" | "them"; kind: "text"; text: string; time: string }
  | { id: string; from: "me" | "them"; kind: "images"; images: string[]; note?: string; time: string }
  | { id: string; from: "me" | "them"; kind: "post"; image: string; title: string; meta: string; time: string }
  | { id: string; from: "me" | "them"; kind: "product"; image: string; name: string; price: string; time: string };

type Thread = {
  id: string;
  person: Person;
  online: boolean;
  unread: number;
  preview: string;
  previewKind: "text" | "image" | "post" | "product";
  messages: ChatMessage[];
};

const INITIAL_THREADS: Thread[] = [
  {
    id: "juno",
    person: PEOPLE.juno,
    online: true,
    unread: 2,
    preview: "Obviously. What time?",
    previewKind: "text",
    messages: [
      {
        id: "j-1",
        from: "them",
        kind: "text",
        text: "That coat from your last edit — I cannot stop thinking about it.",
        time: "10:04",
      },
      {
        id: "j-2",
        from: "me",
        kind: "text",
        text: "It is even better in person. The shoulder is so clean.",
        time: "10:06",
      },
      {
        id: "j-3",
        from: "them",
        kind: "images",
        images: [IMG.detail, IMG.fabric],
        note: "Two details I saved for you.",
        time: "10:07",
      },
      {
        id: "j-4",
        from: "me",
        kind: "post",
        image: IMG.p1,
        title: "The hour between fittings",
        meta: "Post · 12.4k likes",
        time: "10:09",
      },
      {
        id: "j-5",
        from: "them",
        kind: "product",
        image: IMG.bag,
        name: "Sculpted Shoulder Bag",
        price: "€420",
        time: "10:11",
      },
      {
        id: "j-6",
        from: "me",
        kind: "text",
        text: "I am going to the atelier on Thursday. Come with me?",
        time: "10:13",
      },
      {
        id: "j-7",
        from: "them",
        kind: "text",
        text: "Obviously. What time?",
        time: "10:14",
      },
    ],
  },
  {
    id: "mia",
    person: PEOPLE.mia,
    online: false,
    unread: 0,
    preview: "Sent a product",
    previewKind: "product",
    messages: [
      {
        id: "m-1",
        from: "them",
        kind: "text",
        text: "This is the bag I was telling you about. The leather is unbelievable.",
        time: "Yesterday",
      },
      {
        id: "m-2",
        from: "them",
        kind: "product",
        image: IMG.bag,
        name: "Sculpted Shoulder Bag",
        price: "€420",
        time: "Yesterday",
      },
    ],
  },
  {
    id: "lea",
    person: PEOPLE.lea,
    online: true,
    unread: 0,
    preview: "Saved the coat to your edit",
    previewKind: "post",
    messages: [
      {
        id: "l-1",
        from: "them",
        kind: "post",
        image: IMG.p4,
        title: "Backstage, Rue de Turenne",
        meta: "Post · 8.1k likes",
        time: "Mon",
      },
      {
        id: "l-2",
        from: "them",
        kind: "text",
        text: "Saved the coat to your edit. It belongs there.",
        time: "Mon",
      },
    ],
  },
  {
    id: "atelier",
    person: PEOPLE.atelier,
    online: false,
    unread: 0,
    preview: "Your order is on its way",
    previewKind: "product",
    messages: [
      {
        id: "a-1",
        from: "them",
        kind: "text",
        text: "Your order has left the atelier. It should arrive Thursday.",
        time: "Mon",
      },
    ],
  },
];

function ChatMessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.from === "me";

  if (message.kind === "images") {
    return (
      <div className={`fa-msg ${mine ? "is-mine" : ""}`}>
        <div className="fa-msg-photos">
          {message.images.map((image, imageIndex) => (
            <img key={image} src={image} alt={`Shared photo ${imageIndex + 1}`} loading="lazy" />
          ))}
        </div>
        {message.note && <span className="fa-photo-note">{message.note}</span>}
        <span className="fa-msg-meta">
          {message.time}
          {mine && <Icon name="check" size={11} strokeWidth={2.2} />}
        </span>
      </div>
    );
  }

  if (message.kind === "post") {
    return (
      <div className={`fa-msg ${mine ? "is-mine" : ""}`}>
        <button className="fa-share-msg" type="button">
          <img className="fa-share-thumb is-post" src={message.image} alt={message.title} loading="lazy" />
          <span className="fa-share-copy">
            <span className="fa-share-kind"><Icon name="grid" size={10} /> Shared post</span>
            <strong>{message.title}</strong>
            <small>{message.meta}</small>
          </span>
          <Icon name="chevron-right" size={13} />
        </button>
        <span className="fa-msg-meta">
          {message.time}
          {mine && <Icon name="check" size={11} strokeWidth={2.2} />}
        </span>
      </div>
    );
  }

  if (message.kind === "product") {
    return (
      <div className={`fa-msg ${mine ? "is-mine" : ""}`}>
        <button className="fa-share-msg is-product" type="button">
          <img className="fa-share-thumb is-product" src={message.image} alt={message.name} loading="lazy" />
          <span className="fa-share-copy">
            <span className="fa-share-kind"><Icon name="bag" size={10} /> Shared product</span>
            <strong>{message.name}</strong>
            <small>{message.price} · Atelier Nord</small>
          </span>
          <Icon name="chevron-right" size={13} />
        </button>
        <span className="fa-msg-meta">
          {message.time}
          {mine && <Icon name="check" size={11} strokeWidth={2.2} />}
        </span>
      </div>
    );
  }

  return (
    <div className={`fa-msg ${mine ? "is-mine" : ""}`}>
      <div className={`fa-bubble ${mine ? "is-mine" : ""}`}>{message.text}</div>
      <span className="fa-msg-meta">
        {message.time}
        {mine && <Icon name="check" size={11} strokeWidth={2.2} />}
      </span>
    </div>
  );
}

function ChatSection({ notify }: { notify: (message: string) => void }) {
  const [threads, setThreads] = useState<Thread[]>(INITIAL_THREADS);
  const [activeId, setActiveId] = useState("juno");
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [inboxOpen, setInboxOpen] = useState(false);
  const threadBody = useRef<HTMLDivElement>(null);

  const active = threads.find((thread) => thread.id === activeId) ?? threads[0];
  const filtered = threads.filter(
    (thread) =>
      thread.person.name.toLowerCase().includes(search.toLowerCase()) ||
      thread.person.handle.toLowerCase().includes(search.toLowerCase()),
  );

  useEffect(() => {
    const body = threadBody.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [activeId, active.messages.length]);

  const openThread = (id: string) => {
    setActiveId(id);
    setInboxOpen(false);
    setThreads((current) => current.map((thread) => (thread.id === id ? { ...thread, unread: 0 } : thread)));
  };

  const appendMessage = (message: ChatMessage, preview: string, previewKind: Thread["previewKind"]) => {
    setThreads((current) =>
      current.map((thread) =>
        thread.id === activeId
          ? { ...thread, messages: [...thread.messages, message], preview, previewKind }
          : thread,
      ),
    );
  };

  const sendMessage = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    appendMessage(
      { id: `sent-${Date.now()}`, from: "me", kind: "text", text, time: "Now" },
      `You: ${text}`,
      "text",
    );
    setDraft("");
  };

  const attach = (kind: "images" | "post" | "product") => {
    const id = `sent-${Date.now()}`;
    if (kind === "images") {
      appendMessage(
        {
          id,
          from: "me",
          kind: "images",
          images: [IMG.p3, IMG.p8],
          note: "A few frames from the lookbook.",
          time: "Now",
        },
        "You sent 2 photos",
        "image",
      );
      notify("Photos shared.");
      return;
    }
    if (kind === "post") {
      appendMessage(
        {
          id,
          from: "me",
          kind: "post",
          image: IMG.p4,
          title: "Backstage, Rue de Turenne",
          meta: "Post · 8.1k likes",
          time: "Now",
        },
        "You shared a post",
        "post",
      );
      notify("Post shared.");
      return;
    }
    appendMessage(
      {
        id,
        from: "me",
        kind: "product",
        image: IMG.bag,
        name: "Sculpted Shoulder Bag",
        price: "€420",
        time: "Now",
      },
      "You shared a product",
      "product",
    );
    notify("Product shared.");
  };

  const sharedPhotos = active.messages.flatMap((message) => (message.kind === "images" ? message.images : []));
  const sharedPosts = active.messages.filter(
    (message): message is Extract<ChatMessage, { kind: "post" }> => message.kind === "post",
  );
  const sharedProducts = active.messages.filter(
    (message): message is Extract<ChatMessage, { kind: "product" }> => message.kind === "product",
  );
  const sharedCount = sharedPhotos.length + sharedPosts.length + sharedProducts.length;

  return (
    <section id="chat" className="fa-section">
      <div className="fa-section-head">
        <span className="fa-index">03</span>
        <div>
          <p className="fa-kicker">Chat room</p>
          <h2>In good <em>company.</em></h2>
        </div>
        <p className="fa-section-aside">
          Photos, posts, and products all arrive with a thumbnail. Product previews are deliberately smaller so
          the conversation stays the hero.
        </p>
      </div>

      <div className="fa-chat-shell">
        <aside className={`fa-chat-sidebar ${inboxOpen ? "is-open" : ""}`}>
          <div className="fa-chat-side-head">
            <div>
              <span className="fa-kicker">Your circle</span>
              <h3>Inbox</h3>
            </div>
            <button className="fa-round-btn fa-chat-close" onClick={() => setInboxOpen(false)} aria-label="Close inbox">
              <Icon name="close" size={16} />
            </button>
            <button className="fa-round-btn" onClick={() => notify("New message composer opened.")} aria-label="New message">
              <Icon name="plus" size={17} />
            </button>
          </div>

          <div className="fa-chat-search">
            <Icon name="search" size={15} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
            />
          </div>

          <div className="fa-conv-list">
            {filtered.map((thread) => (
              <button
                key={thread.id}
                className={`fa-conv ${thread.id === active.id ? "is-active" : ""}`}
                onClick={() => openThread(thread.id)}
              >
                <span className="fa-conv-avatar">
                  <Avatar person={thread.person} size={42} ring={thread.online} />
                  {thread.online && <span className="fa-online-dot" />}
                </span>
                <span className="fa-conv-copy">
                  <span className="fa-conv-line">
                    <strong>{thread.person.name}</strong>
                    <small>{thread.id === "juno" ? "2m" : thread.id === "mia" ? "1h" : "Mon"}</small>
                  </span>
                  <span className="fa-conv-preview">
                    <Icon
                      name={
                        thread.previewKind === "product"
                          ? "bag"
                          : thread.previewKind === "post"
                            ? "grid"
                            : thread.previewKind === "image"
                              ? "image"
                              : "message"
                      }
                      size={11}
                    />
                    <span>{thread.preview}</span>
                  </span>
                </span>
                {thread.unread > 0 && <span className="fa-unread">{thread.unread}</span>}
              </button>
            ))}
            {filtered.length === 0 && <p className="fa-chat-empty">No conversations found.</p>}
          </div>

          <div className="fa-chat-side-foot">
            <Icon name="sparkles" size={13} />
            <span>Shared media stays saved in the conversation.</span>
          </div>
        </aside>

        <div className="fa-chat-main">
          <header className="fa-thread-head">
            <button className="fa-inbox-trigger" onClick={() => setInboxOpen(true)} aria-label="Open inbox">
              <Icon name="inbox" size={15} />
              Inbox
            </button>
            <Avatar person={active.person} size={40} ring={active.online} />
            <div className="fa-thread-id">
              <strong>{active.person.name}</strong>
              <p>
                {active.online ? <span className="fa-live-dot" /> : null}
                {active.online ? "Online now" : active.person.note ?? "Offline"} · {active.person.handle}
              </p>
            </div>
            <div className="fa-thread-tools">
              <button className="fa-round-btn" onClick={() => notify("Voice calling is available in the full app.")} aria-label="Voice call">
                <Icon name="phone" size={16} />
              </button>
              <button className="fa-round-btn" onClick={() => notify("Video calling is available in the full app.")} aria-label="Video call">
                <Icon name="video" size={16} />
              </button>
              <button className="fa-round-btn" onClick={() => notify("Conversation details opened.")} aria-label="Conversation details">
                <Icon name="info" size={16} />
              </button>
            </div>
          </header>

          <div className="fa-thread-body" ref={threadBody}>
            <div className="fa-day-divider"><span>Today</span></div>

            {active.messages.map((message) => (
              <ChatMessageBubble key={message.id} message={message} />
            ))}

            <div className="fa-typing">
              <Avatar person={active.person} size={22} />
              <span><i /><i /><i /></span>
              <small>{active.person.name.split(" ")[0]} is in the atelier</small>
            </div>
          </div>

          <div className="fa-composer">
            <div className="fa-attach-row">
              <span>Quick share</span>
              <button onClick={() => attach("images")}><Icon name="image" size={14} /> Photo</button>
              <button onClick={() => attach("post")}><Icon name="grid" size={14} /> Post</button>
              <button onClick={() => attach("product")}><Icon name="bag" size={14} /> Product</button>
            </div>

            <form className="fa-compose-form" onSubmit={sendMessage}>
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={`Message ${active.person.name.split(" ")[0]}…`}
                aria-label="Message"
              />
              <button
                type="submit"
                className="fa-send"
                disabled={!draft.trim()}
                aria-label="Send message"
              >
                <Icon name="send" size={16} strokeWidth={1.9} />
              </button>
            </form>
          </div>
        </div>

        <aside className="fa-chat-details">
          <div className="fa-details-head">
            <span className="fa-kicker">Conversation</span>
            <h3>Shared in chat</h3>
            <p>{sharedCount} pieces saved with {active.person.name.split(" ")[0]}</p>
          </div>

          {sharedPhotos.length > 0 && (
            <div className="fa-shared-group">
              <div className="fa-shared-label"><span>Photos</span><small>{sharedPhotos.length}</small></div>
              <div className="fa-shared-photos">
                {sharedPhotos.map((image, index) => (
                  <img key={`${image}-${index}`} src={image} alt={`Shared photo ${index + 1}`} loading="lazy" />
                ))}
              </div>
            </div>
          )}

          {sharedPosts.length > 0 && (
            <div className="fa-shared-group">
              <div className="fa-shared-label"><span>Posts</span><small>{sharedPosts.length}</small></div>
              {sharedPosts.map((post) => (
                <div className="fa-shared-row" key={post.id}>
                  <img className="is-post" src={post.image} alt={post.title} loading="lazy" />
                  <div>
                    <strong>{post.title}</strong>
                    <small>{post.meta}</small>
                  </div>
                  <Icon name="chevron-right" size={12} />
                </div>
              ))}
            </div>
          )}

          {sharedProducts.length > 0 && (
            <div className="fa-shared-group">
              <div className="fa-shared-label"><span>Products</span><small>{sharedProducts.length}</small></div>
              {sharedProducts.map((product) => (
                <div className="fa-shared-row is-product" key={product.id}>
                  <img className="is-product" src={product.image} alt={product.name} loading="lazy" />
                  <div>
                    <strong>{product.name}</strong>
                    <small>{product.price}</small>
                  </div>
                  <Icon name="chevron-right" size={12} />
                </div>
              ))}
            </div>
          )}

          <div className="fa-details-note">
            <Icon name="info" size={13} />
            <span>Product thumbnails stay smaller than photo and post previews.</span>
          </div>
        </aside>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

type SectionId = "profile" | "feed" | "chat";

export default function ShowcasePage() {
  const [toast, setToast] = useState("");
  const [activeSection, setActiveSection] = useState<SectionId>("profile");
  const [bagCount, setBagCount] = useState(1);
  const [profileTab, setProfileTab] = useState<ProfileTab>("posts");
  const [reposts, setReposts] = useState<CardItem[]>(INITIAL_REPOSTS);
  const [repostedKeys, setRepostedKeys] = useState<string[]>(INITIAL_REPOSTS.map((item) => item.key));
  const [repostersOpen, setRepostersOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    const sections = (["profile", "feed", "chat"] as SectionId[])
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id as SectionId);
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: [0, 0.1, 0.35, 0.7] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const notify = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (id === "profile" || id === "feed" || id === "chat") setActiveSection(id);
  };

  const toggleRepost = (item: CardItem) => {
    const exists = repostedKeys.includes(item.key);
    if (exists) {
      setRepostedKeys((keys) => keys.filter((key) => key !== item.key));
      setReposts((items) => items.filter((entry) => entry.key !== item.key));
      notify("Removed from your Reposted tab.");
      return;
    }

    const repost: CardItem = {
      key: item.key,
      title: item.title,
      image: item.image,
      text: item.text,
      caption: item.caption ?? "A piece I keep coming back to.",
      source: item.source ?? "@maraalund",
      meta: "Just now",
    };
    setRepostedKeys((keys) => [...keys, item.key]);
    setReposts((items) => [repost, ...items]);
    notify(item.text ? "Reposted to your profile — like a retweet." : "Reposted — added to your Reposted tab.");
  };

  const addToBag = (quantity: number) => {
    setBagCount((count) => count + quantity);
    notify(`${quantity} × ${PRODUCT.name} added to your bag.`);
  };

  const viewReposted = () => {
    setProfileTab("reposts");
    scrollTo("profile");
    notify("Showing your Reposted tab.");
  };

  return (
    <div className="fa-root">
      <style>{styles}</style>

      <header className="fa-header">
        <div className="fa-header-in">
          <button className="fa-wordmark" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top">
            <b>StyleSphere</b>
            <span>Preview</span>
          </button>

          <nav className="fa-nav" aria-label="Preview sections">
            {([
              ["profile", "Profile"],
              ["feed", "Feed"],
              ["chat", "Chat"],
            ] as [SectionId, string][]).map(([id, label]) => (
              <button
                key={id}
                className={activeSection === id ? "is-active" : ""}
                onClick={() => scrollTo(id)}
                aria-current={activeSection === id ? "page" : undefined}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="fa-head-actions">
            <button className="fa-round-btn fa-optional" onClick={() => notify("Search is available in the full app.")} aria-label="Search">
              <Icon name="search" size={16} />
            </button>
            <button className="fa-round-btn fa-bag-btn" onClick={() => notify(`${bagCount} item${bagCount === 1 ? "" : "s"} in your bag.`)} aria-label={`Bag, ${bagCount} items`}>
              <Icon name="bag" size={17} />
              <span className="fa-bag-count">{bagCount}</span>
            </button>
            <button className="fa-head-avatar" onClick={() => scrollTo("profile")} aria-label="Open profile">
              <Avatar person={PEOPLE.mara} size={34} />
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="fa-hero" id="top">
          <div className="fa-hero-main">
            <p className="fa-hero-eyebrow">
              <span /> The social wardrobe · Issue 04
            </p>
            <h1>
              Three rooms.
              <br />
              One <em>wardrobe.</em>
            </h1>
            <p className="fa-hero-lede">
              A complete, interactive study of the profile, feed, and chat experience — built around
              considered clothes, quieter interactions, and the people who pass them on.
            </p>
            <div className="fa-hero-tags">
              <span>Profile grids</span>
              <span>Editorial feed</span>
              <span>Shared media</span>
            </div>
          </div>

          <aside className="fa-hero-side">
            <div className="fa-hero-card">
              <div className="fa-hero-card-head">
                <span>In this preview</span>
                <small>3 of 3</small>
              </div>
              <button onClick={() => scrollTo("profile")}>
                <b>01</b>
                <span><strong>Profile</strong><small>Thumbnail-first, with repost notes tucked away.</small></span>
                <Icon name="arrow-up-right" size={13} />
              </button>
              <button onClick={() => scrollTo("feed")}>
                <b>02</b>
                <span><strong>Feed</strong><small>Hover media, quick product actions, reposted-by rows.</small></span>
                <Icon name="arrow-up-right" size={13} />
              </button>
              <button onClick={() => scrollTo("chat")}>
                <b>03</b>
                <span><strong>Chat</strong><small>Photos, posts, and smaller product thumbnails.</small></span>
                <Icon name="arrow-up-right" size={13} />
              </button>
              <p className="fa-hero-card-foot">Scroll, or jump with the navigation above.</p>
            </div>
          </aside>
        </section>

        <ProfileSection
          reposts={reposts}
          repostedKeys={repostedKeys}
          onToggleRepost={toggleRepost}
          onOpenReposters={() => setRepostersOpen(true)}
          tab={profileTab}
          onTabChange={setProfileTab}
          notify={notify}
        />

        <FeedSection
          repostedKeys={repostedKeys}
          onToggleRepost={toggleRepost}
          onOpenReposters={() => setRepostersOpen(true)}
          onAddToBag={addToBag}
          onGoToChat={() => {
            scrollTo("chat");
            notify("Atelier Nord is waiting in your chat inbox.");
          }}
          onViewReposted={viewReposted}
          notify={notify}
        />

        <ChatSection notify={notify} />
      </main>

      <footer className="fa-footer">
        <div className="fa-footer-mark">StyleSphere</div>
        <p>A considered social commerce study · Profile, feed, and chat in one place.</p>
        <div className="fa-footer-links">
          <button onClick={() => scrollTo("profile")}>Profile</button>
          <button onClick={() => scrollTo("feed")}>Feed</button>
          <button onClick={() => scrollTo("chat")}>Chat</button>
        </div>
      </footer>

      {toast && (
        <div className="fa-toast" role="status" aria-live="polite">
          <Icon name="check" size={14} strokeWidth={2.4} />
          <span>{toast}</span>
        </div>
      )}

      {repostersOpen && <RepostersModal onClose={() => setRepostersOpen(false)} />}
    </div>
  );
}

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap');

/* ---------------------------------------------------------------- base ---- */
.fa-root {
  --paper: #f3efe6;
  --paper-2: #e9e2d5;
  --surface: #fffcf6;
  --surface-2: #faf6ee;
  --ink: #1b1915;
  --ink-soft: #4b463e;
  --muted: #857c6e;
  --line: #ded4c4;
  --line-strong: #c9bcaa;
  --accent: #963a2a;
  --accent-2: #b75a44;
  --accent-soft: #f1ded6;
  --sage: #5c6b57;
  --gold: #b08a54;
  position: relative;
  isolation: isolate;
  min-height: 100vh;
  background: var(--paper);
  color: var(--ink);
  font-family: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 15px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}
.fa-root::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(circle at 12% 8%, rgba(255, 252, 246, 0.82), transparent 36%),
    radial-gradient(circle at 88% 30%, rgba(233, 226, 213, 0.55), transparent 32%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.18), transparent 40%);
}
.fa-root * { box-sizing: border-box; }
.fa-root img { display: block; max-width: 100%; }
.fa-root button {
  font: inherit;
  color: inherit;
  border: 0;
  background: none;
  padding: 0;
  cursor: pointer;
}
.fa-root a { color: inherit; text-decoration: none; }
.fa-root input, .fa-root textarea { font: inherit; }
.fa-root ::selection { background: var(--accent); color: #fff; }
.fa-root :focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.fa-root ::-webkit-scrollbar { width: 7px; height: 7px; }
.fa-root ::-webkit-scrollbar-track { background: transparent; }
.fa-root ::-webkit-scrollbar-thumb { background: var(--line-strong); border-radius: 20px; }

.fa-kicker {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}
.fa-handle { color: var(--muted); font-size: 12px; }
.fa-verified {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  margin-left: 6px;
  background: var(--accent);
  color: #fff;
  vertical-align: 2px;
}
.fa-avatar-wrap {
  display: inline-grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: 50%;
  overflow: hidden;
  background: var(--paper-2);
}
.fa-avatar-wrap img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
.fa-avatar-wrap.has-ring {
  padding: 2px;
  overflow: visible;
  background: linear-gradient(135deg, var(--accent), var(--gold) 55%, var(--sage));
}
.fa-avatar-wrap.has-ring img { border: 2px solid var(--surface); }

/* -------------------------------------------------------------- header ---- */
.fa-header {
  position: sticky;
  top: 0;
  z-index: 60;
  background: rgba(243, 239, 230, 0.86);
  border-bottom: 1px solid rgba(201, 188, 170, 0.55);
  backdrop-filter: blur(18px) saturate(1.2);
}
.fa-header-in {
  width: min(1280px, calc(100% - 40px));
  height: 72px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 26px;
}
.fa-wordmark {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex: 0 0 auto;
}
.fa-wordmark b {
  font-family: "Playfair Display", Georgia, serif;
  font-size: 23px;
  font-weight: 600;
  letter-spacing: -0.035em;
}
.fa-wordmark span {
  color: var(--accent);
  border: 1px solid currentColor;
  border-radius: 999px;
  padding: 2px 6px;
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  transform: translateY(-2px);
}
.fa-nav {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
}
.fa-nav button {
  padding: 9px 13px;
  border-radius: 999px;
  color: var(--muted);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  transition: color 180ms ease, background 180ms ease;
}
.fa-nav button:hover { color: var(--ink); background: rgba(255, 252, 246, 0.75); }
.fa-nav button.is-active { color: var(--surface); background: var(--ink); }
.fa-head-actions { display: flex; align-items: center; gap: 6px; }
.fa-round-btn {
  width: 38px;
  height: 38px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface);
  display: inline-grid;
  place-items: center;
  flex: 0 0 auto;
  transition: background 180ms ease, color 180ms ease, border-color 180ms ease, transform 180ms ease;
}
.fa-round-btn:hover { background: var(--ink); color: var(--surface); border-color: var(--ink); transform: translateY(-1px); }
.fa-round-btn-sm { width: 34px; height: 34px; }
.fa-bag-btn { position: relative; }
.fa-bag-count {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: var(--accent);
  color: #fff;
  border: 2px solid var(--paper);
  font-size: 8px;
  font-weight: 700;
}
.fa-head-avatar { border-radius: 50%; transition: transform 180ms ease; }
.fa-head-avatar:hover { transform: translateY(-1px) scale(1.03); }

/* ---------------------------------------------------------------- hero ---- */
.fa-main, .fa-hero, .fa-section, .fa-footer {
  width: min(1280px, calc(100% - 40px));
  margin-inline: auto;
}
.fa-hero {
  padding: 56px 0 12px;
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(300px, 0.65fr);
  gap: 54px;
  align-items: end;
}
.fa-hero-eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 22px;
  color: var(--muted);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}
.fa-hero-eyebrow span { width: 42px; height: 1px; background: var(--accent); }
.fa-hero h1 {
  margin: 0;
  font-family: "Playfair Display", Georgia, serif;
  font-size: clamp(48px, 7.5vw, 96px);
  font-weight: 400;
  line-height: 0.92;
  letter-spacing: -0.055em;
}
.fa-hero h1 em { color: var(--accent); font-weight: 400; }
.fa-hero-lede {
  max-width: 560px;
  margin: 26px 0 0;
  color: var(--ink-soft);
  font-size: 15px;
  line-height: 1.7;
}
.fa-hero-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 24px; }
.fa-hero-tags span {
  padding: 7px 11px;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--muted);
  background: rgba(255, 252, 246, 0.5);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.fa-hero-card {
  border: 1px solid var(--line);
  border-radius: 18px;
  background: rgba(255, 252, 246, 0.72);
  padding: 18px;
  box-shadow: 0 24px 60px -48px rgba(27, 25, 21, 0.7);
}
.fa-hero-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.17em;
  text-transform: uppercase;
}
.fa-hero-card-head small { color: var(--accent); }
.fa-hero-card > button {
  width: 100%;
  padding: 14px 2px;
  border-bottom: 1px solid var(--line);
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) 16px;
  align-items: center;
  gap: 10px;
  text-align: left;
  transition: padding 200ms ease, color 200ms ease;
}
.fa-hero-card > button:hover { padding-left: 8px; padding-right: 0; color: var(--accent); }
.fa-hero-card > button b {
  color: var(--accent);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.1em;
}
.fa-hero-card > button span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.fa-hero-card > button strong { font-size: 12px; font-weight: 600; }
.fa-hero-card > button small { color: var(--muted); font-size: 10px; line-height: 1.4; }
.fa-hero-card-foot { margin: 13px 0 0; color: var(--muted); font-size: 9px; letter-spacing: 0.08em; }

/* ------------------------------------------------------------- section ---- */
.fa-section { padding: 64px 0 12px; scroll-margin-top: 92px; }
.fa-section-head {
  display: grid;
  grid-template-columns: 66px minmax(0, 1fr) minmax(240px, 320px);
  gap: 24px;
  align-items: end;
  padding-top: 22px;
  margin-bottom: 30px;
  border-top: 1px solid var(--line-strong);
}
.fa-index { color: var(--accent); font-size: 11px; font-weight: 600; letter-spacing: 0.16em; }
.fa-section-head h2 {
  margin: 0;
  font-family: "Playfair Display", Georgia, serif;
  font-size: clamp(34px, 4.5vw, 54px);
  font-weight: 400;
  line-height: 1;
  letter-spacing: -0.045em;
}
.fa-section-head h2 em { color: var(--accent); font-weight: 400; }
.fa-section-aside {
  margin: 0;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.7;
  padding-bottom: 4px;
}

/* ------------------------------------------------------ profile section ---- */
.fa-profile {
  border: 1px solid var(--line);
  border-radius: 22px;
  background: var(--surface);
  overflow: hidden;
  box-shadow: 0 30px 80px -64px rgba(27, 25, 21, 0.85);
}
.fa-cover { position: relative; height: 220px; overflow: hidden; background: var(--paper-2); }
.fa-cover > img { width: 100%; height: 100%; object-fit: cover; object-position: center 45%; filter: saturate(0.7) contrast(1.04); }
.fa-cover-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(20, 18, 15, 0.08), rgba(20, 18, 15, 0.54));
}
.fa-cover-issue {
  position: absolute;
  top: 18px;
  left: 20px;
  padding: 5px 9px;
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 999px;
  color: rgba(255, 255, 255, 0.88);
  background: rgba(20, 18, 15, 0.14);
  backdrop-filter: blur(8px);
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.17em;
  text-transform: uppercase;
}
.fa-cover-caption {
  position: absolute;
  right: 24px;
  bottom: 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  color: #fff;
  text-align: right;
}
.fa-cover-caption span { font-family: "Playfair Display", Georgia, serif; font-size: 20px; font-style: italic; letter-spacing: -0.02em; }
.fa-cover-caption strong { font-size: 8px; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; opacity: 0.78; }
.fa-profile-inner { padding: 0 32px 30px; }
.fa-profile-top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 22px;
  flex-wrap: wrap;
  margin-top: -48px;
  position: relative;
  z-index: 2;
}
.fa-profile-avatar { position: relative; }
.fa-profile-avatar > .fa-avatar-wrap { box-shadow: 0 8px 30px -12px rgba(27, 25, 21, 0.5); }
.fa-avatar-badge {
  position: absolute;
  right: 4px;
  bottom: 6px;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 3px solid var(--surface);
  background: var(--accent);
  color: #fff;
}
.fa-profile-actions { display: flex; align-items: center; gap: 8px; padding-bottom: 8px; flex-wrap: wrap; }
.fa-ghost-btn, .fa-dark-btn {
  height: 38px;
  padding: 0 16px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.05em;
  transition: all 180ms ease;
}
.fa-ghost-btn { border: 1px solid var(--line); background: var(--surface); }
.fa-ghost-btn:hover { border-color: var(--ink); background: var(--paper); }
.fa-dark-btn { background: var(--ink); color: var(--surface); border: 1px solid var(--ink); }
.fa-dark-btn:hover { background: var(--accent); border-color: var(--accent); transform: translateY(-1px); }
.fa-profile-identity {
  display: grid;
  grid-template-columns: minmax(220px, 0.75fr) minmax(260px, 1.25fr);
  gap: 30px;
  align-items: end;
  padding: 16px 0 18px;
}
.fa-profile-name h3 {
  margin: 0 0 3px;
  display: flex;
  align-items: center;
  font-family: "Playfair Display", Georgia, serif;
  font-size: clamp(30px, 4vw, 42px);
  font-weight: 500;
  letter-spacing: -0.045em;
  line-height: 1;
}
.fa-profile-name .fa-handle { margin: 0; font-size: 11px; letter-spacing: 0.04em; }
.fa-bio { margin: 0; color: var(--ink-soft); font-size: 13px; line-height: 1.65; max-width: 560px; }
.fa-profile-facts {
  display: flex;
  align-items: center;
  gap: 26px;
  flex-wrap: wrap;
  padding: 16px 0 20px;
  border-top: 1px solid var(--line);
}
.fa-profile-facts > div { display: flex; align-items: baseline; gap: 6px; }
.fa-profile-facts strong { font-family: "Playfair Display", Georgia, serif; font-size: 20px; font-weight: 500; font-style: italic; }
.fa-profile-facts span { color: var(--muted); font-size: 9px; font-weight: 600; letter-spacing: 0.13em; text-transform: uppercase; }
.fa-discipline { margin-left: auto; color: var(--muted); font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase; }
.fa-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  margin-bottom: 14px;
  overflow-x: auto;
  scrollbar-width: none;
}
.fa-tabs::-webkit-scrollbar { display: none; }
.fa-tab {
  position: relative;
  padding: 16px 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
  transition: color 180ms ease;
}
.fa-tab span { font-size: 8px; color: var(--line-strong); letter-spacing: 0.05em; }
.fa-tab:hover { color: var(--ink); }
.fa-tab.is-active { color: var(--ink); }
.fa-tab.is-active::after {
  content: "";
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: -1px;
  height: 2px;
  background: var(--accent);
}
.fa-tab.is-active span { color: var(--accent); }
.fa-tab-hint { margin: 0 0 0 auto; padding: 0 12px; color: var(--muted); font-size: 9px; font-style: italic; white-space: nowrap; }
.fa-thumb-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding-top: 12px;
}
.fa-thumb {
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: var(--surface);
  overflow: hidden;
  transition: border-color 200ms ease, box-shadow 200ms ease, transform 200ms ease;
}
.fa-thumb:hover { border-color: var(--line-strong); box-shadow: 0 18px 40px -34px rgba(27, 25, 21, 0.8); transform: translateY(-2px); }
.fa-thumb-media { position: relative; aspect-ratio: 4 / 5; overflow: hidden; background: var(--paper-2); }
.fa-thumb-media > img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: saturate(0.82) contrast(1.02);
  transition: transform 700ms cubic-bezier(0.22, 1, 0.36, 1), filter 400ms ease;
}
.fa-thumb:hover .fa-thumb-media > img { transform: scale(1.045); filter: saturate(1) contrast(1.02); }
.fa-thumb-note {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background:
    radial-gradient(circle at 84% 16%, rgba(150, 58, 42, 0.09), transparent 34%),
    linear-gradient(155deg, #efe8db, #fbf7ef);
}
.fa-note-open { color: var(--accent); font-family: "Playfair Display", Georgia, serif; font-size: 34px; line-height: 0.6; height: 22px; }
.fa-thumb-note blockquote {
  margin: 0;
  font-family: "Playfair Display", Georgia, serif;
  font-size: clamp(14px, 1.5vw, 19px);
  font-weight: 400;
  line-height: 1.25;
  letter-spacing: -0.025em;
}
.fa-note-rule { width: 30px; height: 1px; background: var(--accent); }
.fa-thumb-kind {
  position: absolute;
  top: 9px;
  left: 9px;
  padding: 4px 7px;
  border-radius: 999px;
  background: rgba(255, 252, 246, 0.86);
  color: var(--ink-soft);
  backdrop-filter: blur(8px);
  font-size: 7.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.fa-thumb-actions {
  position: absolute;
  top: 8px;
  right: 8px;
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity 200ms ease, transform 200ms ease;
}
.fa-thumb:hover .fa-thumb-actions, .fa-thumb:focus-within .fa-thumb-actions { opacity: 1; transform: translateY(0); }
.fa-tile-action {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 252, 246, 0.93);
  color: var(--ink);
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 14px rgba(27, 25, 21, 0.14);
  transition: background 180ms ease, color 180ms ease, transform 180ms ease;
}
.fa-tile-action:hover { background: var(--ink); color: var(--surface); transform: scale(1.05); }
.fa-tile-action.is-on { background: var(--accent); color: #fff; }
.fa-thumb-caption {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  padding: 8px 9px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 9px;
  background: rgba(255, 252, 246, 0.92);
  backdrop-filter: blur(10px);
  box-shadow: 0 10px 24px -16px rgba(27, 25, 21, 0.55);
  color: var(--ink);
}
.fa-thumb-caption > span {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 3px;
  color: var(--accent);
  font-size: 6.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.fa-thumb-caption p { margin: 0; font-size: 10.5px; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.fa-thumb-foot {
  min-height: 42px;
  padding: 8px 9px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  border-top: 1px solid var(--line);
}
.fa-thumb-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 9.5px; font-weight: 600; letter-spacing: 0.02em; }
.fa-thumb-source { flex: 0 0 auto; color: var(--muted); font-size: 7px; letter-spacing: 0.08em; text-transform: uppercase; }
.fa-repost-pill {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 5px 7px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--paper);
  color: var(--ink-soft);
  font-size: 6.8px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  transition: background 200ms ease, color 200ms ease, border-color 200ms ease, transform 200ms ease, box-shadow 200ms ease;
}
.fa-repost-pill:hover {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--surface);
  transform: translateY(-1px);
  box-shadow: 0 5px 12px -6px rgba(27, 25, 21, 0.65);
}
.fa-repost-arrow { transition: transform 200ms ease; }
.fa-repost-pill:hover .fa-repost-arrow { transform: translate(2px, -2px); }
.fa-empty {
  margin: 16px;
  padding: 54px 20px;
  border: 1px dashed var(--line-strong);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--muted);
  text-align: center;
}
.fa-empty p { max-width: 350px; margin: 0; font-size: 12px; line-height: 1.6; }

/* ---------------------------------------------------------- feed section ---- */
.fa-feed-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 286px;
  align-items: start;
  gap: 38px;
}
.fa-feed-col { width: 100%; max-width: 640px; margin-inline: auto; display: flex; flex-direction: column; gap: 22px; }
.fa-post {
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface);
  overflow: hidden;
  box-shadow: 0 24px 60px -56px rgba(27, 25, 21, 0.9);
}
.fa-post-head { display: flex; align-items: center; gap: 11px; padding: 15px 17px 11px; }
.fa-post-author { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
.fa-post-author strong { display: flex; align-items: center; font-size: 12px; font-weight: 600; letter-spacing: 0.01em; }
.fa-post-author p { margin: 0; color: var(--muted); font-size: 9px; letter-spacing: 0.03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fa-post-copy { margin: 0; padding: 1px 17px 13px; color: var(--ink-soft); font-size: 12.5px; line-height: 1.65; }
.fa-post-time { margin-left: 7px; color: var(--muted); font-size: 9px; letter-spacing: 0.09em; text-transform: uppercase; }
.fa-store-chip {
  flex: 0 0 auto;
  padding: 4px 7px;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--accent);
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.fa-media {
  position: relative;
  height: clamp(340px, 46vw, 540px);
  background: #191713;
  overflow: hidden;
  user-select: none;
}
.fa-media-scroll {
  width: 100%;
  height: 100%;
  display: flex;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.fa-media-scroll::-webkit-scrollbar { display: none; }
.fa-media-slide { width: 100%; height: 100%; min-width: 100%; scroll-snap-align: center; }
.fa-media-slide img { width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.fa-media-counter {
  position: absolute;
  top: 12px;
  right: 12px;
  padding: 5px 8px;
  border-radius: 999px;
  background: rgba(20, 18, 15, 0.42);
  backdrop-filter: blur(8px);
  color: rgba(255, 255, 255, 0.88);
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.14em;
}
.fa-media-nav {
  position: absolute;
  top: 50%;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 252, 246, 0.87);
  color: var(--ink);
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.16);
  transform: translateY(-50%);
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease, background 180ms ease, transform 180ms ease;
}
.fa-media-nav:hover { background: #fff; transform: translateY(-50%) scale(1.04); }
.fa-media-nav.is-prev { left: 12px; }
.fa-media-nav.is-next { right: 12px; }
.fa-media:hover .fa-media-nav, .fa-media:focus-within .fa-media-nav { opacity: 1; pointer-events: auto; }
.fa-media-nav:disabled { opacity: 0 !important; pointer-events: none !important; }
.fa-media-dots {
  position: absolute;
  left: 50%;
  bottom: 12px;
  display: flex;
  align-items: center;
  gap: 0;
  padding: 4px 6px;
  border-radius: 999px;
  background: rgba(20, 18, 15, 0.28);
  backdrop-filter: blur(8px);
  transform: translateX(-50%);
}
.fa-dot { width: 14px; height: 14px; display: grid; place-items: center; }
.fa-dot span { display: block; }
.fa-dot::after {
  content: "";
  display: block;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.45);
  transition: width 200ms ease, background 200ms ease;
}
.fa-dot.is-active::after { width: 14px; background: #fff; }
.fa-scroll-hint {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 999px;
  background: rgba(255, 252, 246, 0.92);
  color: var(--ink);
  backdrop-filter: blur(8px);
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.13);
  transition: background 180ms ease, transform 180ms ease;
}
.fa-scroll-hint:hover { background: #fff; transform: translateY(-1px); }

.fa-actions { display: flex; align-items: center; gap: 14px; padding: 14px 17px 11px; }
.fa-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink);
  opacity: 0.82;
  font-size: 10px;
  font-weight: 500;
  transition: opacity 180ms ease, color 180ms ease, transform 180ms ease;
}
.fa-action:hover { opacity: 1; color: var(--accent); transform: translateY(-1px); }
.fa-action.is-liked { color: var(--accent); opacity: 1; }
.fa-action.is-reposted { color: var(--sage); opacity: 1; }
.fa-action.is-saved { color: var(--ink); opacity: 1; }
.fa-action-share { margin-left: auto; }
.fa-action-save { margin-left: 0; }
.fa-reposted-by {
  width: 100%;
  padding: 0 17px 13px;
  display: flex;
  align-items: center;
  gap: 9px;
  text-align: left;
  color: var(--muted);
  font-size: 9.5px;
}
.fa-avatar-stack { display: flex; padding-left: 5px; flex: 0 0 auto; }
.fa-avatar-stack img {
  width: 22px;
  height: 22px;
  margin-left: -7px;
  border: 2px solid var(--surface);
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 0 0 1px rgba(201, 188, 170, 0.4);
}
.fa-reposted-copy { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fa-reposted-copy strong { color: var(--ink); font-weight: 600; }
.fa-reposted-by:hover .fa-reposted-copy strong { text-decoration: underline; text-underline-offset: 2px; }
.fa-reposted-arrow { color: var(--accent); transition: transform 180ms ease; flex: 0 0 auto; }
.fa-reposted-by:hover .fa-reposted-arrow { transform: translate(2px, -2px); }
.fa-comments-link {
  width: 100%;
  padding: 0 17px 15px;
  text-align: left;
  color: var(--muted);
  font-size: 9.5px;
  transition: color 180ms ease;
}
.fa-comments-link:hover { color: var(--accent); }

.fa-note-post { background: linear-gradient(155deg, #faf6ee, #fffcf6 60%); }
.fa-note-body {
  margin: 0;
  padding: 10px 24px 24px;
  font-family: "Playfair Display", Georgia, serif;
  font-size: clamp(20px, 2.8vw, 28px);
  font-weight: 400;
  line-height: 1.3;
  letter-spacing: -0.03em;
}
.fa-note-sign {
  display: block;
  margin-top: 14px;
  color: var(--muted);
  font-family: "Inter", sans-serif;
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.fa-repost-confirm {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 0 17px 15px;
  padding: 9px 11px;
  border: 1px solid rgba(92, 107, 87, 0.28);
  border-radius: 10px;
  background: rgba(92, 107, 87, 0.08);
  color: var(--sage);
  font-size: 9.5px;
}
.fa-repost-confirm > span { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }
.fa-repost-confirm button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--ink);
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.fa-repost-confirm button:hover { color: var(--accent); }

/* ------------------------------------------------------- product post ---- */
.fa-product-media {
  position: relative;
  height: clamp(360px, 44vw, 500px);
  overflow: hidden;
  background: var(--paper-2);
}
.fa-product-media img { width: 100%; height: 100%; object-fit: cover; filter: saturate(0.9); transition: transform 700ms cubic-bezier(0.22, 1, 0.36, 1); }
.fa-product-media:hover img { transform: scale(1.025); }
.fa-product-label,
.fa-product-edition {
  position: absolute;
  padding: 5px 8px;
  border-radius: 999px;
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  backdrop-filter: blur(8px);
}
.fa-product-label { top: 12px; left: 12px; background: rgba(255, 252, 246, 0.9); color: var(--ink); }
.fa-product-edition { right: 12px; bottom: 12px; background: rgba(20, 18, 15, 0.4); color: #fff; }
.fa-product-info { padding: 16px 17px 4px; }
.fa-product-titleline { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; }
.fa-product-titleline h3 {
  margin: 0;
  font-family: "Playfair Display", Georgia, serif;
  font-size: 25px;
  font-weight: 500;
  letter-spacing: -0.035em;
  line-height: 1.1;
}
.fa-product-titleline strong { color: var(--accent); font-size: 13px; font-weight: 600; }
.fa-product-info > p { margin: 7px 0 12px; color: var(--ink-soft); font-size: 11.5px; line-height: 1.65; }
.fa-product-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0 4px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.fa-swatches { display: flex; align-items: center; gap: 6px; }
.fa-swatches > span { width: 13px; height: 13px; border-radius: 50%; border: 2px solid var(--surface); box-shadow: 0 0 0 1px var(--line); }
.fa-swatches > span.is-active { box-shadow: 0 0 0 1px var(--ink); }
.fa-swatches small { margin-left: 3px; color: var(--ink-soft); font-size: 8px; }
.fa-product-actions { padding-top: 13px; gap: 11px; }
.fa-quick-launch {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 11px;
  border-radius: 999px;
  background: var(--ink);
  color: var(--surface);
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  transition: background 180ms ease, transform 180ms ease, box-shadow 180ms ease;
}
.fa-quick-launch:hover { background: var(--accent); transform: translateY(-1px); box-shadow: 0 6px 16px -8px rgba(150, 58, 42, 0.7); }
.fa-product-actions .fa-action-share { margin-left: auto; }

/* ---------------------------------------------------------------- aside ---- */
.fa-aside { position: sticky; top: 96px; display: flex; flex-direction: column; gap: 14px; }
.fa-aside-card {
  border: 1px solid var(--line);
  border-radius: 16px;
  background: rgba(255, 252, 246, 0.74);
  padding: 17px;
}
.fa-quote-card { background: linear-gradient(150deg, #f0e8db, #fbf7ef); }
.fa-quote-card blockquote {
  margin: 2px 0 10px;
  font-family: "Playfair Display", Georgia, serif;
  font-size: 20px;
  font-weight: 400;
  font-style: italic;
  line-height: 1.3;
  letter-spacing: -0.025em;
}
.fa-quote-card p { margin: 0; color: var(--muted); font-size: 8px; letter-spacing: 0.11em; text-transform: uppercase; }
.fa-aside-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 10px;
  margin-bottom: 5px;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.fa-aside-head small { color: var(--muted); font-size: 8px; font-weight: 500; }
.fa-trend-row {
  width: 100%;
  padding: 9px 0;
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto 14px;
  align-items: center;
  gap: 6px;
  text-align: left;
  border-bottom: 1px solid rgba(222, 212, 196, 0.55);
  transition: color 180ms ease, padding 180ms ease;
}
.fa-trend-row:last-of-type { border-bottom: 0; }
.fa-trend-row:hover { color: var(--accent); padding-left: 3px; }
.fa-trend-row > span { color: var(--accent); font-size: 7px; font-weight: 700; }
.fa-trend-row strong { font-size: 10.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
.fa-trend-row small { color: var(--muted); font-size: 8px; }
.fa-suggest-row { display: flex; align-items: center; gap: 8px; padding: 8px 0; }
.fa-suggest-row > div { min-width: 0; flex: 1; display: flex; flex-direction: column; }
.fa-suggest-row strong { font-size: 10px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fa-suggest-row small { color: var(--muted); font-size: 8px; }
.fa-suggest-row button {
  flex: 0 0 auto;
  padding: 5px 8px;
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: 7.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  transition: all 180ms ease;
}
.fa-suggest-row button:hover { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.fa-suggest-row button.is-following { background: var(--paper-2); color: var(--muted); }
.fa-aside-foot {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 2px 2px 0;
  color: var(--muted);
  font-size: 8.5px;
  line-height: 1.6;
}
.fa-aside-foot svg { flex: 0 0 auto; margin-top: 1px; color: var(--accent); }

/* --------------------------------------------------------------- modals ---- */
.fa-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  padding: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(20, 18, 15, 0.46);
  backdrop-filter: blur(7px);
  animation: fa-fade 200ms ease-out;
}
.fa-dialog {
  width: min(460px, 100%);
  max-height: min(86vh, 720px);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 20px;
  background: var(--surface);
  box-shadow: 0 40px 100px -30px rgba(20, 18, 15, 0.6);
  overflow: auto;
  animation: fa-rise 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fa-dialog-head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 20px 20px 14px;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 252, 246, 0.94);
  backdrop-filter: blur(12px);
}
.fa-dialog-head h3 {
  margin: 0;
  font-family: "Playfair Display", Georgia, serif;
  font-size: 28px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.04em;
}
.fa-dialog-foot {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 14px 20px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 9px;
  letter-spacing: 0.03em;
}
.fa-repost-list { padding: 4px 20px 8px; }
.fa-repost-person { display: flex; gap: 11px; padding: 14px 0; border-bottom: 1px solid var(--line); }
.fa-repost-person:last-child { border-bottom: 0; }
.fa-repost-person-body { min-width: 0; flex: 1; }
.fa-repost-person-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.fa-repost-person-line strong { font-size: 12px; font-weight: 600; }
.fa-repost-person-line span { color: var(--muted); font-size: 8px; letter-spacing: 0.06em; }
.fa-repost-person-body .fa-handle { margin: 0; font-size: 8px; }
.fa-repost-quote {
  margin: 8px 0 0;
  padding: 9px 11px;
  border-left: 2px solid var(--accent);
  border-radius: 0 8px 8px 0;
  background: var(--surface-2);
  color: var(--ink-soft);
  font-size: 11px;
  line-height: 1.6;
}
.fa-repost-empty { margin: 7px 0 0; color: var(--muted); font-size: 10px; }

/* quick actions */
.fa-quick-dialog { width: min(480px, 100%); }
.fa-quick-product {
  display: flex;
  gap: 13px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line);
  background: var(--surface-2);
}
.fa-quick-product img { width: 76px; height: 92px; border-radius: 10px; object-fit: cover; }
.fa-quick-product > div { min-width: 0; display: flex; flex-direction: column; justify-content: center; }
.fa-quick-product h4 {
  margin: 0 0 3px;
  font-family: "Playfair Display", Georgia, serif;
  font-size: 21px;
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.03em;
}
.fa-quick-product p { margin: 0 0 6px; color: var(--muted); font-size: 9px; }
.fa-quick-product strong { color: var(--accent); font-size: 12px; font-weight: 600; }
.fa-quick-options { padding: 6px 20px; }
.fa-quick-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
  text-align: left;
}
.fa-quick-option:last-of-type { border-bottom: 0; }
.fa-quick-option > span:nth-child(2) { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
.fa-quick-option strong { font-size: 11px; font-weight: 600; }
.fa-quick-option small { color: var(--muted); font-size: 9px; line-height: 1.4; }
.fa-quick-option > svg { color: var(--muted); flex: 0 0 auto; }
.fa-quick-option:hover strong { color: var(--accent); }
.fa-quick-option.is-on strong { color: var(--accent); }
.fa-quick-icon {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--paper-2);
  color: var(--ink-soft);
}
.fa-quick-option:hover .fa-quick-icon { background: var(--accent-soft); color: var(--accent); }
.fa-fit-notes {
  margin: 0 0 8px 45px;
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  animation: fa-fade 180ms ease-out;
}
.fa-fit-notes p { margin: 0 0 5px; color: var(--ink-soft); font-size: 9.5px; line-height: 1.5; }
.fa-fit-notes p:last-child { margin-bottom: 0; }
.fa-fit-notes span { display: inline-block; min-width: 62px; color: var(--muted); font-size: 8px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.fa-quick-buy {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 15px 20px 19px;
  border-top: 1px solid var(--line);
  background: var(--surface);
}
.fa-qty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-2);
}
.fa-qty button { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; transition: background 180ms ease; }
.fa-qty button:hover { background: var(--paper-2); }
.fa-qty span { min-width: 12px; text-align: center; font-size: 11px; font-weight: 600; }
.fa-primary-btn {
  flex: 1;
  min-width: 0;
  height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--ink);
  color: var(--surface);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  transition: background 180ms ease, transform 180ms ease;
}
.fa-primary-btn:hover { background: var(--accent); transform: translateY(-1px); }
.fa-quick-add span { margin-left: auto; opacity: 0.7; font-weight: 500; }
.fa-rot { transform: rotate(180deg); }

/* ---------------------------------------------------------------- toast ---- */
.fa-toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  z-index: 140;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 16px;
  border-radius: 999px;
  background: var(--ink);
  color: var(--surface);
  box-shadow: 0 18px 45px -18px rgba(20, 18, 15, 0.7);
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.02em;
  animation: fa-toast-in 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fa-toast svg { color: #b8d1a8; flex: 0 0 auto; }

@keyframes fa-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes fa-rise { from { opacity: 0; transform: translateY(18px) scale(0.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes fa-toast-in { from { opacity: 0; transform: translate(-50%, 12px); } to { opacity: 1; transform: translate(-50%, 0); } }

/* ---------------------------------------------------------- chat section ---- */
.fa-chat-shell {
  position: relative;
  height: 720px;
  display: grid;
  grid-template-columns: 286px minmax(0, 1fr) 274px;
  grid-template-rows: minmax(0, 1fr);
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
  overflow: hidden;
  box-shadow: 0 34px 90px -70px rgba(27, 25, 21, 0.9);
}
.fa-chat-sidebar {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--surface-2);
  border-right: 1px solid var(--line);
  overflow: hidden;
}
.fa-chat-side-head { display: flex; align-items: flex-start; gap: 8px; padding: 20px 16px 12px; }
.fa-chat-side-head > div { flex: 1; min-width: 0; }
.fa-chat-side-head h3 {
  margin: 0;
  font-family: "Playfair Display", Georgia, serif;
  font-size: 27px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.04em;
}
.fa-chat-close { display: none; }
.fa-chat-search {
  margin: 0 14px 12px;
  padding: 8px 11px;
  display: flex;
  align-items: center;
  gap: 7px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--muted);
  transition: border-color 180ms ease;
}
.fa-chat-search:focus-within { border-color: var(--line-strong); }
.fa-chat-search input { min-width: 0; flex: 1; border: 0; outline: 0; background: transparent; color: var(--ink); font-size: 10.5px; }
.fa-chat-search input::placeholder { color: var(--muted); }
.fa-conv-list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 7px 8px; }
.fa-conv {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 9px;
  border-radius: 12px;
  text-align: left;
  transition: background 180ms ease, box-shadow 180ms ease;
}
.fa-conv:hover { background: rgba(255, 252, 246, 0.72); }
.fa-conv.is-active { background: var(--surface); box-shadow: inset 0 0 0 1px var(--line), 0 6px 16px -14px rgba(27, 25, 21, 0.5); }
.fa-conv-avatar { position: relative; flex: 0 0 auto; }
.fa-online-dot {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 9px;
  height: 9px;
  border: 2px solid var(--surface);
  border-radius: 50%;
  background: var(--sage);
}
.fa-conv-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
.fa-conv-line { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }
.fa-conv-line strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.5px; font-weight: 600; }
.fa-conv-line small { flex: 0 0 auto; color: var(--muted); font-size: 7px; }
.fa-conv-preview { display: flex; align-items: center; gap: 4px; color: var(--muted); font-size: 9px; overflow: hidden; }
.fa-conv-preview svg { flex: 0 0 auto; }
.fa-conv-preview span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fa-unread {
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: var(--accent);
  color: #fff;
  font-size: 7px;
  font-weight: 700;
}
.fa-chat-empty { margin: 24px 8px; color: var(--muted); font-size: 10px; text-align: center; }
.fa-chat-side-foot {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 8px;
  line-height: 1.5;
}
.fa-chat-side-foot svg { flex: 0 0 auto; color: var(--accent); }

.fa-chat-main { min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--surface); }
.fa-thread-head {
  min-height: 68px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 252, 246, 0.9);
  backdrop-filter: blur(10px);
}
.fa-thread-id { min-width: 0; flex: 1; }
.fa-thread-id strong { display: block; font-family: "Playfair Display", Georgia, serif; font-size: 18px; font-weight: 500; line-height: 1.1; letter-spacing: -0.02em; }
.fa-thread-id p { display: flex; align-items: center; gap: 4px; margin: 1px 0 0; color: var(--muted); font-size: 8px; letter-spacing: 0.03em; }
.fa-live-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--sage); box-shadow: 0 0 0 3px rgba(92, 107, 87, 0.12); }
.fa-thread-tools { display: flex; gap: 5px; }
.fa-thread-tools .fa-round-btn { width: 32px; height: 32px; }
.fa-inbox-trigger {
  display: none;
  align-items: center;
  gap: 4px;
  padding: 7px 9px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.fa-thread-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  background:
    radial-gradient(circle at 80% 12%, rgba(233, 226, 213, 0.34), transparent 30%),
    var(--surface-2);
}
.fa-day-divider { display: flex; align-items: center; justify-content: center; margin: 0 0 4px; }
.fa-day-divider span {
  padding: 4px 9px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--muted);
  font-size: 7px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.fa-msg { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; max-width: 100%; }
.fa-msg.is-mine { align-items: flex-end; }
.fa-bubble {
  max-width: min(78%, 390px);
  padding: 9px 13px;
  border: 1px solid var(--line);
  border-radius: 15px 15px 15px 4px;
  background: var(--surface);
  color: var(--ink);
  font-size: 11.5px;
  line-height: 1.55;
  box-shadow: 0 6px 14px -14px rgba(27, 25, 21, 0.6);
}
.fa-bubble.is-mine { border-color: var(--ink); border-radius: 15px 15px 4px 15px; background: var(--ink); color: var(--surface); }
.fa-msg-meta { display: inline-flex; align-items: center; gap: 3px; padding: 0 4px; color: var(--muted); font-size: 7px; letter-spacing: 0.03em; }
.fa-msg-photos { display: flex; gap: 6px; }
.fa-msg-photos img {
  width: 94px;
  height: 108px;
  border-radius: 12px;
  border: 2px solid var(--surface);
  object-fit: cover;
  box-shadow: 0 6px 18px -14px rgba(27, 25, 21, 0.7);
}
.fa-photo-note {
  padding: 5px 9px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink-soft);
  font-size: 8.5px;
}
.fa-share-msg {
  width: 260px;
  max-width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: var(--surface);
  text-align: left;
  box-shadow: 0 8px 20px -20px rgba(27, 25, 21, 0.7);
  transition: border-color 180ms ease, transform 180ms ease;
}
.fa-share-msg:hover { border-color: var(--line-strong); transform: translateY(-1px); }
.fa-share-msg.is-product { width: 232px; }
.fa-share-thumb { flex: 0 0 auto; border-radius: 8px; object-fit: cover; }
.fa-share-thumb.is-post { width: 54px; height: 54px; }
.fa-share-thumb.is-product { width: 36px; height: 36px; border-radius: 7px; }
.fa-share-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
.fa-share-kind { display: inline-flex; align-items: center; gap: 3px; color: var(--accent); font-size: 6.5px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
.fa-share-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 9.5px; font-weight: 600; }
.fa-share-copy small { color: var(--muted); font-size: 7.5px; }
.fa-share-msg > svg { flex: 0 0 auto; color: var(--muted); }
.fa-typing { display: flex; align-items: center; gap: 6px; margin-top: 2px; color: var(--muted); font-size: 7.5px; }
.fa-typing > span { display: inline-flex; align-items: center; gap: 2px; padding: 5px 8px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); }
.fa-typing i { width: 3px; height: 3px; border-radius: 50%; background: var(--muted); animation: fa-blink 1.4s infinite; }
.fa-typing i:nth-child(2) { animation-delay: 0.16s; }
.fa-typing i:nth-child(3) { animation-delay: 0.32s; }
@keyframes fa-blink { 0%, 70%, 100% { opacity: 0.28; transform: translateY(0); } 35% { opacity: 1; transform: translateY(-1px); } }

.fa-composer { flex: 0 0 auto; padding: 10px 16px 14px; border-top: 1px solid var(--line); background: var(--surface); }
.fa-attach-row { display: flex; align-items: center; gap: 5px; padding-bottom: 8px; overflow-x: auto; scrollbar-width: none; }
.fa-attach-row::-webkit-scrollbar { display: none; }
.fa-attach-row > span { margin-right: 3px; color: var(--muted); font-size: 7px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; white-space: nowrap; }
.fa-attach-row button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border: 1px solid var(--line);
  border-radius: 999px;
  white-space: nowrap;
  font-size: 8px;
  font-weight: 600;
  color: var(--ink-soft);
  transition: all 180ms ease;
}
.fa-attach-row button:hover { background: var(--paper-2); border-color: var(--line-strong); color: var(--ink); }
.fa-compose-form {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 5px 5px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-2);
  transition: border-color 180ms ease, background 180ms ease;
}
.fa-compose-form:focus-within { border-color: var(--line-strong); background: var(--surface); }
.fa-compose-form input { min-width: 0; flex: 1; border: 0; outline: 0; background: transparent; color: var(--ink); font-size: 11px; }
.fa-compose-form input::placeholder { color: var(--muted); }
.fa-send {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--surface);
  transition: background 180ms ease, transform 180ms ease, opacity 180ms ease;
}
.fa-send:hover:not(:disabled) { background: var(--accent); transform: translateY(-1px); }
.fa-send:disabled { opacity: 0.28; cursor: not-allowed; }

.fa-chat-details { min-width: 0; border-left: 1px solid var(--line); background: var(--surface); overflow-y: auto; padding: 18px 16px; }
.fa-details-head { padding-bottom: 14px; border-bottom: 1px solid var(--line); }
.fa-details-head h3 {
  margin: 0 0 3px;
  font-family: "Playfair Display", Georgia, serif;
  font-size: 24px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.04em;
}
.fa-details-head p { margin: 0; color: var(--muted); font-size: 8.5px; }
.fa-shared-group { padding: 14px 0; border-bottom: 1px solid var(--line); }
.fa-shared-group:last-of-type { border-bottom: 0; }
.fa-shared-label { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8px; color: var(--ink); font-size: 7.5px; font-weight: 700; letter-spacing: 0.13em; text-transform: uppercase; }
.fa-shared-label small { color: var(--muted); font-size: 7px; font-weight: 500; }
.fa-shared-photos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px; }
.fa-shared-photos img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 7px; border: 1px solid var(--line); }
.fa-shared-row { display: flex; align-items: center; gap: 8px; padding: 5px 0; }
.fa-shared-row img { width: 42px; height: 42px; border-radius: 7px; object-fit: cover; border: 1px solid var(--line); }
.fa-shared-row img.is-product { width: 29px; height: 29px; border-radius: 5px; }
.fa-shared-row > div { min-width: 0; flex: 1; display: flex; flex-direction: column; }
.fa-shared-row strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 8.5px; font-weight: 600; }
.fa-shared-row small { color: var(--muted); font-size: 7px; }
.fa-shared-row > svg { flex: 0 0 auto; color: var(--muted); }
.fa-details-note { display: flex; align-items: flex-start; gap: 6px; margin-top: 12px; padding: 9px; border-radius: 8px; background: var(--surface-2); color: var(--muted); font-size: 8px; line-height: 1.5; }
.fa-details-note svg { flex: 0 0 auto; margin-top: 1px; color: var(--accent); }

/* --------------------------------------------------------------- footer ---- */
.fa-footer {
  display: flex;
  align-items: center;
  gap: 22px;
  margin-top: 52px;
  padding: 25px 0 36px;
  border-top: 1px solid var(--line-strong);
  color: var(--muted);
  font-size: 9px;
}
.fa-footer-mark { font-family: "Playfair Display", Georgia, serif; font-size: 18px; color: var(--ink); font-weight: 600; letter-spacing: -0.03em; }
.fa-footer p { margin: 0; flex: 1; }
.fa-footer-links { display: flex; gap: 4px; }
.fa-footer-links button { padding: 5px 8px; border-radius: 999px; font-size: 8px; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase; }
.fa-footer-links button:hover { background: var(--surface); color: var(--ink); }

/* ----------------------------------------------------------- responsive ---- */
@media (max-width: 1180px) {
  .fa-feed-layout { grid-template-columns: minmax(0, 1fr); }
  .fa-aside { display: none; }
  .fa-chat-shell { grid-template-columns: 276px minmax(0, 1fr); }
  .fa-chat-details { display: none; }
}
@media (max-width: 1000px) {
  .fa-hero { grid-template-columns: minmax(0, 1fr); gap: 34px; }
  .fa-hero-side { max-width: 480px; }
  .fa-thumb-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .fa-section-head { grid-template-columns: 48px minmax(0, 1fr); }
  .fa-section-aside { grid-column: 2; max-width: 560px; }
  .fa-profile-inner { padding-inline: 24px; }
  .fa-profile-identity { grid-template-columns: minmax(200px, 0.8fr) minmax(220px, 1.2fr); }
}
@media (max-width: 820px) {
  .fa-header-in { height: 64px; gap: 14px; }
  .fa-nav { margin-left: auto; }
  .fa-optional, .fa-head-avatar { display: none; }
  .fa-chat-shell { display: block; height: 680px; }
  .fa-chat-sidebar {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: 8;
    width: min(310px, 90%);
    border-right: 0;
    box-shadow: 22px 0 50px -24px rgba(27, 25, 21, 0.35);
    transform: translateX(-102%);
    transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .fa-chat-sidebar.is-open { transform: translateX(0); }
  .fa-chat-close { display: inline-grid; }
  .fa-chat-main { height: 100%; }
  .fa-inbox-trigger { display: inline-flex; }
  .fa-thread-tools .fa-round-btn:nth-child(3) { display: none; }
}
@media (max-width: 740px) {
  .fa-hero { padding-top: 38px; }
  .fa-hero h1 { font-size: clamp(44px, 12vw, 68px); }
  .fa-hero-lede { font-size: 14px; }
  .fa-hero-side { max-width: none; }
  .fa-section { padding-top: 48px; }
  .fa-section-head { grid-template-columns: 32px minmax(0, 1fr); gap: 14px; margin-bottom: 22px; }
  .fa-section-head h2 { font-size: clamp(32px, 8vw, 44px); }
  .fa-section-aside { font-size: 10px; }
  .fa-profile-inner { padding: 0 16px 20px; }
  .fa-cover { height: 170px; }
  .fa-cover-caption { right: 16px; bottom: 14px; }
  .fa-cover-caption span { font-size: 16px; }
  .fa-cover-issue { top: 12px; left: 12px; }
  .fa-profile-top { margin-top: -38px; gap: 14px; }
  .fa-profile-avatar > .fa-avatar-wrap { width: 88px !important; height: 88px !important; }
  .fa-profile-actions { padding-bottom: 2px; }
  .fa-ghost-btn, .fa-dark-btn { height: 34px; padding-inline: 12px; font-size: 9px; }
  .fa-profile-identity { grid-template-columns: 1fr; gap: 8px; padding-top: 12px; }
  .fa-bio { font-size: 12px; }
  .fa-profile-facts { gap: 16px; padding: 13px 0 15px; }
  .fa-discipline { display: none !important; }
  .fa-tab-hint { display: none; }
  .fa-thumb-grid { gap: 8px; }
  .fa-thumb-foot { min-height: 38px; padding: 7px; }
  .fa-thumb-title { font-size: 8.5px; }
  .fa-repost-pill { font-size: 6px; padding: 4px 5px; }
  .fa-repost-pill span { max-width: 62px; overflow: hidden; text-overflow: ellipsis; }
  .fa-media { height: 420px; }
  .fa-product-media { height: 400px; }
  .fa-post-head { padding: 13px 13px 10px; }
  .fa-post-copy { padding-inline: 13px; }
  .fa-actions { padding-inline: 13px; gap: 11px; }
  .fa-reposted-by, .fa-comments-link { padding-inline: 13px; }
  .fa-product-info { padding-inline: 13px; }
  .fa-product-actions { flex-wrap: wrap; }
  .fa-product-actions .fa-quick-launch { margin-left: auto; }
  .fa-product-actions .fa-action-share { margin-left: 0; }
  .fa-footer { flex-wrap: wrap; gap: 10px; }
  .fa-footer p { flex-basis: 100%; order: 3; }
}
@media (max-width: 560px) {
  .fa-header-in, .fa-main, .fa-hero, .fa-section, .fa-footer { width: min(100% - 24px, 1280px); }
  .fa-wordmark b { font-size: 19px; }
  .fa-wordmark span { display: none; }
  .fa-nav button { padding: 7px 8px; font-size: 8px; letter-spacing: 0.12em; }
  .fa-head-actions { gap: 4px; }
  .fa-round-btn { width: 34px; height: 34px; }
  .fa-hero-eyebrow { font-size: 8px; margin-bottom: 16px; }
  .fa-hero-lede { margin-top: 18px; line-height: 1.65; }
  .fa-hero-tags span { font-size: 8px; padding: 6px 9px; }
  .fa-hero-card { padding: 14px; }
  .fa-thumb-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fa-thumb-note { padding: 12px; }
  .fa-thumb-note blockquote { font-size: 14px; }
  .fa-thumb-caption { left: 6px; right: 6px; bottom: 6px; padding: 6px 7px; }
  .fa-thumb-caption p { font-size: 9.5px; }
  .fa-thumb-kind { top: 6px; left: 6px; font-size: 6.5px; }
  .fa-media { height: 340px; }
  .fa-product-media { height: 340px; }
  .fa-media-nav { display: none; }
  .fa-scroll-hint { right: 8px; bottom: 8px; font-size: 6px; padding: 5px 6px; }
  .fa-media-dots { bottom: 8px; }
  .fa-post-copy { font-size: 12px; }
  .fa-product-titleline h3 { font-size: 22px; }
  .fa-product-actions .fa-quick-launch { order: 10; width: 100%; justify-content: center; padding: 9px; }
  .fa-product-actions .fa-action-share { margin-left: auto; }
  .fa-chat-shell { height: 620px; border-radius: 15px; }
  .fa-thread-head { padding: 10px 12px; gap: 8px; }
  .fa-thread-id strong { font-size: 16px; }
  .fa-thread-id p { font-size: 7px; }
  .fa-thread-tools { gap: 3px; }
  .fa-thread-tools .fa-round-btn { width: 29px; height: 29px; }
  .fa-thread-body { padding: 12px 11px 10px; }
  .fa-bubble { max-width: 86%; font-size: 11px; }
  .fa-msg-photos img { width: 78px; height: 92px; }
  .fa-share-msg { width: 230px; }
  .fa-share-msg.is-product { width: 210px; }
  .fa-composer { padding: 8px 10px 10px; }
  .fa-attach-row > span { display: none; }
  .fa-footer-links { display: none; }
  .fa-dialog { max-height: 90vh; }
  .fa-quick-buy { flex-wrap: wrap; }
  .fa-primary-btn { min-width: 100%; }
  .fa-toast { width: max-content; max-width: calc(100% - 32px); bottom: 18px; font-size: 9px; }
}
@media (hover: none) {
  .fa-media-nav { display: none; }
  .fa-thumb-actions { opacity: 1; transform: none; }
  .fa-thumb:hover .fa-thumb-media > img { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .fa-root *, .fa-root *::before, .fa-root *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
`;



