export const socialPlatforms = ["instagram", "facebook"] as const;
export type SocialPlatform = typeof socialPlatforms[number];
export const socialLabels = { instagram: "Instagram", facebook: "Facebook" } as const;
export type SocialAccount = {
  platform: SocialPlatform;
  id: string;
  name: string;
  reconnect: boolean;
};
export type Publication = {
  platform: SocialPlatform;
  account_id: string;
  state: "preparing" | "submitted" | "published" | "failed";
  url: string | null;
  retryable: boolean;
};
