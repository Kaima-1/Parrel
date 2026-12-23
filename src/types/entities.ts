/** The columns every profile card, avatar and people list needs. */
export interface ProfileSummary {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

/** Profile fields used by a profile page, including the cached copy. */
export interface Profile extends ProfileSummary {
  banner_url?: string | null;
  bio?: string | null;
  location?: string | null;
  show_followers?: boolean;
  show_following?: boolean;
  show_posts?: boolean;
}

export interface SuggestedProfile extends ProfileSummary {
  reason?: string | null;
  sharedCount?: number;
}

/** The store fields a profile or link card needs. */
export interface StoreSummary {
  id: string;
  name: string;
  handle: string;
}

export interface CommentLike {
  comment_id: string;
  user_id: string;
}

/** A comment after its joined profile and likes have been flattened. */
export interface CommentRow {
  id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  profiles: ProfileSummary | null;
  likes: CommentLike[];
}

export interface NotificationPost {
  id: string;
  image_urls: string[] | null;
  content: string | null;
}

/** A notification after its joined actor and post have been flattened. */
export interface NotificationRow {
  id: string;
  type: string;
  post_id: string | null;
  message: string | null;
  link: string | null;
  order_id: string | null;
  is_read: boolean;
  created_at: string;
  was_unread?: boolean;
  actor?: ProfileSummary | null;
  post?: NotificationPost | null;
}
