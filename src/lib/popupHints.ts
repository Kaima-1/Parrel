// The small explanation shown under the label of every option in every popup, so each button says what it will do.
// A popup can pass its own hint; when it does not, the label is looked up here. Add new labels here to keep the whole app consistent.
const HINTS: Array<[RegExp, string]> = [
  [/^unfollow/i, "Their posts will stop showing in your feed"],
  [/^follow/i, "See their posts in your feed"],
  [/^(save post|save)$/i, "Keep it in your saved posts"],
  [/^remove from saved|^unsave/i, "It will leave your saved posts"],
  [/^save to (gallery|device|photos)/i, "A copy is saved to your device"],
  [/^share/i, "Send it to a friend or another app"],
  [/^copy link/i, "Copies the link to your clipboard"],
  [/^copy( text)?$/i, "Copies the text to your clipboard"],
  [/^view profile/i, "Opens their profile"],
  [/^manage store/i, "Products, orders and store settings"],
  [/^view store|^visit store/i, "Opens their store"],
  [/^pin to profile|^pin/i, "Shows it first on your profile"],
  [/^unpin/i, "It will no longer sit first on your profile"],
  [/^not interested/i, "It leaves your feed and you will see fewer like it"],
  [/^interested/i, "You will see more posts like this"],
  [/^report/i, "Tell us if something is wrong"],
  [/^block/i, "They can no longer follow, message or comment on your posts"],
  [/^unblock/i, "They will be able to find and follow you again"],
  [/^playback/i, "Speed, captions and full screen"],
  [/^delete post/i, "This post will be deleted"],
  [/^delete (for everyone|for all)/i, "Removed from both chats"],
  [/^delete for me/i, "Only removed from your view"],
  [/^(delete|remove)( reply| comment| message)?$/i, "This will be deleted and cannot be undone"],
  [/^remove repost/i, "Your repost will be taken down"],
  [/^unsend/i, "Removed for everyone in this chat"],
  [/^reply/i, "Reply to this message"],
  [/^forward/i, "Send it to another chat"],
  [/^(edit|edit caption|edit product)/i, "Change what you wrote"],
  [/^add caption/i, "Say something about this repost"],
  [/^hide replies/i, "Collapse the replies"],
  [/^show replies/i, "Open the replies"],
  [/^message seller/i, "Start a chat with the seller"],
  [/^add to cart/i, "Put it in your cart"],
  [/^choose options/i, "Pick a size or colour first"],
  [/^mute/i, "Stop alerts from this chat"],
  [/^unmute/i, "Get alerts from this chat again"],
  [/^delete chat/i, "The whole conversation will be deleted"],
  [/^log ?out|^sign out/i, "You will need to sign in again"],
  [/^retry/i, "Try sending it again"],
  [/^react/i, "Add an emoji to this message"],
  [/^select/i, "Pick more than one"],
  [/^info|^details/i, "Who saw it and when"],
];

export function hintFor(label?: string | null): string | undefined {
  if (!label) return undefined;
  const t = label.trim();
  for (const [re, hint] of HINTS) if (re.test(t)) return hint;
  return undefined;
}
