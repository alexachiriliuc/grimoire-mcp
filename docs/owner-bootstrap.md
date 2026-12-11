# Owner bootstrap

No public enrollment or first-login-wins behavior exists. OWNER_GOOGLE_SUB and ALLOWED_EMAIL are obsolete. OWNER_SUB is the complete **Auth0 user_id**, such as a synthetic auth0|... or google-oauth2|... value, not a bare Google subject or email.

1. As trusted tenant administrator, create the owner in an Auth0 database connection. Disable public sign-up for that connection; establish credentials using Auth0's managed password setup/reset flow, not Grimoire.
2. In **User Management → Users**, verify the intended account and copy its exact user_id privately from its admin profile. Assign the Grimoire API mcp:read permission under the user's Permissions tab.
3. Manually configure OWNER_SUB as a Worker secret or ignored local value. Check that another valid account is rejected.
4. If Google login is desired, configure it in Auth0 and establish the account through the supported Auth0 login/testing UI. Verify the resulting admin user record and deliberately update the pin. Never automatically link accounts by email.

No JWT decoding, shared identity tokens or temporary unauthenticated callback is needed. The Worker fails closed until the pin exists. Linking/recreating users can change the subject and requires an explicit operator update.

Emergency access shutdown requires separately authorized removal/replacement of the Worker owner pin or route, plus Auth0 grant revocation. Configuration propagation is not instantaneous global revocation.
