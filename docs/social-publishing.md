# VidLash publishing setup

The account menu and connection panels live in the Creator workspace. Direct publishing is enabled per provider only when its configuration is present. It requires a paid plan and uses the MP4 export credit cost per video and destination. The user confirms the destination and caption before VidLash sends anything to Meta.

## Enable on a test deployment first

1. Apply `scripts/db/social-publishing.sql` with the VidLash migration login. Use `scripts/db/check-runtime.sql` to verify the restricted runtime role. The tables live in the VidLash schema.
2. Set `NEXT_PUBLIC_SITE_URL` to the HTTPS origin. Generate a stable 32-byte secret with `openssl rand -hex 32` and store it in `VIDLASH_SOCIAL_SECRET`. Changing this secret requires users to reconnect.
3. Set `VIDLASH_META_GRAPH_VERSION` to a supported version configured for your Meta app. For Instagram, set `VIDLASH_INSTAGRAM_APP_ID` and `VIDLASH_INSTAGRAM_APP_SECRET` from **Instagram → API setup with Instagram login**. Register the exact redirect `https://app.vidlash.si/api/social/callback?platform=instagram`, substituting the test origin on a test deployment. Use a professional Creator or Business account with access to the app. Grant `instagram_business_basic` and `instagram_business_content_publish`.
4. For Facebook, configure Facebook Login and set `VIDLASH_FACEBOOK_APP_ID` and `VIDLASH_FACEBOOK_APP_SECRET`. Register `https://app.vidlash.si/api/social/callback?platform=facebook` with the appropriate origin. Grant `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`. The buyer must have permission to publish to the destination Page.
5. Confirm that connection and cancellation return to the video, test an authorized Reel on each platform, then verify the post links and credit ledger. Test a rejected upload, disconnected account and repeated clicks before requesting public access. Complete the applicable Meta App Review and Business Verification before enabling these features for external users.

Meta fetches the private video through a short-lived encrypted link to VidLash. Deleting or expiring the source video invalidates the link. Connection tokens are encrypted in Postgres. Disconnect removes the stored connection. Account holders can revoke access in Meta's settings. After a publish request times out at Meta, the user should check the destination before posting manually. VidLash keeps that submission reserved to avoid a duplicate.

[Instagram business login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) · [Instagram publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing) · [Facebook Page Reels](https://developers.facebook.com/docs/graph-api/reference/page/video_reels/)
