-- Keep email uniqueness atomic across concurrent requests, regardless of case.
CREATE UNIQUE INDEX "User_email_case_insensitive_key" ON "User" (lower("email"));
