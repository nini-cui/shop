
BEGIN;

-- Capture the switching session IDs belonging to this user.
CREATE TEMP TABLE user_session_ids AS
SELECT user_switching_session_id AS session_id
FROM authentik_core_authenticatedsession
WHERE user_id = :'user_id';

-- Clear current session references.
UPDATE authentik_core_userswitchingsession
SET current_session_id = NULL
WHERE token IN (
    SELECT session_id
    FROM user_session_ids
);

-- Clear switching session references.
UPDATE authentik_core_authenticatedsession
SET user_switching_session_id = NULL
WHERE user_id = :'user_id';

-- Delete authenticated sessions.
DELETE FROM authentik_core_authenticatedsession
WHERE user_id = :'user_id';

-- Delete switching sessions belonging to this user.
DELETE FROM authentik_core_userswitchingsession
WHERE token IN (
    SELECT session_id
    FROM user_session_ids
);

-- Delete the user's consent records.
DELETE FROM authentik_stages_consent_userconsent
WHERE user_id = :'user_id';

-- Delete the Authentik user.
DELETE FROM authentik_core_user
WHERE id = :'user_id';

COMMIT;
